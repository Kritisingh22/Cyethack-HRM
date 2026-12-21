/* Generic Files API — authenticated upload/list/open/download/delete backed by
 * Cloudflare R2. MongoDB stores metadata (models/File.js); bytes stay private in
 * R2 and are only handed out as short-lived (5 minute) signed URLs after the
 * server has checked object-level access for the authenticated user.
 */
'use strict';

const path = require('path');
const FileRecord = require('../models/File');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { logAudit } = require('../utils/audit');
const redactSensitive = require('../utils/redactSensitive');
const { fileScopeFilter, canAccessFile } = require('../utils/fileAccess');
const { bytesMatchDeclared } = require('../middleware/upload');
const {
  createObjectKey,
  putObject,
  getSignedDownloadUrl,
  objectExists,
  removeObject,
} = require('../services/r2Storage');

const PROVIDER = 'cloudflare-r2';
const STORAGE_PREFIX = 'hrm/files';
const SIGNED_URL_EXPIRES_IN = 300; // 5 minutes

function logStorageFailure(event, req, file, error) {
  console.error(JSON.stringify({
    level: 'error',
    event,
    requestId: req.requestId || undefined,
    fileId: file && file._id ? String(file._id) : undefined,
    userId: req.user && req.user._id ? String(req.user._id) : undefined,
    userRole: req.user && req.user.role ? req.user.role : undefined,
    errorName: error && error.name ? error.name : 'Error',
    errorCode: typeof (error && error.code) === 'string' ? error.code : undefined,
    errorMessage: redactSensitive(error && error.message),
    stack: redactSensitive(error && error.stack),
  }));
}

function serializeFile(doc, canDelete) {
  const uploader = doc.uploadedBy;
  let uploadedBy = null;
  if (uploader && typeof uploader === 'object' && uploader._id) {
    uploadedBy = {
      id: String(uploader._id),
      name: uploader.fullName || uploader.email || 'Unknown user',
      email: uploader.email || '',
      role: uploader.role || '',
    };
  } else if (uploader) {
    uploadedBy = { id: String(uploader), name: '', email: '', role: '' };
  }

  return {
    id: String(doc._id),
    originalName: doc.originalName,
    type: doc.type,
    size: doc.size,
    uploadedBy,
    createdAt: doc.createdAt,
    canDelete: Boolean(canDelete),
  };
}

/** Load a file the caller may access; 404 when absent, 403 when out of scope. */
async function loadAccessibleFile(req) {
  const file = await FileRecord.findById(req.params.id);
  if (!file) throw ApiError.notFound('File not found.');
  if (!(await canAccessFile(req.user, file))) {
    throw ApiError.forbidden('You do not have access to this file.');
  }
  return file;
}

/** Never sign a URL for an object that has already disappeared from R2. */
async function requireStoredObject(file, req) {
  let exists;
  try {
    exists = await objectExists({ provider: PROVIDER, key: file.key });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    logStorageFailure('file.storage.exists_failed', req, file, error);
    throw new ApiError(502, 'File storage is temporarily unavailable. Please try again.');
  }
  if (!exists) throw ApiError.notFound('The file is missing from storage.');
}

