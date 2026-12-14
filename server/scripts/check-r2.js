#!/usr/bin/env node
/* Cloudflare R2 diagnostics for the Cyethack HRM document store.
 *
 *   node scripts/check-r2.js             → config + signed-URL generation (no writes)
 *   node scripts/check-r2.js --roundtrip → also PUT/GET/DELETE a tiny probe object
 *
 * The round-trip goes through the exact same helpers the API uses, so a pass
 * means uploads, downloads and deletes will work in production. The probe is
 * written under `checks/` and always removed afterwards.
 *
 * Exit codes: 0 = all attempted checks passed, 1 = a check failed,
 *             2 = R2 is not configured.
 *
 * Credentials are never printed. The bucket stays private throughout.
 */
'use strict';

const crypto = require('crypto');
const cfg = require('../config/env');
const r2 = require('../services/r2Storage');

function collect(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function hasSignature(url) {
  return (
    typeof url === 'string' &&
    /^https:\/\//i.test(url) &&
    /[?&]X-Amz-Signature=/i.test(url) &&
    /[?&]X-Amz-Expires=/i.test(url)
  );
}

async function main() {
  const args = process.argv.slice(2);
  const roundtrip = args.includes('--roundtrip');
  const log = (line) => console.log(line);

  log('Cyethack HRM — Cloudflare R2 diagnostics');
  log('  DOCUMENT_STORAGE: ' + cfg.DOCUMENT_STORAGE);
  log('  bucket: ' + (cfg.R2_BUCKET_NAME || '(unset)'));
  log('  endpoint: ' + (cfg.R2_ENDPOINT || '(unset)'));
  log('  region: ' + (cfg.R2_REGION || 'auto'));
  log('  signed URL expiry: ' + cfg.R2_SIGNED_URL_EXPIRY + 's');

  if (!r2.r2Configured()) {
    log('  status: NOT CONFIGURED');
    log('  set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY,');
    log('  R2_BUCKET_NAME and R2_ENDPOINT in the backend environment.');
    return 2;
  }

  // Signing is pure local crypto — this proves the endpoint/bucket/key wiring
  // without touching the network.
  const signed = await r2.getSignedDownloadUrl({
    key: 'checks/signing-probe.txt',
    expiresIn: 60,
    disposition: 'inline',
    filename: 'signing-probe.txt',
    contentType: 'text/plain',
  });
  if (!hasSignature(signed)) {
    log('  signed URL generation: FAILED (unexpected URL shape)');
    return 1;
  }
  log('  signed URL generation: OK (60s probe)');

  if (!roundtrip) {
    log('  (no writes performed — pass --roundtrip to test put/get/delete)');
    return 0;
  }

  const key = `checks/r2-check-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.txt`;
  const payload = Buffer.from('cyethack-hrm R2 round-trip probe ' + new Date().toISOString());
  const expected = sha256(payload);
  let uploaded = false;

  try {
    const put = await r2.putObject({
      key,
      buffer: payload,
      contentType: 'text/plain',
      originalName: 'r2-check.txt',
    });
    uploaded = true;
    if (put.checksum !== expected) throw new Error('upload checksum mismatch');
    log(`  1) uploaded ${payload.length} bytes → ${key}`);

    const { stream } = await r2.getObjectStream({ provider: 'cloudflare-r2', key });
    const fetched = await collect(stream);
    if (sha256(fetched) !== expected) throw new Error('downloaded bytes do not match');
    log(`  2) downloaded ${fetched.length} bytes — checksum verified ✔`);

    const inline = await r2.getSignedDownloadUrl({
      key,
      expiresIn: 60,
      disposition: 'inline',
      filename: 'r2-check.txt',
      contentType: 'text/plain',
    });
    if (!hasSignature(inline)) throw new Error('signed URL generation failed');
    log('  3) short-lived signed URL generated ✔');

    const removed = await r2.removeObject({ provider: 'cloudflare-r2', key });
    uploaded = false;
    if (!removed || removed.removed !== true) throw new Error('delete did not remove the probe');
    log('  4) probe object removed ✔');

    log('  status: OK');
    return 0;
  } catch (error) {
    log('  status: FAILED — ' + (error.message || error));
    return 1;
  } finally {
    if (uploaded) {
      try {
        await r2.removeObject({ provider: 'cloudflare-r2', key });
      } catch {
        /* best-effort cleanup — a stray probes/ object is harmless */
      }
    }
  }
}

if (require.main === module) {
  main()
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { main };
