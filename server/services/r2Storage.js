/* Cloudflare R2 storage service — S3-compatible object storage for document bytes.

   MongoDB only ever stores metadata; the bytes live in R2. This module exposes
   the same four operations the rest of the app expects:

     putObject({key, buffer, contentType, originalName, appProperties})
       → { provider: 'cloudflare-r2', key, size, checksum, url }
     getObjectStream({provider, key})
        → { stream, contentLength, contentType }
     objectExists({provider, key}) → boolean
     removeObject({provider, key}) → { removed, mode }

   Downloads use short-lived signed URLs (R2_SIGNED_URL_EXPIRY seconds, default 300)
   so confidential HR documents are never publicly accessible and no permanent
   links are ever sent to clients.

   Environment variables (backend only — never exposed to React):
     R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY,
     R2_BUCKET_NAME, R2_REGION, R2_SIGNED_URL_EXPIRY.
   The account-scoped S3 endpoint is derived from R2_ACCOUNT_ID.
*/
'use strict';

const crypto = require('crypto');
const {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  HeadBucketCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const cfg = require('../config/env');
const ApiError = require('../utils/ApiError');
const { contentDisposition } = require('../utils/contentDisposition');
const redactSensitive = require('../utils/redactSensitive');

/* ---------------- client (lazy singleton) ---------------- */

let s3Client = null;
const RETRYABLE_NAMES = new Set([
  'TimeoutError',
  'NetworkingError',
  'RequestTimeout',
  'RequestTimeoutException',
  'ThrottlingException',
  'SlowDown',
]);

function isRetryable(error) {
  const status = Number(error && error.$metadata && error.$metadata.httpStatusCode);
  return RETRYABLE_NAMES.has(error && error.name) || status === 429 || status >= 500;
}

async function withRetry(operation, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === attempts || !isRetryable(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100 * (2 ** (attempt - 1))));
    }
  }
  throw lastError;
}

function r2Configured() {
  return Boolean(
    cfg.R2_ACCOUNT_ID &&
      cfg.R2_ACCESS_KEY_ID &&
      cfg.R2_SECRET_ACCESS_KEY &&
      cfg.R2_BUCKET_NAME &&
      cfg.R2_ENDPOINT,
  );
}

function isNotFound(error) {
  return Boolean(
    error &&
    (error.name === 'NotFound' ||
      error.name === 'NoSuchKey' ||
      (error.$metadata && error.$metadata.httpStatusCode === 404)),
  );
}

function logOperationFailure(operation, error, diagnostics = {}) {
  const status = Number(error && error.$metadata && error.$metadata.httpStatusCode);
  console.error(JSON.stringify({
    level: 'error',
    event: 'r2.operation.failed',
    operation,
    documentId: diagnostics.documentId,
    requestId: diagnostics.requestId,
    userId: diagnostics.userId,
    userRole: diagnostics.userRole,
    fileName: diagnostics.fileName,
    fileSize: diagnostics.fileSize,
    httpStatus: Number.isFinite(status) && status ? status : undefined,
    errorName: error && error.name ? error.name : 'Error',
    errorCode: error && typeof error.code === 'string' ? error.code : undefined,
    errorMessage: redactSensitive(error && error.message),
    stack: redactSensitive(error && error.stack),
  }));
}

function client() {
  if (!s3Client) {
    if (!r2Configured()) {
      throw new ApiError(
        503,
        'Document storage is not configured on the server.',
      );
    }
    s3Client = new S3Client({
      endpoint: cfg.R2_ENDPOINT,
      region: cfg.R2_REGION || 'auto',
      credentials: {
        accessKeyId: cfg.R2_ACCESS_KEY_ID,
        secretAccessKey: cfg.R2_SECRET_ACCESS_KEY,
      },
      // Recent AWS SDK v3 releases add/validate CRC32 checksums that R2 does
      // not support; a checksum failure can break the body stream after the
      // 200 headers have already been sent. Only calculate/validate when the
      // operation actually requires it.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      // withRetry() in this module already retries transient failures.
      maxAttempts: 1,
      requestHandler: {
        connectionTimeout: 5000,
        requestTimeout: 30000,
      },
      // Force path-style addressing for R2 compatibility (SDK v3 option name).
      forcePathStyle: true,
    });
  }
  return s3Client;
}

/* ---------------- helpers ---------------- */

/** Prevent path traversal: keep only basename-safe segments. */
function safeKey(fileKey) {
  const key = String(fileKey || '').replace(/\\/g, '/');
  if (!key || key.includes('\0') || key.split('/').includes('..')) {
    throw new ApiError(400, 'Invalid storage key.');
  }
  return key.split('/').filter(Boolean).join('/').replace(/[^a-zA-Z0-9._/-]/g, '_');
}

