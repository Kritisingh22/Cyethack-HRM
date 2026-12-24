/* Documents API — the single document register (Document model, merged from the
 * old Document + EmployeeDocument models). Bytes live in the configured object
 * storage provider (local disk / Google Drive / Cloudflare R2); MongoDB keeps
 * metadata + the file key only.
 *
 *  - Admin / Super Admin: all documents.
 *  - HR: shared ('all') documents + documents of employees within their scope
 *    (assigned employees + live access-request grants).
 *  - Everyone else: shared ('all') documents plus their own (owner or subject).
 * Uploads are forced to self + private unless the caller has documents:write
 * (HR scopes the owner to their employees; admin may file for any employee or
 * company-wide). Bytes are streamed through this controller after
 * authorisation — raw paths, Drive IDs, R2 keys and credentials are never exposed.
 * Deleting archives the record; retained categories keep their stored bytes.
 * Download by public reference: GET /api/documents/reference/:referenceId/download
 */
const crypto = require("crypto");
const mongoose = require("mongoose");
const Document = require("../models/Document");
const Employee = require("../models/Employee");
const ApiError = require("../utils/ApiError");
const catchAsync = require("../utils/catchAsync");
const { logAudit } = require("../utils/audit");
const { userHasPermission } = require("../utils/permissions");
const {
  putObject,
  createObjectKey,
  getObjectStream,
  removeObject,
  getSignedDownloadUrl,
  objectExists,
} = require("../services/storage");
const { bytesMatchDeclared, extensionOf } = require("../middleware/upload");
const {
  resolveDocumentStream,
  requireStoredObject,
  sendDocumentStream,
} = require("../utils/documentStream");
const {
  companyScopeFilter,
  personalScopeFilter,
  isCompanyDocument,
  isOwnPersonalDocument,
  scopeForClient,
} = require("../utils/documentScope");
const cfg = require("../config/env");
const redactSensitive = require("../utils/redactSensitive");
const { runR2Diagnostic } = require("../services/r2Diagnostic");
const {
  isContextualDocument,
  canAccessContextualDocument,
  canDeleteContextualDocument,
} = require("../utils/taskAccess");
const { archiveScopedDocument } = require("../services/scopedDocuments");

const SEES_ALL = ["ADMIN", "SUPER_ADMIN"];
const CATEGORIES = Document.schema.path("category").enumValues;
const VISIBILITIES = ["private", "hr", "all"];
const VIEWABLE = ["application/pdf", "image/png", "image/jpeg", "image/jpg", "image/gif", "text/plain"];
// Payroll / HR records that must be retained: delete archives the metadata but
// keeps the stored bytes (soft-delete instead of permanent removal).
const RETAIN_CATEGORIES = new Set(["Payslip", "payslip", "Contract", "ID Proof", "id_proof", "HR Manual", "hr_manual", "Policy", "policy", "Circular Document", "Company Document"]);

async function myEmployee(user) {
  return Employee.findOne({
    $or: [{ user: user._id }, { employeeId: user.employeeId }],
  });
}
async function canAccessDocument(user, doc) {
  if (!doc) return false;
  if (isContextualDocument(doc)) {
    return canAccessContextualDocument(user, doc);
  }
  if (SEES_ALL.includes(user.role) || user.role === "HR" || user.role === "MANAGER") return true;
  if (user.role !== "EMPLOYEE") return false;
  if (isCompanyDocument(doc)) return true;

  const me = await myEmployee(user);
  return !!me && isOwnPersonalDocument(doc, me._id, user._id);
}

