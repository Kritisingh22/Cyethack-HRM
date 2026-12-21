'use strict';
const crypto = require('crypto');
const mongoose = require('mongoose');
const Document = require('../models/Document');
const Employee = require('../models/Employee');
const { putObject, createObjectKey, getObjectStream, removeObject, getSignedDownloadUrl, objectExists } = require('../services/storage');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { logAudit } = require('../utils/audit');
const { userHasPermission } = require('../utils/permissions');
const {
  resolveDocumentStream,
  requireStoredObject,
  sendDocumentStream,
} = require('../utils/documentStream');
const { bytesMatchDeclared, extensionOf } = require('../middleware/upload');
const cfg = require('../config/env');
const redactSensitive = require('../utils/redactSensitive');
const {
  personalScopeFilter,
  isPersonalDocument,
  scopeForClient,
  isOwnPersonalDocument,
} = require('../utils/documentScope');

// Categories kept even after "deletion" (archived metadata, bytes retained).
const RETAIN_CATEGORIES = new Set(['payslip', 'Payslip', 'contract', 'Contract', 'id_proof', 'ID Proof', 'certificate', 'Certificate', 'hr_manual', 'HR Manual', 'onsite_manual', 'policy', 'Policy']);

async function myEmployee(user) {
  return Employee.findOne({ $or: [{ user: user._id }, { employeeId: user.employeeId }] }).select('_id');
}

async function canAccessDocument(user, document) {
  if (!document || !isPersonalDocument(document)) return false;
  if (['ADMIN', 'SUPER_ADMIN', 'HR', 'MANAGER'].includes(user.role)) return true;
  if (user.role !== 'EMPLOYEE') return false;

  const me = await myEmployee(user);
  return !!me && isOwnPersonalDocument(document, me._id, user._id);
}

exports.list = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'documents:read') && !userHasPermission(req.user, 'documents:read_own')) {
    throw ApiError.forbidden('You do not have permission to view documents.');
  }

  const { employeeId, category, verified } = req.query;
  const clauses = [
    { uploadStatus: { $ne: 'deleted' } },
    personalScopeFilter(),
  ];

  const isAll = ['ADMIN', 'SUPER_ADMIN'].includes(req.user.role);
  const isHrOrMgr = req.user.role === 'HR' || req.user.role === 'MANAGER';
  let targetEmployeeId = employeeId;

  if (employeeId) {
    const employee = await Employee.findById(employeeId);
    if (!employee) throw ApiError.notFound('Employee not found.');

    if (!isAll && !isHrOrMgr) {
      const me = await myEmployee(req.user);
      if (!me || String(me._id) !== String(employee._id)) {
        throw ApiError.forbidden('You do not have permission to view this employee\'s documents.');
      }
    }
  } else if (!isAll && !isHrOrMgr) {
    const me = await myEmployee(req.user);
    targetEmployeeId = me ? String(me._id) : null;
  }

  if (targetEmployeeId) {
    const employeeBranches = [
      { employee: targetEmployeeId },
      { owner: targetEmployeeId },
    ];
    if (req.user.role === 'EMPLOYEE') {
      employeeBranches.push({
        employee: null,
        owner: null,
        uploadedBy: req.user._id,
      });
    }
    clauses.push({
      $or: employeeBranches,
    });
  } else if (!isAll && !isHrOrMgr) {
    clauses.push({
      uploadedBy: req.user._id,
      employee: null,
      owner: null,
    });
  }
  if (category) clauses.push({ category });
  if (verified !== undefined) clauses.push({ verified: verified === 'true' });
  const filter = { $and: clauses };

  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const [documents, total] = await Promise.all([
    Document.find(filter)
      .populate('employee', 'employeeId fullName department designation')
      .populate('owner', 'employeeId fullName')
      .populate('uploadedBy', 'fullName email')
      .populate('verifiedBy', 'fullName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Document.countDocuments(filter),
  ]);

  const rows = documents.map((document) => {
    const result = document.toJSON();
    result.scope = scopeForClient(document);
    return result;
  });
  res.json({ documents: rows, total, page, pages: Math.ceil(total / limit) });
});

/* GET /api/employee-documents/my — the caller's own personal documents. */
exports.my = catchAsync(async (req, res, next) => {
  const me = await myEmployee(req.user);
  if (!me) return res.json({ documents: [], total: 0, page: 1, pages: 0 });
  req.query.employeeId = String(me._id);
  return exports.list(req, res, next);
});

