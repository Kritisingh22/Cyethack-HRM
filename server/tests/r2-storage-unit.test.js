'use strict';

process.env.NODE_ENV = 'test';
require('./test-env');
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/cyethack_r2_unit_test';
process.env.R2_ACCOUNT_ID = '0123456789abcdef0123456789abcdef';
process.env.R2_ACCESS_KEY_ID = 'test-access';
process.env.R2_SECRET_ACCESS_KEY = 'test-secret';
process.env.R2_BUCKET_NAME = 'test-bucket';

const assert = require('node:assert/strict');
const r2 = require('../services/r2Storage');

async function main() {
  assert.equal(r2.r2Configured(), true);

  const key = r2.createObjectKey('hrm/employees/test');
  assert.match(key, /^hrm\/employees\/test\/[0-9a-f-]{36}$/i);
  assert.throws(() => r2.safeKey('../secret'), /Invalid storage key/);

  const sent = [];
  r2.__test.setClient({
    async send(command) {
      sent.push(command);
      if (command.constructor.name === 'HeadObjectCommand') return { ContentLength: 4 };
      if (command.constructor.name === 'GetObjectCommand') {
        return { Body: 'stream', ContentLength: 12, ContentType: 'text/plain' };
      }
      return {};
    },
  });

  const put = await r2.putObject({
    key,
    buffer: Buffer.from('test'),
    contentType: 'text/plain',
    originalName: 'probe.txt',
  });
  assert.equal(put.provider, 'cloudflare-r2');
  assert.equal(put.size, 4);

  assert.equal(await r2.objectExists({ provider: 'cloudflare-r2', key }), true);
  sent.length = 0;
  const streamed = await r2.getObjectStream({ provider: 'cloudflare-r2', key });
  assert.equal(streamed.stream, 'stream');
  assert.equal(streamed.contentLength, 12);
  assert.equal(streamed.contentType, 'text/plain');
  assert.deepEqual(
    sent.map((command) => command.constructor.name),
    ['GetObjectCommand'],
  );
  await r2.removeObject({ provider: 'cloudflare-r2', key });

  r2.__test.setClient({
    async send(command) {
      if (command.constructor.name === 'GetObjectCommand') {
        const missing = new Error('The specified key does not exist.');
        missing.name = 'NoSuchKey';
        missing.$metadata = { httpStatusCode: 404 };
        throw missing;
      }
      return {};
    },
  });
  await assert.rejects(
    r2.getObjectStream({ provider: 'cloudflare-r2', key }),
    (error) => error.statusCode === 404 && /File is missing in storage/.test(error.message),
  );
  r2.__test.resetClient();

  const cfg = require('../config/env');
  const accessKeyId = cfg.R2_ACCESS_KEY_ID;
  cfg.R2_ACCESS_KEY_ID = '';
  try {
    await assert.rejects(
      r2.objectExists({ provider: 'cloudflare-r2', key }),
      (error) => error.statusCode === 503,
    );
  } finally {
    cfg.R2_ACCESS_KEY_ID = accessKeyId;
  }

  const url = await r2.getSignedDownloadUrl({
    key,
    expiresIn: 60,
    filename: 'probe.txt',
    contentType: 'text/plain',
  });
  assert.match(url, /^https:\/\/[^?]+\?/);
  assert.match(url, /X-Amz-Signature=/);

  const uploadUrl = await r2.getSignedUploadUrl({
    key,
    contentType: 'text/plain',
    originalName: 'probe.txt',
  });
  assert.match(uploadUrl, /X-Amz-Signature=/);

  const commands = [];
  r2.__test.setClient({
    async send(command) {
      commands.push(command);
      if (command.constructor.name === 'HeadObjectCommand') return { ContentLength: 99 };
      return {};
    },
  });
  const loggedErrors = [];
  const originalError = console.error;
  console.error = (record) => loggedErrors.push(record);
  try {
    await assert.rejects(
      r2.putObject({
        key,
        buffer: Buffer.from('small'),
        contentType: 'text/plain',
        diagnostics: { documentId: 'document-123', requestId: 'request-123' },
      }),
      /stored size does not match/,
    );
  } finally {
    console.error = originalError;
  }
  assert.equal(commands.some((command) => command.constructor.name === 'DeleteObjectCommand'), true);
  const r2Failure = JSON.parse(loggedErrors[0]);
  assert.equal(r2Failure.operation, 'HeadObject verification');
  assert.equal(r2Failure.documentId, 'document-123');
  assert.equal(r2Failure.requestId, 'request-123');
  assert.equal(r2Failure.bucketName, 'test-bucket');

  r2.__test.resetClient();
  console.log('R2 storage unit tests passed.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
