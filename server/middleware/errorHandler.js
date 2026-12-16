/* Central error handler — returns safe JSON. Never leaks stack traces, Mongo
 * errors, or internal details to clients. Logs the real error server-side. */
const cfg = require('../config/env');
const ApiError = require('../utils/ApiError');
const path = require('path');
const redactSensitive = require('../utils/redactSensitive');

function requestFile(req) {
  const file = req.file || req.uploadContext || {};
  const extension = path.extname(path.basename(String(file.originalname || file.originalName || '')));
  return {
    extension: extension ? extension.slice(1).toLowerCase() : undefined,
    size: Number.isFinite(file.size) ? file.size : undefined,
    mimeType: file.mimetype || file.mimeType || undefined,
  };
}

function duplicateField(err) {
  const keys = Object.keys(err.keyPattern || err.keyValue || {});
  if (keys.length) return keys.find((key) => key !== '_id') || keys[0];
  const index = String(err.message || '').match(/index:\s+([A-Za-z0-9_]+)_\d+\s+dup key/i);
  if (!index) return undefined;
  const match = index[1].match(/(?:^|_)(employeeId|email|username|phone|pan|aadhaar)$/i);
  if (!match) return undefined;
  const fieldNames = {
    employeeid: 'employeeId',
    email: 'email',
    username: 'username',
    phone: 'phone',
    pan: 'pan',
    aadhaar: 'aadhaar',
  };
  return fieldNames[match[1].toLowerCase()];
}

function duplicateMessage(field) {
  const labels = {
    email: 'Employee with this email already exists.',
    employeeId: 'Employee ID already exists.',
    username: 'Username already exists.',
    phone: 'Phone number already exists.',
    pan: 'PAN already exists.',
    aadhaar: 'Aadhaar number already exists.',
  };
  return labels[field] || (field ? `A record with this ${field} already exists.` : 'A record with a duplicate value already exists.');
}

// 404 for unmatched API routes
function notFound(req, res, next) {
  if (req.path.startsWith(`${cfg.API_PREFIX}/`)) return next(new ApiError(404, 'Route not found.'));
  next();
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details;

  // translate common Mongoose/Mongo errors into safe messages
  if (err.name === 'ValidationError') { status = 400; message = 'Validation failed.'; details = Object.values(err.errors).map((e) => e.message); }
  else if (err.name === 'CastError') { status = 400; message = 'Invalid identifier.'; }
  else if (err.name === 'MulterError') {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large. Reduce its size and try again.' : 'The upload was rejected.';
  }
  else if (err.code === 11000) {
    status = 409;
    details = undefined;
    const field = duplicateField(err);
    message = duplicateMessage(field);
    res.status(status).json({ message, error: message, ...(field ? { field } : {}) });
    return;
  }

  const isDocumentUpload = req.method === 'POST' && /\/documents\/?$/.test(req.path);
  const isUploadValidationError = isDocumentUpload && req.uploadContext && [400, 413].includes(status);
  if (status >= 500 || isUploadValidationError || err.name === 'MulterError') {
    const file = requestFile(req);
    console.error(JSON.stringify({
      level: 'error',
      event: 'http.request.failed',
      requestId: req.requestId || undefined,
      method: req.method,
      endpoint: req.path,
      status,
      operation: req.documentOperation || undefined,
      bucketName: req.storageBucket || undefined,
      documentId: req.documentId || undefined,
      userId: req.user && req.user._id ? String(req.user._id) : undefined,
      userRole: req.user && req.user.role ? req.user.role : undefined,
      fileExtension: file.extension,
      fileSize: file.size,
      fileMimeType: file.mimeType,
      errorName: err.name || 'Error',
      errorCode: typeof err.code === 'string' && /^[A-Z0-9_]+$/.test(err.code) ? err.code : undefined,
      errorMessage: redactSensitive(err.message),
      stack: redactSensitive(err.stack),
    }));
    if (cfg.isProd) message = 'Something went wrong. Please try again later.';
  }

  res.status(status).json({
    message,
    error: message,
    ...(req.requestId && status >= 500 ? { requestId: req.requestId } : {}),
    ...(err.field ? { field: err.field } : {}),
    ...(details ? { details } : {}),
  });
}

module.exports = { notFound, errorHandler };
