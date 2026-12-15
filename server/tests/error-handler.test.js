'use strict';

process.env.NODE_ENV = 'test';
require('./test-env');
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/cyethack_error_handler_test';
process.env.JWT_SECRET = 'do-not-log-this-secret';

const assert = require('node:assert/strict');
const { errorHandler } = require('../middleware/errorHandler');
const cfg = require('../config/env');

const records = [];
const originalError = console.error;
console.error = (record) => records.push(record);
const originalIsProd = cfg.isProd;
cfg.isProd = true;

try {
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  errorHandler(
    new Error(`R2 failed using ${process.env.JWT_SECRET}`),
    {
      requestId: 'request-123',
      method: 'POST',
      path: '/api/documents',
      user: { _id: 'user-123', role: 'HR' },
      uploadContext: { originalName: 'policy.pdf', mimeType: 'application/pdf' },
    },
    response,
    () => {},
  );

  assert.equal(response.statusCode, 500);
  assert.equal(response.body.requestId, 'request-123');
  assert.equal(response.body.message, 'Something went wrong. Please try again later.');
  assert.equal(records.length, 1);
  const log = JSON.parse(records[0]);
  assert.equal(log.requestId, 'request-123');
  assert.equal(log.endpoint, '/api/documents');
  assert.equal(log.userId, 'user-123');
  assert.equal(log.userRole, 'HR');
  assert.equal(log.fileName, 'policy.pdf');
  assert.match(log.stack, /Error: R2 failed/);
  assert.doesNotMatch(records[0], /do-not-log-this-secret/);
  console.log('Error handler structured logging tests passed.');
} finally {
  cfg.isProd = originalIsProd;
  console.error = originalError;
}