function slugName(name) {
  return (
    String(name || "document")
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(-80) || "document"
  );
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Shared permission guard for read/download/view endpoints. */
function canReadDocuments(user) {
  return (
    userHasPermission(user, "documents:read") ||
    userHasPermission(user, "documents:read_own") ||
    userHasPermission(user, "documents:download")
  );
}

/** Load a live document and enforce object-level access. */
async function loadReadableDocument(req, id = req.params.id) {
  const doc = await Document.findById(id);
  if (!doc || doc.uploadStatus === "deleted") throw ApiError.notFound("Document not found.");
  if (!(await canAccessDocument(req.user, doc))) {
    throw ApiError.forbidden("You do not have access to this document.");
  }
  return doc;
}

const R2_PROVIDER = "cloudflare-r2";

/** Short-lived signed GET URL for an R2 object (5 minutes by default). */
function signedUrlFor(doc, disposition) {
  return getSignedDownloadUrl({
    key: doc.storageKey,
    disposition,
    filename: doc.originalName,
    contentType: doc.mimeType || "application/octet-stream",
  });
}

exports.list = catchAsync(async (req, res) => {
  // Check permission
  if (
    !userHasPermission(req.user, "documents:read") &&
    !userHasPermission(req.user, "documents:read_own")
  ) {
    throw ApiError.forbidden("You do not have permission to view documents.");
  }

  const isAll = SEES_ALL.includes(req.user.role);
  const isHrOrMgr = req.user.role === "HR" || req.user.role === "MANAGER";

  // Optional ?scope=company|personal so each tab can ask for exactly its set.
  const scope = req.query.scope === "company" || req.query.scope === "personal" ? req.query.scope : null;

  // Contextual project/task/recruitment documents are served by their own
  // scoped endpoints, never mixed into the generic document register.
  const clauses = [{ scope: { $nin: ["project", "task", "recruitment"] } }];
  if (scope === "company") clauses.push(companyScopeFilter());
  if (scope === "personal") clauses.push(personalScopeFilter());

  if (!isAll && !isHrOrMgr) {
    const me = await myEmployee(req.user);
    const branches = [];
    if (scope === null || scope === "company") {
      branches.push(companyScopeFilter());
    }
    if ((scope === null || scope === "personal") && me) {
      branches.push({
        $and: [
          personalScopeFilter(),
          {
            $or: [
              { owner: me._id },
              { employee: me._id },
              {
                owner: null,
                employee: null,
                uploadedBy: req.user._id,
              },
            ],
          },
        ],
      });
    }
    clauses.push({ $or: branches });
  }

  if (req.query.category) clauses.push({ category: req.query.category });
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q).slice(0, 100)), "i");
    clauses.push({ $or: [{ title: rx }, { originalName: rx }] });
  }
  // Archived (soft-deleted) records stay hidden unless an admin asks for them.
  const includeDeleted = req.query.includeDeleted === "1" && SEES_ALL.includes(req.user.role);
  if (!includeDeleted) clauses.push({ uploadStatus: { $ne: "deleted" } });
  const filter = clauses.length ? { $and: clauses } : {};

  const docs = await Document.find(filter)
    .populate("owner", "employeeId fullName")
    .populate("employee", "employeeId fullName")
    .populate("uploadedBy", "fullName")
    .sort({ createdAt: -1 })
    .limit(500);
  const documents = docs.map((doc) => {
    const result = doc.toJSON();
    result.scope = scopeForClient(doc);
    return result;
  });
  res.json({ count: documents.length, documents });
});

exports.employeeOptions = catchAsync(async (req, res) => {
  const canManageDocuments =
    ["HR", "MANAGER", "ADMIN", "SUPER_ADMIN"].includes(req.user.role) &&
    userHasPermission(req.user, "documents:write");
  if (!canManageDocuments) {
    throw ApiError.forbidden("You do not have permission to choose document owners.");
  }

  const employees = await Employee.find({})
    .select("_id employeeId fullName")
    .sort({ employeeId: 1 })
    .limit(1000);
  res.json({
    employees: employees.map((employee) => ({
      id: String(employee._id),
      employeeId: employee.employeeId,
      name: employee.fullName,
    })),
  });
});