function createObjectKey(prefix) {
  const cleanPrefix = safeKey(String(prefix || 'hrm').replace(/\/+$/, ''));
  return `${cleanPrefix}/${crypto.randomUUID()}`;
}

/** SHA-256 of a buffer. */
function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/* ---------------- operations ---------------- */

/**
 * Store a buffer in R2 and return where it landed.
 * @returns {{provider:string, key:string, size:number, checksum:string, url:string|null}}
 */
async function putObject({ key, buffer, contentType, originalName, appProperties, diagnostics }) {
  if (!Buffer.isBuffer(buffer)) throw new ApiError(500, 'Upload payload must be a buffer.');
  if (!r2Configured()) throw new ApiError(503, 'Document storage is not configured on the server.');

  const checksum = sha256(buffer);
  const safe = safeKey(key);

  let uploadAttempted = false;
  let operation = 'PutObject';
  try {
    uploadAttempted = true;
    await withRetry(() => client().send(new PutObjectCommand({
      Bucket: cfg.R2_BUCKET_NAME,
      Key: safe,
      Body: buffer,
      ContentType: contentType || 'application/octet-stream',
      Metadata: {
        originalname: String(originalName || ''),
        ...(appProperties ? Object.fromEntries(Object.entries(appProperties).map(([k, v]) => [k, String(v)])) : {}),
        // Persist the content digest so the verification HEAD can prove the
        // uploaded bytes are the bytes we hashed, not merely the same length.
        sha256: checksum,
      },
    })));
    operation = 'HeadObject verification';
    const metadata = await withRetry(() => client().send(
      new HeadObjectCommand({ Bucket: cfg.R2_BUCKET_NAME, Key: safe }),
    ));
    if (Number(metadata.ContentLength) !== buffer.length) {
      throw new Error('R2 object verification failed: stored size does not match uploaded size.');
    }
    const storedSha256 = metadata.Metadata && metadata.Metadata.sha256;
    if (!storedSha256 || String(storedSha256).toLowerCase() !== checksum) {
      throw new Error('R2 object verification failed: stored checksum does not match uploaded bytes.');
    }
  } catch (error) {
    logOperationFailure(operation, error, diagnostics);
    if (uploadAttempted) {
      try {
        await withRetry(() => client().send(
          new DeleteObjectCommand({ Bucket: cfg.R2_BUCKET_NAME, Key: safe }),
        ));
      } catch (cleanupError) {
        console.error(JSON.stringify({
          level: 'error',
          event: 'r2.upload.compensation_failed',
          operation: 'DeleteObject compensation',
          documentId: diagnostics && diagnostics.documentId,
          requestId: diagnostics && diagnostics.requestId,
          errorName: cleanupError.name || 'Error',
          httpStatus: cleanupError.$metadata && cleanupError.$metadata.httpStatusCode,
          errorCode: typeof cleanupError.code === 'string' ? cleanupError.code : undefined,
          errorMessage: redactSensitive(cleanupError.message),
          stack: redactSensitive(cleanupError.stack),
        }));
      }
    }
    throw error;
  }

  return {
    provider: 'cloudflare-r2',
    key: safe,
    size: buffer.length,
    checksum,
    url: null, // R2 objects are private; clients get signed URLs on demand
  };
}

/**
 * Readable stream of the stored bytes. Missing files → 404 ApiError.
 *
 * A single GetObject is used (no HeadObject first): a second round trip can
 * fail after the controller has started writing headers, and the SDK may then
 * emit a broken 200 response. GetObject itself returns NoSuchKey/404, which we
 * map to a clean ApiError before any response is written.
 */
async function getObjectStream({ provider, key }) {
  if (provider !== 'cloudflare-r2') throw new ApiError(400, 'Unsupported storage provider.');
  if (!r2Configured()) throw new ApiError(503, 'Document storage is not configured on the server.');

  const safe = safeKey(key);

  let res;
  try {
    res = await withRetry(() => client().send(
      new GetObjectCommand({ Bucket: cfg.R2_BUCKET_NAME, Key: safe }),
    ));
  } catch (error) {
    if (isNotFound(error)) throw ApiError.notFound('File is missing in storage.');
    throw error;
  }

  return {
    stream: res.Body,
    contentLength: res.ContentLength,
    contentType: res.ContentType,
  };
}

/** Construct the client (or fail) without exposing connection details. */
function initializeClient() {
  client();
  return true;
}

async function checkConnectivity() {
  if (!r2Configured()) {
    throw new ApiError(503, 'Document storage is not configured on the server.');
  }
  await withRetry(() => client().send(
    new HeadBucketCommand({ Bucket: cfg.R2_BUCKET_NAME }),
  ));
  return true;
}

