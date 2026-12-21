'use strict';

process.env.NODE_ENV = 'test';
require('./test-env');
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/cyethack_r2_unit_test';
process.env.R2_ACCOUNT_ID = '0123456789abcdef0123456789abcdef';
process.env.R2_ACCESS_KEY_ID = 'test-access';
process.env.R2_SECRET_ACCESS_KEY = 'test-secret';
process.env.R2_BUCKET_NAME = 'test-bucket';
process.env.R2_SIGNED_URL_EXPIRY = '300';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { Readable } = require('node:stream');
const r2 = require('../services/r2Storage');
const { runR2Diagnostic } = require('../services/r2Diagnostic');
const cfg = require('../config/env');

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function notFoundError() {
  const error = new Error('The specified key does not exist.');
  error.name = 'NoSuchKey';
  error.$metadata = { httpStatusCode: 404 };
  return error;
}

function accessDeniedError() {
  const error = new Error('Access Denied');
  error.name = 'AccessDenied';
  error.code = 'AccessDenied';
  error.$metadata = { httpStatusCode: 403 };
  return error;
}

function createFakeS3(options = {}) {
  const objects = new Map();
  const commands = [];
  return {
    objects,
    commands,
    async send(command) {
      const name = command.constructor.name;
      const input = command.input;
      commands.push({ name, input });
      if (name === 'HeadBucketCommand') {
        if (options.failHeadBucket) throw options.failHeadBucket;
        return {};
      }
      if (name === 'PutObjectCommand') {
        if (options.failPut) throw options.failPut;
        objects.set(input.Key, {
          body: Buffer.from(input.Body),
          contentType: input.ContentType,
          metadata: { ...(input.Metadata || {}) },
        });
        return {};
      }
      if (name === 'HeadObjectCommand') {
        const object = objects.get(input.Key);
        if (!object) throw notFoundError();
        if (options.headOverride) return options.headOverride(object, input);
        return {
          ContentLength: object.body.length,
          ContentType: object.contentType,
          Metadata: options.headMetadataOverride
            ? options.headMetadataOverride(object.metadata)
            : object.metadata,
        };
      }
      if (name === 'GetObjectCommand') {
        const object = objects.get(input.Key);
        if (!object) throw notFoundError();
        const body = options.corruptGet
          ? Buffer.from(object.body.map((byte) => byte ^ 0xff))
          : object.body;
        return {
          Body: Readable.from([body]),
          ContentLength: body.length,
          ContentType: object.contentType,
        };
      }
      if (name === 'DeleteObjectCommand') {
        if (options.failDelete) throw options.failDelete;
        objects.delete(input.Key);
        return {};
      }
      throw new Error(`Unexpected command ${name}`);
    },
  };
}

async function testConfiguredHelpers() {
  assert.equal(r2.r2Configured(), true);
  const fake = createFakeS3();
  r2.__test.setClient(fake);
  assert.equal(r2.initializeClient(), true);
  assert.equal(await r2.checkConnectivity(), true);
  assert.equal(
    fake.commands.some((command) => command.name === 'HeadBucketCommand'),
    true,
  );

  const key = r2.createObjectKey('hrm/employees/test');
  assert.match(key, /^hrm\/employees\/test\/[0-9a-f-]{36}$/i);
  assert.throws(() => r2.safeKey('../secret'), /Invalid storage key/);
}