async function issueSignedLink(req, res, disposition) {
  const file = await loadAccessibleFile(req);
  await requireStoredObject(file, req);

  let url;
  try {
    url = await getSignedDownloadUrl({
      key: file.key,
      expiresIn: SIGNED_URL_EXPIRES_IN,
      disposition,
      filename: file.originalName,
      contentType: file.type || 'application/octet-stream',
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    logStorageFailure('file.storage.sign_failed', req, file, error);
    throw new ApiError(502, 'Could not create a file link. Please try again.');
  }

  res.setHeader('Cache-Control', 'private, no-store');
  logAudit(req, {
    action: disposition === 'inline' ? 'file.open_link' : 'file.download_link',
    targetType: 'File',
    targetId: file._id,
    description: `Issued short-lived ${disposition} link for ${file.originalName}`,
  });

  res.json({
    url,
    expiresIn: SIGNED_URL_EXPIRES_IN,
    disposition,
    filename: file.originalName,
    type: file.type,
    size: file.size,
  });
}

/* GET /api/files — files visible to the current user (role/team scoped). */
exports.list = catchAsync(async (req, res) => {
  const filter = await fileScopeFilter(req.user);
  const rows = await FileRecord.find(filter)
    .populate('uploadedBy', 'fullName email role')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();

  const files = rows.map((row) => serializeFile(row, true));
  res.setHeader('Cache-Control', 'private, no-store');
  res.json({ count: files.length, files });
});

/* POST /api/files — multipart upload in the "file" field (max 10 MB). */
exports.upload = catchAsync(async (req, res) => {
  const file = req.file;
  if (!file) {
    throw ApiError.badRequest('No file uploaded (send it in the "file" field).');
  }
  if (!file.buffer || file.buffer.length === 0) {
    throw ApiError.badRequest('The uploaded file is empty.');
  }
  if (!bytesMatchDeclared(file.mimetype, file.buffer)) {
    throw ApiError.badRequest('The file content does not match its declared type.');
  }

  const originalName = path.basename(String(file.originalname || 'file')).slice(0, 255) || 'file';
  const diagnostics = {
    requestId: req.requestId,
    userId: String(req.user._id),
    userRole: req.user.role,
    fileName: originalName,
    fileSize: file.size,
  };

  let put;
  try {
    put = await putObject({
      key: createObjectKey(STORAGE_PREFIX),
      buffer: file.buffer,
      contentType: file.mimetype,
      originalName,
      appProperties: { uploadedBy: String(req.user._id) },
      diagnostics,
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error(JSON.stringify({
      level: 'error',
      event: 'file.upload.storage_failed',
      operation: 'PutObject',
      requestId: req.requestId || undefined,
      userId: diagnostics.userId,
      userRole: diagnostics.userRole,
      errorName: error && error.name ? error.name : 'Error',
      errorCode: typeof (error && error.code) === 'string' ? error.code : undefined,
      errorMessage: redactSensitive(error && error.message),
      stack: redactSensitive(error && error.stack),
    }));
    throw new ApiError(502, 'Could not store the file in Cloudflare R2. Please try again.');
  }

  let record;
  try {
    record = await FileRecord.create({
      key: put.key,
      originalName,
      type: file.mimetype,
      size: Number.isFinite(Number(put.size)) ? Number(put.size) : file.buffer.length,
      uploadedBy: req.user._id,
    });
  } catch (error) {
    console.error(JSON.stringify({
      level: 'error',
      event: 'file.upload.metadata_failed',
      requestId: req.requestId || undefined,
      userId: diagnostics.userId,
      userRole: diagnostics.userRole,
      errorName: error && error.name ? error.name : 'Error',
      errorMessage: redactSensitive(error && error.message),
      stack: redactSensitive(error && error.stack),
    }));
    // Remove the object so a failed metadata save never leaves an orphan.
    try {
      await removeObject({ provider: PROVIDER, key: put.key });
    } catch (cleanupError) {
      logStorageFailure('file.upload.cleanup_failed', req, null, cleanupError);
      logAudit(req, {
        action: 'file.upload.orphan',
        targetType: 'File',
        description: 'Metadata save failed and R2 cleanup also failed; needs reconciliation.',
      });
    }
    throw ApiError.internal('The file could not be saved. Please try again.');
  }

  await record.populate('uploadedBy', 'fullName email role');
  logAudit(req, {
    action: 'file.upload',
    targetType: 'File',
    targetId: record._id,
    description: `Uploaded ${record.originalName} to Cloudflare R2`,
  });

  res.status(201).json({ file: serializeFile(record, true) });
});

/* GET /api/files/:id/open-link — signed inline URL (5 minutes). */
exports.openLink = catchAsync(async (req, res) => {
  await issueSignedLink(req, res, 'inline');
});

/* GET /api/files/:id/download-link — signed attachment URL (5 minutes). */
exports.downloadLink = catchAsync(async (req, res) => {
  await issueSignedLink(req, res, 'attachment');
});

/* DELETE /api/files/:id — remove the R2 object, then the metadata row. */
exports.remove = catchAsync(async (req, res) => {
  const file = await loadAccessibleFile(req);

  let storageResult;
  try {
    storageResult = await removeObject({ provider: PROVIDER, key: file.key });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    logStorageFailure('file.delete.storage_failed', req, file, error);
    throw new ApiError(502, 'Could not delete the file from storage. Please try again.');
  }

  try {
    await FileRecord.deleteOne({ _id: file._id });
  } catch (error) {
    logStorageFailure('file.delete.metadata_failed', req, file, error);
    throw new ApiError(500, 'The file could not be removed from the register. Please try again.');
  }

  logAudit(req, {
    action: 'file.delete',
    targetType: 'File',
    targetId: file._id,
    description: `Deleted ${file.originalName} from Cloudflare R2`,
  });

  res.json({
    ok: true,
    id: String(file._id),
    storageRemoved: storageResult ? storageResult.removed !== false : true,
  });
});