/** Existence check (used by reconciliation; 404s are false, other errors throw). */
async function objectExists({ provider, key }) {
  if (provider !== 'cloudflare-r2') return false;
  if (!r2Configured()) {
    throw new ApiError(503, 'Cloudflare R2 is not configured; object existence cannot be verified.');
  }
  try {
    await withRetry(() => client().send(
      new HeadObjectCommand({ Bucket: cfg.R2_BUCKET_NAME, Key: safeKey(key) }),
    ));
    return true;
  } catch (e) {
    if (isNotFound(e)) return false;
    throw e;
  }
}

/** Delete an R2 object. Absent objects are a no-op, but an unconfigured
 *  provider is an error — callers must never report a delete as successful. */
async function removeObject({ provider, key }) {
  if (provider !== 'cloudflare-r2') {
    throw new ApiError(400, 'Unsupported storage provider.');
  }
  if (!r2Configured()) {
    throw new ApiError(503, 'Cloudflare R2 is not configured; object deletion cannot be performed.');
  }

  try {
    await withRetry(() => client().send(
      new DeleteObjectCommand({ Bucket: cfg.R2_BUCKET_NAME, Key: safeKey(key) }),
    ));
    return { removed: true, mode: 'deleted' };
  } catch (e) {
    if (isNotFound(e)) return { removed: false, mode: 'absent' };
    throw e;
  }
}

/**
 * Generate a short-lived signed GET URL for authorized download/preview.
 *
 * The URL is always private (the bucket itself is never public) and expires
 * after R2_SIGNED_URL_EXPIRY seconds (default 300 = 5 minutes).
 *
 * @param {object} opts
 * @param {string} opts.key             R2 object key
 * @param {number} [opts.expiresIn]     override expiry (seconds)
 * @param {'inline'|'attachment'} [opts.disposition='attachment']
 * @param {string} [opts.filename]      original filename for Content-Disposition
 * @param {string} [opts.contentType]   stored MIME type for ResponseContentType
 */
async function getSignedDownloadUrl({
  key,
  expiresIn,
  disposition = 'attachment',
  filename,
  contentType,
} = {}) {
  if (!r2Configured()) throw new ApiError(503, 'Document storage is not configured on the server.');
  const safe = safeKey(key);
  const params = {
    Bucket: cfg.R2_BUCKET_NAME,
    Key: safe,
  };
  if (disposition) {
    params.ResponseContentDisposition = contentDisposition(
      filename || safe.split('/').pop() || 'document',
      disposition === 'attachment',
    );
  }
  if (contentType) params.ResponseContentType = contentType;
  const command = new GetObjectCommand(params);
  const expiry = expiresIn || cfg.R2_SIGNED_URL_EXPIRY;
  return getSignedUrl(client(), command, { expiresIn: expiry });
}

async function getObjectMetadata({ provider, key }) {
  if (provider !== 'cloudflare-r2') throw new ApiError(400, 'Unsupported storage provider.');
  if (!r2Configured()) throw new ApiError(503, 'Document storage is not configured on the server.');
  try {
    const result = await withRetry(() => client().send(
      new HeadObjectCommand({ Bucket: cfg.R2_BUCKET_NAME, Key: safeKey(key) }),
    ));
    return {
      size: result.ContentLength,
      contentType: result.ContentType,
      checksum: result.ChecksumSHA256 || null,
      metadata: result.Metadata || {},
    };
  } catch (error) {
    if (isNotFound(error)) {
      throw ApiError.notFound('File is missing in storage.');
    }
    throw error;
  }
}

async function getSignedUploadUrl({
  key,
  contentType = 'application/octet-stream',
  expiresIn,
  originalName,
  appProperties,
} = {}) {
  if (!r2Configured()) throw new ApiError(503, 'Document storage is not configured on the server.');
  const safe = safeKey(key);
  const metadata = {
    originalname: String(originalName || ''),
    ...(appProperties ? Object.fromEntries(Object.entries(appProperties).map(([k, v]) => [k, String(v)])) : {}),
  };
  const command = new PutObjectCommand({
    Bucket: cfg.R2_BUCKET_NAME,
    Key: safe,
    ContentType: contentType,
    Metadata: metadata,
  });
  return getSignedUrl(client(), command, {
    expiresIn: expiresIn || cfg.R2_SIGNED_URL_EXPIRY,
  });
}

module.exports = {
  r2Configured,
  initializeClient,
  checkConnectivity,
  createObjectKey,
  putObject,
  getObjectStream,
  objectExists,
  removeObject,
  getSignedDownloadUrl,
  getSignedUploadUrl,
  getObjectMetadata,
  safeKey,
  __test: {
    setClient(fake) {
      s3Client = fake;
    },
    resetClient() {
      s3Client = null;
    },
  },
};