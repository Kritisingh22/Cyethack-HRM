/* Storage service — provider-aware object storage for document bytes.
 *
 * MongoDB only ever stores metadata; the bytes live behind this seam:
 *   - 'local'         : <cwd>/uploads on disk (dev / tests — never served directly;
 *                        all downloads stream through the authenticated controllers)
 *   - 'google-drive'  : private Google Drive folder via services/googleDrive.js
 *   - 'cloudflare-r2' : private Cloudflare R2 bucket via services/r2Storage.js
 *
 * Selection: DOCUMENT_STORAGE=local|google-drive|cloudflare-r2. Every record remembers its provider, so pre-existing files keep
 * working when the provider changes — there is no bulk migration step here;
 * see scripts/migrate-uploads-to-r2.js for moving local uploads into R2.
 *
 * All providers expose the same four operations:
 *   putObject({key, buffer, contentType, originalName, appProperties})
 *   getObjectStream({provider, key})      → { stream, contentLength, contentType }
 *   objectExists({provider, key})         → boolean
 *   removeObject({provider, key})         → { removed, mode }
 *
 * Downloads are served through short-lived signed URLs (R2) or by streaming
 * through this controller (local / Drive) — no permanent or public links are
 * ever exposed, and raw paths are never sent to clients.
 *
 * Tests may install a fake Drive adapter through __test.setDriveAdapter() —
 * this exercises OUR orchestration only; live Drive behavior is covered
 * separately by tests/documents-live.test.js against the real API.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cfg = require('../config/env');
const ApiError = require('../utils/ApiError');
const r2 = require('./r2Storage');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/* ---------------- local helpers ---------------- */

/** Prevent path traversal: keep only basename-safe segments. */
function safeKey(fileKey) {
  return String(fileKey).replace(/[^a-zA-Z0-9._/-]/g, '_').replace(/\.\./g, '');
}

function filePath(fileKey) {
  return path.join(UPLOAD_DIR, safeKey(fileKey));
}

/** Safe, human-readable Drive filename derived from the storage key. */
function safeDriveName(storageKey, originalName) {
  const base = path.basename(String(storageKey || 'document'));
  let name = base.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 180);
  if (!path.extname(name)) {
    const ext = path.extname(String(originalName || '')).replace(/[^A-Za-z0-9.]/g, '').slice(0, 12);
    name += ext;
  }
  return name || 'document';
}

/* ---------------- provider selection + test seam ---------------- */

let driveAdapter = null; // test-only override

function driveModule() {
  return driveAdapter || require('./googleDrive');
}

function driveConfigured() {
  try {
    return driveModule().isConfigured();
  } catch {
    return false;
  }
}

function r2Configured() {
  return r2.r2Configured();
}

function activeProvider() {
  if (cfg.DOCUMENT_STORAGE !== 'auto') {
    if (cfg.DOCUMENT_STORAGE === 'cloudflare-r2' && !r2Configured()) {
      throw new ApiError(503, 'Document storage is not configured on the server. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME.');
    }
    return cfg.DOCUMENT_STORAGE;
  }
  if (r2Configured()) return 'cloudflare-r2';
  if (driveConfigured()) return 'google-drive';
  if (cfg.isProd) {
    throw new ApiError(503, 'Document storage is not configured on the server. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME.');
  }
  return 'local';
}

const __test = {
  /** Install a fake Drive adapter (unit tests only; never used in production). */
  setDriveAdapter(fake) {
    driveAdapter = fake;
  },
  resetDriveAdapter() {
    driveAdapter = null;
  },
};

const SUPPORTED_PROVIDERS = new Set(['local', 'google-drive', 'cloudflare-r2']);

function assertProvider(provider) {
  if (!SUPPORTED_PROVIDERS.has(provider)) {
    throw new ApiError(400, 'Unsupported storage provider.');
  }
}

/** Convert raw SDK/filesystem failures into a controlled API error. */
function controlledStorageError(error) {
  if (error instanceof ApiError) return error;
  return new ApiError(502, 'Document storage is unavailable. Please try again.');
}

/* ---------------- operations ---------------- */

/**
 * Store a buffer and return where it landed.
 * @returns {{provider:string, key:string, driveFileId:string|null, folderId:string|null, size:number, checksum:string}}
 */