exports.getOne = catchAsync(async (req, res) => {
  const document = await Document.findById(req.params.id)
    .populate('employee', 'employeeId fullName department designation user')
    .populate('uploadedBy', 'fullName email')
    .populate('verifiedBy', 'fullName email');

  if (!document || document.uploadStatus === 'deleted') throw ApiError.notFound('Document not found.');
  if (!isPersonalDocument(document)) throw ApiError.notFound('Document not found.');

  if (!(await canAccessDocument(req.user, document))) {
    throw ApiError.forbidden('You do not have permission to view this document.');
  }

  res.json({ document });
});

exports.upload = catchAsync(async (req, res) => {
  if (req.user.role === 'EMPLOYEE') {
    throw ApiError.forbidden('Employee uploads are available from My Profile > Documents.');
  }
  if (
    !['HR', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(req.user.role) ||
    !userHasPermission(req.user, 'documents:write')
  ) {
    throw ApiError.forbidden('You do not have permission to upload documents.');
  }

  let { employeeId } = req.body;
  const { type, category } = req.body;
  const file = req.file;

  if (!file) throw ApiError.badRequest('No file uploaded.');
  if (!bytesMatchDeclared(file.mimetype, file.buffer)) {
    throw ApiError.badRequest('The file content does not match its declared type.');
  }

  // HR / MANAGER / ADMIN / SUPER_ADMIN must pick an employee. A document
  // with no employee is not allowed here.
  if (!employeeId) throw ApiError.badRequest('employeeId is required.');
  const employee = await Employee.findById(employeeId).select('_id');
  if (!employee) throw ApiError.notFound('Employee not found.');

  const docCategory = category || 'personal';
  const buffer = file.buffer;
  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');

  // Duplicate protection for the same employee + category.
  const dupe = await Document.findOne({
    employee: employeeId,
    category: docCategory,
    checksum,
    uploadStatus: 'active',
  }).select('_id');
  if (dupe) {
    throw new ApiError(409, 'This exact file already exists for this employee.', { existingId: String(dupe._id) });
  }

  const docId = new mongoose.Types.ObjectId();
  const put = await putObject({
    key: createObjectKey(`hrm/employees/${String(employeeId)}`),
    buffer,
    contentType: file.mimetype,
    originalName: file.originalname,
    appProperties: { documentId: String(docId), employeeId: String(employeeId), uploadedBy: String(req.user._id) },
  });

  let document;
  try {
    document = await Document.create({
      _id: docId,
      title: (req.body.title || file.originalname).slice(0, 200),
      employee: employeeId,
      owner: employeeId,
      scope: 'personal',
      type: type || 'Document',
      category: docCategory,
      storageKey: put.key,
      storageProvider: put.provider,
      driveFileId: put.driveFileId || undefined,
      driveFolderId: put.folderId || undefined,
      checksum: put.checksum,
      retention: RETAIN_CATEGORIES.has(docCategory) ? 'retain' : 'standard',
      originalName: file.originalname,
      mimeType: file.mimetype,
      fileExtension: extensionOf(file.originalname) || undefined,
      description: String(req.body.description || '').slice(0, 1000) || undefined,
      size: put.size,
      uploadedBy: req.user._id,
      uploaderRole: req.user.role,
      visibility: 'private',
    });
  } catch (e) {
    // Clean up the stored bytes so no orphan is left behind.
    try {
      await removeObject({ provider: put.provider, key: put.key });
    } catch (cleanupErr) {
      console.error(JSON.stringify({
        level: 'error',
        event: 'employee_document.upload.compensation_failed',
        requestId: req.requestId || undefined,
        documentId: String(docId),
        storageProvider: put.provider,
        errorName: cleanupErr && cleanupErr.name ? cleanupErr.name : 'Error',
        errorMessage: redactSensitive(cleanupErr && cleanupErr.message),
      }));
      logAudit(req, {
        action: 'document.upload.orphan',
        targetType: 'Document',
        targetId: docId,
        description: `Metadata save failed and storage cleanup also failed (${put.provider}); needs reconciliation.`,
      });
    }
    if (e && e.code === 11000) {
      throw ApiError.conflict('This exact file already exists for this employee.');
    }
    if (e && e.name === 'ValidationError') {
      throw ApiError.badRequest('Document details are invalid.');
    }
    if (e instanceof ApiError) throw e;
    throw ApiError.internal('The document could not be saved. Please try again.');
  }

  logAudit(req, {
    action: 'document.upload',
    targetType: 'Document',
    targetId: document._id,
    description: `Uploaded document ${file.originalname} for employee ${employeeId} via ${put.provider}`,
  });

  res.status(201).json({ document });
});

exports.download = catchAsync(async (req, res) => {
  const document = await Document.findById(req.params.id)
    .populate('employee', 'employeeId fullName');

  if (!document || document.uploadStatus === 'deleted') throw ApiError.notFound('Document not found.');
  if (!isPersonalDocument(document)) throw ApiError.notFound('Document not found.');

  if (!(await canAccessDocument(req.user, document))) {
    throw ApiError.forbidden('You do not have permission to download this document.');
  }

  const provider = document.storageProvider || 'cloudflare-r2';
  const result = await resolveDocumentStream({
    getObjectStream,
    provider,
    key: document.storageKey,
    doc: document,
    req,
  });

  const wantsAttachment =
    req.query.download === '1' ||
    req.query.disposition === 'attachment' ||
    (req.query.inline !== '1' && req.query.disposition !== 'inline');
  sendDocumentStream(req, res, document, result, { attachment: wantsAttachment });
});

exports.update = catchAsync(async (req, res) => {
  const document = await Document.findById(req.params.id);
  if (!document || document.uploadStatus === 'deleted') throw ApiError.notFound('Document not found.');
  if (!isPersonalDocument(document)) throw ApiError.notFound('Document not found.');

  const hasWritePermission = userHasPermission(req.user, 'documents:write');
  const canModifyOwn = req.user.role === 'EMPLOYEE' &&
    userHasPermission(req.user, 'documents:write_own') &&
    await canAccessDocument(req.user, document);
  if (!hasWritePermission && !canModifyOwn) {
    throw ApiError.forbidden('You do not have permission to modify this document.');
  }
  if (!(await canAccessDocument(req.user, document))) {
    throw ApiError.forbidden('You do not have permission to modify this document.');
  }
  if (
    req.body.isVerified !== undefined &&
    !userHasPermission(req.user, 'documents:verify')
  ) {
    throw ApiError.forbidden('You do not have permission to verify documents.');
  }

  if (req.body.type !== undefined) document.type = req.body.type;
  if (req.body.category !== undefined) document.category = req.body.category;
  if (req.user.role === 'EMPLOYEE') {
    document.visibility = 'private';
  } else if (req.body.visibility !== undefined) {
    document.visibility = req.body.visibility;
  }
  if (req.body.isVerified !== undefined) {
    document.verified = Boolean(req.body.isVerified);
    if (document.verified) {
      document.verifiedBy = req.user._id;
      document.verifiedAt = new Date();
    } else {
      document.verifiedBy = undefined;
      document.verifiedAt = undefined;
    }
  }

  await document.save();

  logAudit(req, {
    action: 'document.update',
    targetType: 'Document',
    targetId: document._id,
    description: `Updated document ${document.type} for employee ${document.employee || document.owner}`,
  });

  const populated = await Document.findById(document._id)
    .populate('employee', 'employeeId fullName department designation')
    .populate('uploadedBy', 'fullName email')
    .populate('verifiedBy', 'fullName email');

  res.json({ document: populated });
});

exports.verify = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'documents:verify')) {
    throw ApiError.forbidden('You do not have permission to verify documents.');
  }

  const document = await Document.findById(req.params.id);
  if (!document || document.uploadStatus === 'deleted') throw ApiError.notFound('Document not found.');
  if (!isPersonalDocument(document)) throw ApiError.notFound('Document not found.');
  if (!(await canAccessDocument(req.user, document))) {
    throw ApiError.forbidden('You do not have permission to verify this document.');
  }

  document.verified = true;
  document.verifiedBy = req.user._id;
  document.verifiedAt = new Date();
  await document.save();

  logAudit(req, {
    action: 'document.verify',
    targetType: 'Document',
    targetId: document._id,
    description: `Verified document ${document.type} for employee ${document.employee || document.owner}`,
  });

  res.json({ message: 'Document verified successfully.' });
});