async function testRoundtripAndMetadata() {
  const fake = createFakeS3();
  r2.__test.setClient(fake);

  const buffer = Buffer.from('r2-unit-roundtrip-payload');
  const expectedSha = sha256(buffer);
  const put = await r2.putObject({
    key: 'hrm/employees/test/probe.txt',
    buffer,
    contentType: 'text/plain',
    originalName: 'probe.txt',
    appProperties: { documentId: 'doc-1' },
  });
  assert.equal(put.provider, 'cloudflare-r2');
  assert.equal(put.size, buffer.length);
  assert.equal(put.checksum, expectedSha);
  assert.equal(put.url, null);

  const putCommand = fake.commands.find((c) => c.name === 'PutObjectCommand');
  assert.equal(putCommand.input.Metadata.sha256, expectedSha);
  assert.equal(putCommand.input.Metadata.originalname, 'probe.txt');
  assert.equal(putCommand.input.Metadata.documentId, 'doc-1');
  assert.equal(
    fake.commands.some((c) => c.name === 'HeadObjectCommand'),
    true,
  );

  assert.equal(await r2.objectExists({ provider: 'cloudflare-r2', key: put.key }), true);

  const meta = await r2.getObjectMetadata({ provider: 'cloudflare-r2', key: put.key });
  assert.equal(meta.size, buffer.length);
  assert.equal(meta.contentType, 'text/plain');
  assert.equal(meta.metadata.sha256, expectedSha);

  const streamed = await r2.getObjectStream({ provider: 'cloudflare-r2', key: put.key });
  assert.equal(streamed.contentLength, buffer.length);
  assert.equal(streamed.contentType, 'text/plain');
  const chunks = [];
  for await (const chunk of streamed.stream) chunks.push(chunk);
  assert.deepEqual(Buffer.concat(chunks), buffer);

  const removed = await r2.removeObject({ provider: 'cloudflare-r2', key: put.key });
  assert.deepEqual(removed, { removed: true, mode: 'deleted' });
  assert.equal(await r2.objectExists({ provider: 'cloudflare-r2', key: put.key }), false);
  await assert.rejects(
    r2.getObjectMetadata({ provider: 'cloudflare-r2', key: put.key }),
    (error) => error.statusCode === 404,
  );
  await assert.rejects(
    r2.getObjectStream({ provider: 'cloudflare-r2', key: put.key }),
    (error) => error.statusCode === 404 && /File is missing in storage/.test(error.message),
  );
  const absentDelete = await r2.removeObject({ provider: 'cloudflare-r2', key: put.key });
  assert.deepEqual(absentDelete, { removed: true, mode: 'deleted' });

  await assert.rejects(
    r2.getObjectStream({ provider: 'local', key: put.key }),
    (error) => error.statusCode === 400,
  );
  await assert.rejects(
    r2.removeObject({ provider: 'local', key: put.key }),
    (error) => error.statusCode === 400,
  );
}

async function testSignedUrls() {
  r2.__test.resetClient();
  const key = 'hrm/employees/test/probe.txt';
  const downloadUrl = await r2.getSignedDownloadUrl({
    key,
    expiresIn: 60,
    filename: 'probe.txt',
    contentType: 'text/plain',
  });
  assert.match(downloadUrl, /^https:\/\/[^?]+\?/);
  assert.match(downloadUrl, /X-Amz-Signature=/);
  assert.match(downloadUrl, /X-Amz-Expires=60/);
  assert.equal(downloadUrl.includes('test-secret'), false);

  const uploadUrl = await r2.getSignedUploadUrl({
    key,
    contentType: 'text/plain',
    originalName: 'probe.txt',
  });
  assert.match(uploadUrl, /X-Amz-Signature=/);
  assert.equal(uploadUrl.includes('test-secret'), false);
}