/* POST /api/documents  (multipart/form-data, field "file") */
exports.upload = catchAsync(async (req, res) => {
  // Check permission
  if (
    !userHasPermission(req.user, "documents:write") &&
    !userHasPermission(req.user, "documents:write_own")
  ) {
    throw ApiError.forbidden("You do not have permission to upload documents.");
  }

  if (!req.file)
    throw ApiError.badRequest(
      'No file uploaded (send it in the "file" field).',
    );

  const category = req.body.category || "Other";
  if (!CATEGORIES.includes(category)) throw ApiError.badRequest("Unknown document category.");
  if (!bytesMatchDeclared(req.file.mimetype, req.file.buffer)) {
    throw ApiError.badRequest("The file content does not match its declared type.");
  }

  const canWriteAll =
    ["HR", "MANAGER", "ADMIN", "SUPER_ADMIN"].includes(req.user.role) &&
    userHasPermission(req.user, "documents:write");
  let owner;
  let employee;
  let visibility;

  const isEmployee = req.user.role === "EMPLOYEE";

  if (isEmployee) {
    // Personal upload: always forced to the caller's own employee record,
    // private. Ignore any owner/visibility sent in the request body.
    const me = await myEmployee(req.user);
    if (!me) throw ApiError.badRequest('No employee record is linked to your account.');
    owner = me._id;
    employee = me._id;
    visibility = "private";
  } else {
    // HR / MANAGER / ADMIN / SUPER_ADMIN.
    // Company uploads (no owner) require documents:write.
    if (!canWriteAll) {
      throw ApiError.forbidden("You do not have permission to upload company documents.");
    }
    if (req.body.owner) {
      // Personal document filed for a specific employee.
      const exists = await Employee.findById(req.body.owner).select("_id");
      if (!exists) throw ApiError.badRequest("Owner employee not found.");
      owner = exists._id;
      employee = exists._id;
      visibility = "private";
    } else {
      // Company-wide document: no owner/employee, visible to all.
      visibility = "all";
    }
  }

  const scope = employee ? "personal" : "company";

  // Duplicate protection: the same bytes filed for the same subject cannot be
  // uploaded twice while the first copy is active.
  const checksum = crypto.createHash("sha256").update(req.file.buffer).digest("hex");
  const dupe = await Document.findOne({
    owner: owner || null,
    category,
    checksum,
    uploadStatus: "active",
  }).select("_id title");
  if (dupe) {
    throw new ApiError(
      409,
      `This exact file is already in the register${dupe.title ? ` as "${dupe.title}"` : ""}.`,
      { existingId: String(dupe._id) },
    );
  }

  const docId = new mongoose.Types.ObjectId();
  const diagnostics = {
    documentId: String(docId),
    requestId: req.requestId,
    userId: String(req.user._id),
    userRole: req.user.role,
    fileName: req.file.originalname,
    fileSize: req.file.size,
  };
  req.documentOperation = "r2.put-and-verify";
  req.documentId = String(docId);
  const put = await putObject({
    key: `documents/${String(docId)}-${crypto.randomUUID()}`,
    buffer: req.file.buffer,
    contentType: req.file.mimetype,
    originalName: req.file.originalname,
    appProperties: { documentId: String(docId), uploadedBy: String(req.user._id) },
    diagnostics,
  });

  let doc;
  try {
    req.documentOperation = "mongodb.document.create";
    doc = await Document.create({
      _id: docId,
      title: req.body.title || req.file.originalname,
      category,
      owner,
      employee,
      scope,
      visibility,
      storageKey: put.key,
      storageProvider: put.provider,
      driveFileId: put.driveFileId || undefined,
      driveFolderId: put.folderId || undefined,
      checksum: put.checksum,
      retention: RETAIN_CATEGORIES.has(category) ? "retain" : "standard",
      uploadStatus: "active",
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      fileExtension: extensionOf(req.file.originalname) || undefined,
      description: String(req.body.description || "").slice(0, 1000) || undefined,
      size: put.size,
      uploadedBy: req.user._id,
      uploaderRole: req.user.role,
    });
  } catch (e) {
    const metadataValidation = e && e.name === "ValidationError";
    console.error(JSON.stringify({
      level: "error",
      event: metadataValidation ? "document.metadata.validation_failed" : "mongodb.document.create_failed",
      operation: "Document.create",
      requestId: req.requestId || undefined,
      documentId: String(docId),
      userId: req.user && req.user._id ? String(req.user._id) : undefined,
      userRole: req.user && req.user.role ? req.user.role : undefined,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      errorName: e.name || "Error",
      errorCode: typeof e.code === "string" ? e.code : undefined,
      errorMessage: redactSensitive(e.message),
      stack: redactSensitive(e.stack),
    }));
    // The bytes are already stored — clean up so no orphan is left behind.
    try {
      await removeObject({ provider: put.provider, key: put.key });
    } catch (cleanupErr) {
      console.error(JSON.stringify({
        level: "error",
        event: "document.upload.compensation_failed",
        requestId: req.requestId || undefined,
        endpoint: String(req.originalUrl || req.path).split("?")[0],
        userId: req.user && req.user._id ? String(req.user._id) : undefined,
        userRole: req.user && req.user.role ? req.user.role : undefined,
        documentId: String(docId),
        fileName: req.file.originalname,
        fileSize: req.file.size,
        storageProvider: put.provider,
        errorName: cleanupErr.name || "Error",
        errorCode: typeof cleanupErr.code === "string" ? cleanupErr.code : undefined,
        errorMessage: redactSensitive(cleanupErr.message),
        stack: redactSensitive(cleanupErr.stack),
      }));
      logAudit(req, {
        action: "document.upload.orphan",
        targetType: "Document",
        targetId: docId,
        description: `Metadata save failed and storage cleanup also failed (${put.provider}); needs reconciliation.`,
      });
    }
    if (e && e.code === 11000) {
      throw ApiError.conflict("This exact file is already in the register.");
    }
    if (e && e.name === "ValidationError") {
      throw ApiError.badRequest("Document details are invalid.");
    }
    if (e instanceof ApiError) throw e;
    throw ApiError.internal("The document could not be saved. Please try again.");
  }

  logAudit(req, {
    action: "document.upload",
    targetType: "Document",
    targetId: doc._id,
    description: `Uploaded ${doc.originalName} (${doc.category}) as ${doc.referenceId} via ${doc.storageProvider}`,
  });

  res.status(201).json({ document: doc });
});

