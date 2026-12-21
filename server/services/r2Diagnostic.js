/* Cloudflare R2 end-to-end diagnostic used by the protected admin endpoint and
 * the check-r2 CLI. It exercises the exact storage helpers the application uses:
 *
 *   initialization -> connectivity -> upload -> HEAD -> download
 *     -> SHA-256 comparison -> delete -> absence verification
 *
 * The result is deliberately status-only: it never includes the bucket name,
 * endpoint, object key, credentials, signed URL, or checksum values.
 */
'use strict';

const crypto = require('crypto');
const r2 = require('./r2Storage');

const STEP_NAMES = [
  'initialization',
  'connectivity',
  'upload',
  'head',
  'download',
  'checksumComparison',
  'delete',
  'absenceVerification',
];

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function collect(stream) {
  return new Promise((resolve, reject) => {
    if (!stream || typeof stream.on !== 'function') {
      reject(new Error('Storage response did not include a readable stream.'));
      return;
    }
    const chunks = [];
    stream.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
}

function safeErrorCode(error) {
  const candidate = String(
    (error && (error.code || error.name)) || 'StorageError',
  );
  return /^[A-Za-z0-9_.-]{1,64}$/.test(candidate) ? candidate : 'StorageError';
}

function failedStep(error) {
  return { ok: false, errorCode: safeErrorCode(error) };
}

function notRun() {
  return { ok: false, skipped: true };
}

async function runR2Diagnostic() {
  const steps = {};
  for (const name of STEP_NAMES) steps[name] = notRun();
  const result = {
    provider: 'cloudflare-r2',
    configured: false,
    ok: false,
    steps,
  };

  if (!r2.r2Configured()) {
    steps.initialization = { ok: false, errorCode: 'StorageNotConfigured' };
    return result;
  }

  result.configured = true;

  try {
    r2.initializeClient();
    steps.initialization = { ok: true };
  } catch (error) {
    steps.initialization = failedStep(error);
    return result;
  }

  try {
    await r2.checkConnectivity();
    steps.connectivity = { ok: true };
  } catch (error) {
    steps.connectivity = failedStep(error);
    return result;
  }

  const key = r2.createObjectKey('checks/r2-diagnostic');
  const payload = Buffer.from(`cyethack-hrm-r2-diagnostic:${crypto.randomUUID()}`);
  const expectedSha256 = sha256(payload);
  let uploaded = false;

  try {
    const put = await r2.putObject({
      key,
      buffer: payload,
      contentType: 'text/plain',
      originalName: 'r2-diagnostic.txt',
      diagnostics: { requestId: 'r2-diagnostic' },
    });
    uploaded = true;
    steps.upload = {
      ok:
        put &&
        put.provider === 'cloudflare-r2' &&
        put.size === payload.length &&
        typeof put.checksum === 'string' &&
        put.checksum.toLowerCase() === expectedSha256,
    };
  } catch (error) {
    steps.upload = failedStep(error);
    return result;
  }

  try {
    const meta = await r2.getObjectMetadata({ provider: 'cloudflare-r2', key });
    const sizeMatches = Number(meta.size) === payload.length;
    const checksumMetadataMatches =
      !!meta.metadata &&
      typeof meta.metadata.sha256 === 'string' &&
      meta.metadata.sha256.toLowerCase() === expectedSha256;
    const contentTypeMatches = meta.contentType === 'text/plain';
    steps.head = {
      ok: sizeMatches && checksumMetadataMatches && contentTypeMatches,
      sizeMatches,
      checksumMetadataMatches,
      contentTypeMatches,
    };
  } catch (error) {
    steps.head = failedStep(error);
  }

  let downloaded = null;
  try {
    const { stream } = await r2.getObjectStream({ provider: 'cloudflare-r2', key });
    downloaded = await collect(stream);
    steps.download = {
      ok: Buffer.isBuffer(downloaded) && downloaded.length === payload.length,
      bytesRead: downloaded ? downloaded.length : 0,
    };
  } catch (error) {
    steps.download = failedStep(error);
  }

  if (downloaded) {
    const lengthMatches = downloaded.length === payload.length;
    const sha256Matches = sha256(downloaded) === expectedSha256;
    steps.checksumComparison = {
      ok: lengthMatches && sha256Matches,
      lengthMatches,
      sha256Matches,
    };
  } else {
    steps.checksumComparison = { ok: false, errorCode: 'DownloadUnavailable' };
  }

  if (uploaded) {
    try {
      const removed = await r2.removeObject({ provider: 'cloudflare-r2', key });
      steps.delete = { ok: !!(removed && removed.removed === true) };
    } catch (error) {
      steps.delete = failedStep(error);
    }

    try {
      const exists = await r2.objectExists({ provider: 'cloudflare-r2', key });
      steps.absenceVerification = { ok: exists === false, absent: exists === false };
    } catch (error) {
      steps.absenceVerification = failedStep(error);
    }
  }

  if (!steps.delete.ok) {
    // Best-effort cleanup; the step result remains failed and no details leak.
    try {
      await r2.removeObject({ provider: 'cloudflare-r2', key });
    } catch {
      /* ignore cleanup errors here */
    }
  }

  result.ok = STEP_NAMES.every((name) => steps[name] && steps[name].ok === true);
  return result;
}

module.exports = { runR2Diagnostic, STEP_NAMES };
