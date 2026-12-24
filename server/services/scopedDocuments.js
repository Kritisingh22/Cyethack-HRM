/* Scoped document operations for Projects, Tasks and Recruitment.
 *
 * Reuses the existing Document metadata model + storage service (local / Google
 * Drive / Cloudflare R2). Contextual records are excluded from the generic
 * document register and are authorised by the linked project/task/recruitment
 * scope on every list/download/view/delete request.
 */
'use strict';

const crypto = require('crypto');
const mongoose = require('mongoose');
const Document = require('../models/Document');
const User = require('../models/User');
const Employee = require('../models/Employee');
const ApiError = require('../utils/ApiError');
const { logAudit } = require('../utils/audit');
const redactSensitive = require('../utils/redactSensitive');
const { ROLES } = require('../utils/permissions');
const { putObject, removeObject } = require('./storage');
const { bytesMatchDeclared, extensionOf } = require('../middleware/upload');
const { isContextualDocument, canAccessContextualDocument } = require('../utils/taskAccess');

const RETAIN_CATEGORIES = new Set(['Offer Letter', 'Contract', 'ID Proof']);
const CONTEXTUAL_CATEGORIES = Document.CONTEXTUAL_CATEGORIES;

function parseList(value) {
  if (value == null || value === '') return [];
  if (Array.isArray(value)) return value.flatMap(parseList);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return [];
      }
    }
    return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

/** Parse explicit extra access permissions from a multipart/JSON body. */
async function parseDocumentAccessPermissions(body = {}) {
  let raw = body.accessPermissions;
  let source = {};
  if (typeof raw === 'string' && raw.trim()) {
    try {
      source = JSON.parse(raw);
    } catch {
      throw ApiError.badRequest('accessPermissions must be valid JSON.');
    }
  } else if (raw && typeof raw === 'object') {
    source = raw;
  }

  const roles = [...new Set(parseList(source.roles !== undefined ? source.roles : body.accessRoles))]
    .filter(Boolean);
  const users = [...new Set(parseList(source.users !== undefined ? source.users : body.accessUsers))]
    .filter(Boolean);
  const employees = [...new Set(parseList(source.employees !== undefined ? source.employees : body.accessEmployees))]
    .filter(Boolean);

  for (const role of roles) {
    if (!ROLES.includes(role)) throw ApiError.badRequest(`Unknown access role: ${role}.`);
  }
  for (const id of [...users, ...employees]) {
    if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid accessPermissions user/employee id.');
  }
  if (users.length) {
    const count = await User.countDocuments({ _id: { $in: users } });
    if (count !== users.length) throw ApiError.badRequest('One or more accessPermissions users do not exist.');
  }
  if (employees.length) {
    const count = await Employee.countDocuments({ _id: { $in: employees } });
    if (count !== employees.length) throw ApiError.badRequest('One or more accessPermissions employees do not exist.');
  }
  return { roles, users, employees };
}

function normalizeCategoryForContext(scope, requested, task) {
  const isRecruitmentTask = Boolean(task && task.recruitment);
  let category = requested;
  if (!category) {
    if (scope === 'project') category = 'Project Document';
    else if (scope === 'recruitment' || isRecruitmentTask) category = 'Recruitment Document';
    else category = 'Task Document';
  }
  if (!CONTEXTUAL_CATEGORIES.includes(category)) {
    throw ApiError.badRequest(
      `Invalid document category for this upload. Allowed: ${CONTEXTUAL_CATEGORIES.join(', ')}.`,
    );
  }
  if (scope === 'project' && category !== 'Project Document' && category !== 'Task Deliverable') {
    throw ApiError.badRequest('Project documents must use category "Project Document" or "Task Deliverable".');
  }
  if (scope !== 'project' && category === 'Project Document') {
    throw ApiError.badRequest('Category "Project Document" is only valid for project uploads.');
  }
  if ((category === 'Candidate Document' || category === 'Recruitment Document') && !isRecruitmentTask && scope !== 'recruitment') {
    throw ApiError.badRequest('Recruitment categories require a recruitment-linked task or record.');
  }
  return category;
}