/* GET /api/documents/:id/download  (inline by default, ?download=1 = attachment).
 *
 * R2 objects are private. By default the bytes are streamed through this
 * controller (compatible with the existing authenticated blob client). Pass
 * ?redirect=1 to receive a 302 to a short-lived presigned GET URL instead —
 * useful for browsers that can follow the redirect directly. */
exports.download = catchAsync(async (req, res) => {
  if (!canReadDocuments(req.user)) {
    throw ApiError.forbidden(
      "You do not have permission to download documents.",
    );
  }

  const doc = await loadReadableDocument(req);
  const provider = doc.storageProvider || R2_PROVIDER;
  const wantsAttachment = req.query.download === "1" || req.query.disposition === "attachment";
  const attachment = wantsAttachment || !VIEWABLE.includes(doc.mimeType);

  // Signed-URL fast path (R2 only) — no bytes pass through the app server.
  if (provider === R2_PROVIDER && req.query.redirect === "1") {
    // Never hand out a URL for an object that is already gone.
    await requireStoredObject({ objectExists, provider, key: doc.storageKey, doc, req });
    const url = await signedUrlFor(doc, attachment ? "attachment" : "inline");
    logAudit(req, {
      action: "document.download",
      targetType: "Document",
      targetId: doc._id,
      description: `Issued short-lived download URL for ${doc.referenceId || doc.title}`,
    });
    res.setHeader("Cache-Control", "private, no-store");
    return res.redirect(302, url);
  }

  // Resolve the stream before writing any header: storage failures must be a
  // clean JSON error, never a 200 with a broken body.
  const result = await resolveDocumentStream({
    getObjectStream,
    provider,
    key: doc.storageKey,
    doc,
    req,
  });
  sendDocumentStream(req, res, doc, result, { attachment });
});