async function testPutVerificationAndCompensation() {
  const sizeFake = createFakeS3({
    headOverride: (object) => ({
      ContentLength: object.body.length + 1,
      ContentType: object.contentType,
      Metadata: object.metadata,
    }),
  });
  r2.__test.setClient(sizeFake);
  const logged = [];
  const originalError = console.error;
  console.error = (record) => logged.push(record);
  try {
    await assert.rejects(
      r2.putObject({
        key: 'hrm/employees/test/size-mismatch.txt',
        buffer: Buffer.from('small'),
        contentType: 'text/plain',
        diagnostics: { documentId: 'document-123', requestId: 'request-123' },
      }),
      /stored size does not match/,
    );
  } finally {
    console.error = originalError;
  }
  assert.equal(
    sizeFake.commands.some((c) => c.name === 'DeleteObjectCommand'),
    true,
  );
  assert.equal(sizeFake.objects.size, 0);
  assert.ok(logged.length > 0);
  for (const line of logged) {
    assert.equal(line.includes('test-bucket'), false);
    assert.equal(line.includes('test-secret'), false);
    assert.equal(line.includes('test-access'), false);
    assert.equal(line.includes('hrm/employees/test/size-mismatch.txt'), false);
  }
  const failure = JSON.parse(logged[0]);
  assert.equal(failure.operation, 'HeadObject verification');
  assert.equal(failure.documentId, 'document-123');
  assert.equal(failure.requestId, 'request-123');
  assert.equal('bucketName' in failure, false);

  const checksumFake = createFakeS3({
    headMetadataOverride: (metadata) => ({ ...metadata, sha256: '0'.repeat(64) }),
  });
  r2.__test.setClient(checksumFake);
  const originalChecksumLog = console.error;
  console.error = () => {};
  try {
    await assert.rejects(
      r2.putObject({
        key: 'hrm/employees/test/checksum-mismatch.txt',
        buffer: Buffer.from('small'),
        contentType: 'text/plain',
      }),
      /stored checksum does not match/,
    );
  } finally {
    console.error = originalChecksumLog;
  }
  assert.equal(checksumFake.objects.size, 0);

  const putFailure = createFakeS3({ failPut: accessDeniedError() });
  r2.__test.setClient(putFailure);
  const originalError2 = console.error;
  console.error = () => {};
  try {
    await assert.rejects(
      r2.putObject({
        key: 'hrm/employees/test/put-failure.txt',
        buffer: Buffer.from('small'),
        contentType: 'text/plain',
      }),
      (error) => error.name === 'AccessDenied',
    );
  } finally {
    console.error = originalError2;
  }
  assert.equal(
    putFailure.commands.some((c) => c.name === 'DeleteObjectCommand'),
    true,
  );
}

async function testUnconfigured() {
  const saved = {
    access: cfg.R2_ACCESS_KEY_ID,
    secret: cfg.R2_SECRET_ACCESS_KEY,
    bucket: cfg.R2_BUCKET_NAME,
    account: cfg.R2_ACCOUNT_ID,
  };
  cfg.R2_ACCESS_KEY_ID = '';
  r2.__test.resetClient();
  try {
    assert.equal(r2.r2Configured(), false);
    assert.throws(() => r2.initializeClient(), (error) => error.statusCode === 503);
    await assert.rejects(
      r2.checkConnectivity(),
      (error) => error.statusCode === 503,
    );
    await assert.rejects(
      r2.putObject({ key: 'a/b.txt', buffer: Buffer.from('x'), contentType: 'text/plain' }),
      (error) => error.statusCode === 503,
    );
    await assert.rejects(
      r2.getObjectStream({ provider: 'cloudflare-r2', key: 'a/b.txt' }),
      (error) => error.statusCode === 503,
    );
    await assert.rejects(
      r2.objectExists({ provider: 'cloudflare-r2', key: 'a/b.txt' }),
      (error) => error.statusCode === 503,
    );
    await assert.rejects(
      r2.removeObject({ provider: 'cloudflare-r2', key: 'a/b.txt' }),
      (error) => error.statusCode === 503,
    );
    await assert.rejects(
      r2.getSignedDownloadUrl({ key: 'a/b.txt' }),
      (error) => error.statusCode === 503,
    );

    const diagnostic = await runR2Diagnostic();
    assert.equal(diagnostic.ok, false);
    assert.equal(diagnostic.configured, false);
    assert.equal(diagnostic.steps.initialization.ok, false);
    assert.equal(diagnostic.steps.initialization.errorCode, 'StorageNotConfigured');
    assert.equal(diagnostic.steps.upload.skipped, true);
  } finally {
    cfg.R2_ACCESS_KEY_ID = saved.access;
    cfg.R2_SECRET_ACCESS_KEY = saved.secret;
    cfg.R2_BUCKET_NAME = saved.bucket;
    cfg.R2_ACCOUNT_ID = saved.account;
    r2.__test.resetClient();
  }
}