exports.delete = catchAsync(async (req, res) => {
  const document = await Document.findById(req.params.id);
  if (!document || document.uploadStatus === 'deleted') throw ApiError.notFound('Document not found.');
  if (!isPersonalDocument(document)) throw ApiError.notFound('Document not found.');

  const me = req.user.role === 'EMPLOYEE' ? await myEmployee(req.user) : null;
  const canDelete = req.user.role === 'EMPLOYEE'
    ? !!me && isOwnPersonalDocument(document, me._id, req.user._id)
    : userHasPermission(req.user, 'documents:delete') &&
      await canAccessDocument(req.user, document);
  if (!canDelete) throw ApiError.forbidden('You do not have permission to delete this document.');

  // Retained categories (payroll/HR records) keep their bytes; everything else
  // is removed from storage. Never report success when storage removal fails.
  const retain = document.retention === 'retain' || RETAIN_CATEGORIES.has(document.category);
  let storageAction = 'retained';
  if (!retain) {
    try {
      const r = await removeObject({ provider: document.storageProvider || 'cloudflare-r2', key: document.storageKey });
      storageAction = r.mode === 'absent' ? 'already-absent' : r.mode === 'trashed' ? 'trashed' : 'deleted';
    } catch (e) {
      console.error(JSON.stringify({
        level: 'error',
        event: 'employee_document.delete.storage_failed',
        requestId: req.requestId || undefined,
        documentId: String(document._id),
        provider: document.storageProvider || 'cloudflare-r2',
        errorName: e && e.name ? e.name : 'Error',
        errorMessage: redactSensitive(e && e.message),
      }));
      throw new ApiError(502, 'Could not delete the document from storage. Please try again.');
    }
  }

  document.uploadStatus = 'deleted';
  document.deletedAt = new Date();
  try {
    await document.save();
  } catch (e) {
    console.error(JSON.stringify({
      level: 'error',
      event: 'employee_document.delete.metadata_failed',
      requestId: req.requestId || undefined,
      documentId: String(document._id),
      storageAction,
      errorName: e && e.name ? e.name : 'Error',
      errorMessage: redactSensitive(e && e.message),
    }));
    throw new ApiError(500, 'The document could not be removed from the register. Please try again.');
  }

  logAudit(req, {
    action: 'document.delete',
    targetType: 'Document',
    targetId: document._id,
    description: `Archived document ${document.type} for employee ${document.employee || document.owner}; storage: ${storageAction}`,
  });

  res.json({ ok: true, archived: true, storageAction, message: 'Document deleted.' });
});