/* GET /api/documents/:id/view
 *
 * Returns a short-lived (default 5 min) presigned GET URL for inline preview.
 * This is the preferred viewer for R2-backed documents: authorisation is
 * checked here, then the browser fetches the object directly from R2 without
 * the file ever becoming public. The response never contains bucket keys,
 * access keys or other storage credentials. */
exports.view = catchAsync(async (req, res) => {
  if (!canReadDocuments(req.user)) {
    throw ApiError.forbidden("You do not have permission to view documents.");
  }

  const doc = await loadReadableDocument(req);
  const provider = doc.storageProvider || R2_PROVIDER;

  // Neither presigned URLs nor redirects verify the stored object — check
  // storage first so a missing object returns a clean 404 and gets flagged.
  await requireStoredObject({ objectExists, provider, key: doc.storageKey, doc, req });

  if (provider !== R2_PROVIDER) {
    // Legacy provider (local/Drive): there is no public URL seam, so stream
    // the bytes inline through the authenticated endpoint instead.
    const qs = req.query.download === "1" ? "?download=1" : "";
    res.setHeader("X-Document-Provider", provider);
    res.setHeader("Cache-Control", "private, no-store");
    return res.redirect(302, `${req.baseUrl}/${encodeURIComponent(String(doc._id))}/download${qs}`);
  }

  const expiresIn = cfg.R2_SIGNED_URL_EXPIRY || 300;
  const wantsAttachment =
    req.query.download === "1" || req.query.disposition === "attachment";
  const disposition = wantsAttachment ? "attachment" : "inline";
  const url = await signedUrlFor(doc, disposition);
  res.setHeader("Cache-Control", "private, no-store");

  logAudit(req, {
    action: "document.view",
    targetType: "Document",
    targetId: doc._id,
    description: `Issued short-lived view URL for ${doc.referenceId || doc.title}`,
  });

  res.json({
    url,
    expiresIn,
    provider: R2_PROVIDER,
    mimeType: doc.mimeType || "application/octet-stream",
    filename: doc.originalName,
    document: {
      id: String(doc._id),
      documentName: doc.title,
      documentCategory: doc.category,
      referenceId: doc.referenceId,
      size: doc.size,
      uploadDate: doc.createdAt,
    },
  });
});

/* GET /api/documents/:id/url — alias of /view (kept for older clients). */
exports.signedUrl = exports.view;

/* GET /api/documents/reference/:referenceId/download — download by public reference */
exports.downloadByReference = catchAsync(async (req, res) => {
  if (!canReadDocuments(req.user)) {
    throw ApiError.forbidden(
      "You do not have permission to download documents.",
    );
  }

  const doc = await Document.findOne({
    referenceId: req.params.referenceId,
    uploadStatus: { $ne: "deleted" },
  });
  if (!doc) throw ApiError.notFound("Document not found.");
  if (!(await canAccessDocument(req.user, doc))) {
    throw ApiError.forbidden("You do not have access to this document.");
  }

  const provider = doc.storageProvider || "cloudflare-r2";
  const result = await resolveDocumentStream({
    getObjectStream,
    provider,
    key: doc.storageKey,
    doc,
    req,
  });

  const attachment = req.query.download !== "0";
  sendDocumentStream(req, res, doc, result, { attachment });
});

/* DELETE /api/documents/:id  (documents:delete) — archive; retained
 * categories keep their bytes, everything else is removed from storage. */