async function putObject({ key, buffer, contentType, originalName, appProperties, diagnostics }) {
  if (!Buffer.isBuffer(buffer)) throw new ApiError(500, 'Upload payload must be a buffer.');
  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
  const provider = activeProvider();
  assertProvider(provider);

  if (provider === 'google-drive') {
    if (!driveConfigured()) throw new ApiError(503, 'Document storage is not configured on the server.');
    const drive = driveModule();
    try {
      const file = await drive.uploadFile({
        name: safeDriveName(key, originalName),
        buffer,
        mimeType: contentType || 'application/octet-stream',
        parentId: cfg.GOOGLE_DRIVE_FOLDER_ID,
        appProperties: { managedBy: 'cyethack-hrm', ...(appProperties || {}) },
      });
      return { provider, key: file.id, driveFileId: file.id, folderId: cfg.GOOGLE_DRIVE_FOLDER_ID, size: buffer.length, checksum };
    } catch (error) {
      throw controlledStorageError(error);
    }
  }

  if (provider === 'cloudflare-r2') {
    try {
      return await r2.putObject({ key, buffer, contentType, originalName, appProperties, diagnostics });
    } catch (error) {
      throw controlledStorageError(error);
    }
  }

  const stored = safeKey(key);
  const full = filePath(stored);
  try {
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, buffer);
  } catch (error) {
    try { fs.rmSync(full, { force: true }); } catch { /* best effort */ }
    throw controlledStorageError(error);
  }
  return { provider: 'local', key: stored, driveFileId: null, folderId: null, size: buffer.length, checksum };
}

/** Readable stream of the stored bytes. Missing files → 404 ApiError. */
async function getObjectStream({ provider, key }) {
  assertProvider(provider);
  if (provider === 'google-drive') {
    if (!driveConfigured()) throw new ApiError(503, 'Document storage is not configured on the server.');
    // Drive's media stream does not expose a reliable length; the controller
    // simply omits Content-Length in that case.
    try {
      return {
        stream: await driveModule().getFileStream(key),
        contentLength: undefined,
        contentType: undefined,
      };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw controlledStorageError(error);
    }
  }
  if (provider === 'cloudflare-r2') {
    try {
      return await r2.getObjectStream({ provider, key });
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw controlledStorageError(error);
    }
  }
  const full = filePath(safeKey(key));
  let stat;
  try {
    stat = await fs.promises.stat(full);
  } catch (error) {
    if (error && error.code === 'ENOENT') throw ApiError.notFound('File is missing on the server.');
    throw controlledStorageError(error);
  }
  return {
    stream: fs.createReadStream(full),
    contentLength: stat.size,
    contentType: undefined,
  };
}

/** Existence check (used by reconciliation; 404s are false, other errors throw). */
async function objectExists({ provider, key }) {
  assertProvider(provider);
  if (provider === 'google-drive') {
    if (!driveConfigured()) throw new ApiError(503, 'Document storage is not configured on the server.');
    try {
      return await driveModule().fileExists(key);
    } catch (error) {
      throw controlledStorageError(error);
    }
  }
  if (provider === 'cloudflare-r2') {
    try {
      return await r2.objectExists({ provider, key });
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw controlledStorageError(error);
    }
  }
  return fs.existsSync(filePath(safeKey(key)));
}

/** Delete/trash a stored object. Never reports success for an unavailable provider. */
async function removeObject({ provider, key }) {
  assertProvider(provider);
  if (provider === 'google-drive') {
    if (!driveConfigured()) throw new ApiError(503, 'Document storage is not configured on the server.');
    try {
      await driveModule().trashFile(key);
      return { removed: true, mode: 'trashed' };
    } catch (e) {
      if (e instanceof ApiError && e.statusCode === 404) return { removed: false, mode: 'absent' };
      throw controlledStorageError(e);
    }
  }
  if (provider === 'cloudflare-r2') {
    try {
      return await r2.removeObject({ provider, key });
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw controlledStorageError(error);
    }
  }
  const full = filePath(safeKey(key));
  try {
    const existed = fs.existsSync(full);
    fs.rmSync(full, { force: true });
    return { removed: existed, mode: existed ? 'deleted' : 'absent' };
  } catch (error) {
    throw controlledStorageError(error);
  }
}

/** Generate a short-lived signed URL for authorized download/preview (R2 only). */
async function getSignedDownloadUrl({ key, expiresIn, disposition, filename, contentType }) {
  try {
    return await r2.getSignedDownloadUrl({ key, expiresIn, disposition, filename, contentType });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw controlledStorageError(error);
  }
}

async function getSignedUploadUrl(options) {
  try {
    return await r2.getSignedUploadUrl(options);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw controlledStorageError(error);
  }
}

async function getObjectMetadata({ provider, key }) {
  assertProvider(provider);
  if (provider === 'cloudflare-r2') {
    try {
      return await r2.getObjectMetadata({ provider, key });
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw controlledStorageError(error);
    }
  }
  throw new ApiError(400, 'Metadata reads are only available for Cloudflare R2 objects.');
}

function createObjectKey(prefix) {
  return r2.createObjectKey(prefix);
}

module.exports = {
  UPLOAD_DIR,
  safeKey,
  activeProvider,
  driveConfigured,
  r2Configured,
  putObject,
  getObjectStream,
  objectExists,
  removeObject,
  getSignedDownloadUrl,
  getSignedUploadUrl,
  getObjectMetadata,
  createObjectKey,
  __test,
};