exports.getSignedUrl = catchAsync(async (req, res) => {
  const document = await Document.findById(req.params.id);
  if (!document || document.uploadStatus === 'deleted') throw ApiError.notFound('Document not found.');
  if (!isPersonalDocument(document)) throw ApiError.notFound('Document not found.');

  if (!(await canAccessDocument(req.user, document))) {
    throw ApiError.forbidden('You do not have permission to access this document.');
  }

  // R2 objects are private — hand back a short-lived signed URL.
  const provider = document.storageProvider || 'cloudflare-r2';
  if (provider !== 'cloudflare-r2') {
    throw ApiError.forbidden('This document is stored with a legacy provider and cannot be accessed.');
  }
  await requireStoredObject({ objectExists, provider, key: document.storageKey, doc: document, req });
  const disposition = req.query.inline === '1' || req.query.disposition === 'inline'
    ? 'inline'
    : 'attachment';
  const url = await getSignedDownloadUrl({
    key: document.storageKey,
    disposition,
    filename: document.originalName,
    contentType: document.mimeType || 'application/octet-stream',
  });
  return res.json({
    url,
    provider: 'cloudflare-r2',
    expiresIn: cfg.R2_SIGNED_URL_EXPIRY || 300,
    mimeType: document.mimeType,
    filename: document.originalName,
  });
});

/* GET /api/employee-documents/:id/view — short-lived inline preview URL. */
exports.view = catchAsync(async (req, res) => {
  const document = await Document.findById(req.params.id);
  if (!document || document.uploadStatus === 'deleted') throw ApiError.notFound('Document not found.');
  if (!isPersonalDocument(document)) throw ApiError.notFound('Document not found.');

  if (!(await canAccessDocument(req.user, document))) {
    throw ApiError.forbidden('You do not have permission to view this document.');
  }

  const wantsAttachment =
    req.query.download === '1' || req.query.disposition === 'attachment';
  const provider = document.storageProvider || 'cloudflare-r2';

  // Neither presigned URLs nor redirects verify the stored object — check
  // storage first so a missing object returns a clean 404 and gets flagged.
  await requireStoredObject({ objectExists, provider, key: document.storageKey, doc: document, req });

  if (provider !== 'cloudflare-r2') {
    const qs = wantsAttachment ? '?download=1' : '?inline=1';
    res.setHeader('Cache-Control', 'private, no-store');
    return res.redirect(302, `${req.baseUrl}/${encodeURIComponent(String(document._id))}/download${qs}`);
  }

  const url = await getSignedDownloadUrl({
    key: document.storageKey,
    disposition: wantsAttachment ? 'attachment' : 'inline',
    filename: document.originalName,
    contentType: document.mimeType || 'application/octet-stream',
  });
  res.setHeader('Cache-Control', 'private, no-store');
  return res.json({
    url,
    provider: 'cloudflare-r2',
    expiresIn: cfg.R2_SIGNED_URL_EXPIRY || 300,
    mimeType: document.mimeType,
    filename: document.originalName,
  });
});