exports.remove = catchAsync(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc || doc.uploadStatus === "deleted") throw ApiError.notFound("Document not found.");

  // Contextual documents use task/project/recruitment authorisation; the
  // uploader may archive their own, HR/Admin (and in-scope Managers) may archive.
  if (isContextualDocument(doc)) {
    if (!(await canDeleteContextualDocument(req.user, doc))) {
      throw ApiError.forbidden("You do not have permission to delete this document.");
    }
    const storageAction = await archiveScopedDocument(req, doc);
    return res.json({ ok: true, archived: true, storageAction });
  }

  // Check permission
  const isEmployee = req.user.role === "EMPLOYEE";
  if (!isEmployee && !userHasPermission(req.user, "documents:delete")) {
    throw ApiError.forbidden("You do not have permission to delete documents.");
  }

  // IDOR check: documents:delete does not mean "delete anyone's document".
  if (isEmployee) {
    const me = await myEmployee(req.user);
    if (!me || !isOwnPersonalDocument(doc, me._id, req.user._id)) {
      throw ApiError.forbidden("You may only delete your own personal documents.");
    }
  } else if (!(await canAccessDocument(req.user, doc))) {
    throw ApiError.forbidden("You do not have access to this document.");
  }

  const retain = doc.retention === "retain" || RETAIN_CATEGORIES.has(doc.category);
  let storageAction = "retained";
  if (!retain) {
    try {
      const r = await removeObject({ provider: doc.storageProvider || "cloudflare-r2", key: doc.storageKey });
      storageAction = r.mode === "absent" ? "already-absent" : r.mode === "trashed" ? "trashed" : "deleted";
    } catch (e) {
      console.error(JSON.stringify({
        level: "error",
        event: "document.delete.storage_failed",
        documentId: String(doc._id),
        requestId: req.requestId || undefined,
        provider: doc.storageProvider || "cloudflare-r2",
        errorName: e && e.name ? e.name : "Error",
        errorMessage: redactSensitive(e && e.message),
      }));
      // Do not mark the record deleted when its stored bytes could not be
      // removed; the caller can safely retry the same delete.
      throw new ApiError(502, "Could not delete the document from storage. Please try again.");
    }
  }

  doc.uploadStatus = "deleted";
  doc.deletedAt = new Date();
  try {
    await doc.save();
  } catch (e) {
    console.error(JSON.stringify({
      level: "error",
      event: "document.delete.metadata_failed",
      documentId: String(doc._id),
      requestId: req.requestId || undefined,
      storageAction,
      errorName: e && e.name ? e.name : "Error",
      errorMessage: redactSensitive(e && e.message),
    }));
    throw new ApiError(500, "The document could not be removed from the register. Please try again.");
  }

  logAudit(req, {
    action: "document.delete",
    targetType: "Document",
    targetId: doc._id,
    description: `Archived ${doc.originalName} (${doc.category}); storage: ${storageAction}`,
  });

  res.json({ ok: true, archived: true, storageAction });
});

/* POST /api/documents/storage/r2-diagnostic (ADMIN / SUPER_ADMIN only) */
exports.r2Diagnostic = catchAsync(async (req, res) => {
  const result = await runR2Diagnostic();
  logAudit(req, {
    action: "document.storage.r2_diagnostic",
    targetType: "Storage",
    description: `Cloudflare R2 diagnostic ${result.ok ? "passed" : "failed"}.`,
  });
  const status = result.ok ? 200 : result.configured ? 502 : 503;
  res.status(status).json(result);
});

/* PUT /api/documents/:id/verify  (documents:write + scope) */
exports.verify = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, "documents:write")) {
    throw ApiError.forbidden("You do not have permission to verify documents.");
  }

  const doc = await Document.findById(req.params.id);
  if (!doc || doc.uploadStatus === "deleted") throw ApiError.notFound("Document not found.");

  if (!SEES_ALL.includes(req.user.role)) {
    if (!(await canAccessDocument(req.user, doc))) {
      throw ApiError.forbidden("You do not have access to this document.");
    }
  }

  doc.verified = true;
  doc.verifiedBy = req.user._id;
  doc.verifiedAt = new Date();
  await doc.save();

  logAudit(req, {
    action: "document.verify",
    targetType: "Document",
    targetId: doc._id,
    description: `Verified ${doc.title}`,
  });

  res.json({ ok: true, document: doc });
});
