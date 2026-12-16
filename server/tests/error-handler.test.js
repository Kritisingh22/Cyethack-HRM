'use strict';

process.env.NODE_ENV = 'test';
require('./test-env');
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/cyethack_error_handler_test';
process.env.JWT_SECRET = 'do-not-log-this-secret';

const assert = require('node:assert/strict');
const { errorHandler } = require('../middleware/errorHandler');
const cfg = require('../config/env');
const AuditLog = require('../models/AuditLog');
const { logAudit } = require('../utils/audit');

async function main() {
  const records = [];
  const originalError = console.error;
  const originalIsProd = cfg.isProd;
  const createAuditLog = AuditLog.create;
  console.error = (record) => records.push(record);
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
        documentOperation: 'r2.put-and-verify',
        storageBucket: 'test-bucket',
        documentId: 'document-123',
        user: { _id: 'user-123', role: 'HR' },
        uploadContext: { originalName: 'employee-confidential-policy.pdf', mimeType: 'application/pdf' },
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
    assert.equal(log.operation, 'r2.put-and-verify');
    assert.equal(log.bucketName, 'test-bucket');
    assert.equal(log.documentId, 'document-123');
    assert.equal(log.userId, 'user-123');
    assert.equal(log.userRole, 'HR');
    assert.equal(log.fileExtension, 'pdf');
    assert.equal(Object.prototype.hasOwnProperty.call(log, 'fileName'), false);
    assert.doesNotMatch(records[0], /employee-confidential-policy/);
    assert.match(log.stack, /Error: R2 failed/);
    assert.doesNotMatch(records[0], /do-not-log-this-secret/);

    AuditLog.create = () => Promise.reject(new Error(`audit failed ${process.env.JWT_SECRET}`));
    await logAudit(
      { requestId: 'audit-request', user: { _id: 'user-123', role: 'HR' }, headers: {} },
      { action: 'document.upload', targetType: 'Document', targetId: 'document-123' },
    );
    const auditFailure = JSON.parse(records[1]);
    assert.equal(auditFailure.event, 'audit.write_failed');
    assert.equal(auditFailure.requestId, 'audit-request');
    assert.equal(auditFailure.targetId, 'document-123');
    assert.doesNotMatch(records[1], /do-not-log-this-secret/);
    console.log('Error handler structured logging tests passed.');
  } finally {
    AuditLog.create = createAuditLog;
    cfg.isProd = originalIsProd;
    console.error = originalError;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
