/* Central error handler — returns safe JSON. Never leaks stack traces, Mongo
 * errors, or internal details to clients. Logs the real error server-side. */
const cfg = require('../config/env');
const ApiError = require('../utils/ApiError');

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

  if (status >= 500) {
    // eslint-disable-next-line no-console
    console.error('[error]', {
      name: err.name || 'Error',
      code: typeof err.code === 'string' && /^[A-Z0-9_]+$/.test(err.code) ? err.code : undefined,
      status,
      method: req.method,
      path: req.path,
    });
    if (cfg.isProd) message = 'Something went wrong. Please try again later.';
  }

  res.status(status).json({
    message,
    error: message,
    ...(err.field ? { field: err.field } : {}),
    ...(details ? { details } : {}),
  });
}

module.exports = { notFound, errorHandler };