/**
 * Upload one file as a contextual document.
 * @returns {Promise<import('mongoose').Document>}
 */
async function uploadScopedDocument(req, opts) {
  const {
    scope,
    project,
    task,
    recruitment,
    recruitmentCandidateId,
    recruitmentCandidateName,
    ownerContextId,
    category: requestedCategory,
    defaultTitle,
    taskUpdate,
  } = opts;

  if (!req.file) throw ApiError.badRequest('No file uploaded (send it in the "file" field).');
  const category = normalizeCategoryForContext(scope, requestedCategory, task);
  if (!bytesMatchDeclared(req.file.mimetype, req.file.buffer)) {
    throw ApiError.badRequest('The file content does not match its declared type.');
  }

  const accessPermissions = await parseDocumentAccessPermissions(req.body || {});
  const contextOwner = ownerContextId || (task && task._id) || (project && project._id) || recruitment;
  if (!contextOwner) throw ApiError.badRequest('A project, task or recruitment context is required.');

  const checksum = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
  const dupe = await Document.findOne({
    owner: contextOwner,
    category,
    checksum,
    uploadStatus: 'active',
  }).select('_id title');
  if (dupe) {
    throw new ApiError(
      409,
      `This exact file is already attached${dupe.title ? ` as "${dupe.title}"` : ''}.`,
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
  req.documentOperation = 'r2.put-and-verify';
  req.documentId = String(docId);

  const put = await putObject({
    key: `documents/${String(docId)}-${crypto.randomUUID()}`,
    buffer: req.file.buffer,
    contentType: req.file.mimetype,
    originalName: req.file.originalname,
    appProperties: {
      documentId: String(docId),
      uploadedBy: String(req.user._id),
      contextScope: scope,
    },
    diagnostics,
  });

  let doc;
  try {
    req.documentOperation = 'mongodb.document.create';
    doc = await Document.create({
      _id: docId,
      title: String(req.body.title || defaultTitle || req.file.originalname).trim().slice(0, 200),
      category,
      owner: contextOwner,
      scope,
      visibility: scope === 'project' ? 'all' : 'private',
      storageKey: put.key,
      storageProvider: put.provider,
      driveFileId: put.driveFileId || undefined,
      driveFolderId: put.folderId || undefined,
      checksum: put.checksum,
      retention: RETAIN_CATEGORIES.has(category) ? 'retain' : 'standard',
      uploadStatus: 'active',
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      fileExtension: extensionOf(req.file.originalname) || undefined,
      description: String(req.body.description || '').slice(0, 1000) || undefined,
      size: put.size,
      uploadedBy: req.user._id,
      uploaderRole: req.user.role,
      project: project ? project._id || project : undefined,
      task: task ? task._id || task : undefined,
      taskUpdate: taskUpdate || undefined,
      recruitment: recruitment || (task && task.recruitment ? task.recruitment._id || task.recruitment : undefined),
      recruitmentCandidateId: recruitmentCandidateId || undefined,
      recruitmentCandidateName: recruitmentCandidateName || undefined,
      relatedModel: project ? 'Project' : task ? 'Task' : recruitment ? 'Recruitment' : undefined,
      relatedId: project ? project._id || project : task ? task._id || task : recruitment || undefined,
      accessPermissions,
    });
  } catch (err) {
    try {
      await removeObject({ provider: put.provider, key: put.key });
    } catch (cleanupErr) {
      console.error(JSON.stringify({
        level: 'error',
        event: 'document.upload.compensation_failed',
        requestId: req.requestId,
        documentId: String(docId),
        errorMessage: redactSensitive(cleanupErr.message),
      }));
      logAudit(req, {
        action: 'document.upload.orphan',
        targetType: 'Document',
        targetId: docId,
        description: 'Metadata save failed and storage cleanup also failed; needs reconciliation.',
      });
    }
    if (err && err.code === 11000) {
      throw ApiError.conflict('This exact file is already attached.');
    }
    if (err && err.name === 'ValidationError') {
      console.error(JSON.stringify({
        level: 'error',
        event: 'document.metadata.validation_failed',
        requestId: req.requestId,
        documentId: String(docId),
        errorMessage: redactSensitive(err.message),
      }));
      throw ApiError.badRequest('Document details are invalid.');
    }
    throw err;
  }

  logAudit(req, {
    action: 'document.upload',
    targetType: 'Document',
    targetId: doc._id,
    description: `Uploaded ${doc.originalName} (${doc.category}) as ${doc.referenceId} in ${scope} context.`,
  });

  return doc;
}

async function populateForClient(query) {
  return query
    .populate('uploadedBy', 'fullName email role employeeId')
    .populate('project', 'projectId name status')
    .populate('task', 'referenceId title status project')
    .populate('recruitment', 'jobId title department')
    .populate('taskUpdate', 'type previousStatus newStatus createdAt')
    .populate('accessPermissions.users', 'fullName email role')
    .populate('accessPermissions.employees', 'employeeId fullName');
}

function serializeDocument(doc) {
  const json = doc.toJSON();
  json.id = String(doc._id);
  // Uploader details are already populated for contextual listings.
  if (json.uploadedBy && typeof json.uploadedBy === 'object') {
    json.uploadedBy = {
      id: String(json.uploadedBy._id || json.uploadedBy.id),
      name: json.uploadedBy.fullName || json.uploadedBy.name || 'Unknown',
      email: json.uploadedBy.email,
      role: json.uploadedBy.role,
      employeeId: json.uploadedBy.employeeId,
    };
  }
  return json;
}

async function listVisibleDocuments(docs, user) {
  const visible = [];
  for (const doc of docs) {
    if (await canAccessContextualDocument(user, doc)) visible.push(serializeDocument(doc));
  }
  return visible;
}

async function listTaskDocuments(task, user) {
  const docs = await populateForClient(
    Document.find({
      task: task._id,
      uploadStatus: { $ne: 'deleted' },
      scope: { $in: ['task', 'recruitment'] },
    }).sort({ createdAt: -1 }),
  );
  return listVisibleDocuments(docs, user);
}

async function listProjectDocuments(project, user) {
  const docs = await populateForClient(
    Document.find({
      project: project._id,
      scope: 'project',
      uploadStatus: { $ne: 'deleted' },
    }).sort({ createdAt: -1 }),
  );
  return listVisibleDocuments(docs, user);
}

async function archiveScopedDocument(req, doc) {
  const retain = doc.retention === 'retain' || RETAIN_CATEGORIES.has(doc.category);
  let storageAction = 'retained';
  if (!retain) {
    try {
      const r = await removeObject({
        provider: doc.storageProvider || 'cloudflare-r2',
        key: doc.storageKey,
      });
      storageAction = r.mode === 'absent' ? 'already-absent' : r.mode === 'trashed' ? 'trashed' : 'deleted';
    } catch (err) {
      console.error(JSON.stringify({
        level: 'error',
        event: 'document.delete.storage_failed',
        documentId: String(doc._id),
        requestId: req.requestId,
        errorMessage: redactSensitive(err.message),
      }));
      throw new ApiError(502, 'Could not delete the document from storage. Please try again.');
    }
  }
  doc.uploadStatus = 'deleted';
  doc.deletedAt = new Date();
  await doc.save();

  logAudit(req, {
    action: 'document.delete',
    targetType: 'Document',
    targetId: doc._id,
    description: `Archived contextual ${doc.originalName} (${doc.category}); storage: ${storageAction}`,
  });
  return storageAction;
}

module.exports = {
  CONTEXTUAL_CATEGORIES,
  parseDocumentAccessPermissions,
  normalizeCategoryForContext,
  uploadScopedDocument,
  populateForClient,
  serializeDocument,
  listVisibleDocuments,
  listTaskDocuments,
  listProjectDocuments,
  archiveScopedDocument,
  isContextualDocument,
};