async function testDiagnostic() {
  const fake = createFakeS3();
  r2.__test.setClient(fake);
  const result = await runR2Diagnostic();
  assert.equal(result.ok, true);
  assert.equal(result.configured, true);
  assert.equal(result.provider, 'cloudflare-r2');
  const expectedSteps = [
    'initialization',
    'connectivity',
    'upload',
    'head',
    'download',
    'checksumComparison',
    'delete',
    'absenceVerification',
  ];
  for (const name of expectedSteps) {
    assert.equal(result.steps[name].ok, true, `${name} should pass`);
  }
  assert.equal(result.steps.head.sizeMatches, true);
  assert.equal(result.steps.head.checksumMetadataMatches, true);
  assert.equal(result.steps.download.bytesRead, 'cyethack-hrm-r2-diagnostic:'.length + 36);
  assert.equal(result.steps.checksumComparison.sha256Matches, true);
  assert.equal(result.steps.absenceVerification.absent, true);
  assert.equal(fake.objects.size, 0);
  const names = fake.commands.map((c) => c.name);
  assert.equal(names.includes('HeadBucketCommand'), true);
  assert.equal(names.includes('PutObjectCommand'), true);
  assert.equal(names.filter((n) => n === 'HeadObjectCommand').length >= 2, true);
  assert.equal(names.includes('GetObjectCommand'), true);
  assert.equal(names.includes('DeleteObjectCommand'), true);
  const serialized = JSON.stringify(result);
  assert.equal(serialized.includes('test-bucket'), false);
  assert.equal(serialized.includes('checks/r2-diagnostic'), false);
  assert.equal(/[a-f0-9]{64}/i.test(serialized), false);
  assert.equal(serialized.includes('test-secret'), false);

  // Connectivity failure stops safely with no writes.
  const connectivityFake = createFakeS3({ failHeadBucket: accessDeniedError() });
  r2.__test.setClient(connectivityFake);
  const connectivityResult = await runR2Diagnostic();
  assert.equal(connectivityResult.ok, false);
  assert.equal(connectivityResult.steps.connectivity.ok, false);
  assert.equal(connectivityResult.steps.connectivity.errorCode, 'AccessDenied');
  assert.equal(connectivityResult.steps.upload.skipped, true);
  assert.equal(
    connectivityFake.commands.some((c) => c.name === 'PutObjectCommand'),
    false,
  );

  // A corrupted download is caught by the SHA-256 comparison, and the probe is
  // still deleted and absence-verified afterwards.
  const corruptFake = createFakeS3({ corruptGet: true });
  r2.__test.setClient(corruptFake);
  const corruptResult = await runR2Diagnostic();
  assert.equal(corruptResult.ok, false);
  assert.equal(corruptResult.steps.download.ok, true);
  assert.equal(corruptResult.steps.checksumComparison.ok, false);
  assert.equal(corruptResult.steps.checksumComparison.sha256Matches, false);
  assert.equal(corruptResult.steps.delete.ok, true);
  assert.equal(corruptResult.steps.absenceVerification.ok, true);
  assert.equal(corruptFake.objects.size, 0);

  // Upload failure never reports success or leaks cleanup/object details.
  const uploadFailureFake = createFakeS3({ failPut: accessDeniedError() });
  r2.__test.setClient(uploadFailureFake);
  const originalError = console.error;
  console.error = () => {};
  try {
    const uploadFailureResult = await runR2Diagnostic();
    assert.equal(uploadFailureResult.ok, false);
    assert.equal(uploadFailureResult.steps.upload.ok, false);
    assert.equal(uploadFailureResult.steps.delete.skipped, true);
  } finally {
    console.error = originalError;
  }

  // An initialization failure on a configured provider reports configured=true
  // (so the API returns 502, not 503) and skips every network step.
  const originalInit = r2.initializeClient;
  r2.initializeClient = () => {
    throw accessDeniedError();
  };
  try {
    const initFailureResult = await runR2Diagnostic();
    assert.equal(initFailureResult.ok, false);
    assert.equal(initFailureResult.configured, true);
    assert.equal(initFailureResult.steps.initialization.ok, false);
    assert.equal(initFailureResult.steps.connectivity.skipped, true);
    assert.equal(initFailureResult.steps.upload.skipped, true);
  } finally {
    r2.initializeClient = originalInit;
  }
}

async function main() {
  await testConfiguredHelpers();
  await testRoundtripAndMetadata();
  await testSignedUrls();
  await testPutVerificationAndCompensation();
  await testUnconfigured();
  await testDiagnostic();
  r2.__test.resetClient();
  console.log('R2 storage unit tests passed.');
}

main().catch((error) => {
  r2.__test.resetClient();
  console.error(error);
  process.exit(1);
});
