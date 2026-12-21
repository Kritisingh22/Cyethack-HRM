#!/usr/bin/env node
/* Cloudflare R2 diagnostics for the Cyethack HRM document store.
 *
 *   node scripts/check-r2.js             -> config + signed-URL generation (no writes)
 *   node scripts/check-r2.js --roundtrip -> full diagnostic: initialization,
 *       connectivity, upload, HEAD, download, SHA-256 comparison, delete, and
 *       absence verification, using the same storage helpers as the API.
 *
 * The probe is written under `checks/` and always removed afterwards.
 * Exit codes: 0 = all attempted checks passed, 1 = a check failed,
 *             2 = R2 is not configured.
 * Credentials, bucket name, endpoint, object keys, and checksum values are
 * never printed. The bucket stays private throughout.
 */
'use strict';

const cfg = require('../config/env');
const r2 = require('../services/r2Storage');
const { runR2Diagnostic, STEP_NAMES } = require('../services/r2Diagnostic');

function hasSignature(url) {
  return (
    typeof url === 'string' &&
    /^https:\/\//i.test(url) &&
    /[?&]X-Amz-Signature=/i.test(url) &&
    /[?&]X-Amz-Expires=/i.test(url)
  );
}

const STEP_LABELS = {
  initialization: 'initialization',
  connectivity: 'connectivity',
  upload: 'upload',
  head: 'HEAD metadata verification',
  download: 'download',
  checksumComparison: 'SHA-256 comparison',
  delete: 'delete',
  absenceVerification: 'absence verification',
};

async function main() {
  const args = process.argv.slice(2);
  const roundtrip = args.includes('--roundtrip');
  const log = (line) => console.log(line);

  log('Cyethack HRM - Cloudflare R2 diagnostics');
  log('  provider: cloudflare-r2');
  log('  document storage mode: ' + cfg.DOCUMENT_STORAGE);
  log('  configured: ' + (r2.r2Configured() ? 'yes' : 'no'));
  log('  signed URL expiry: ' + cfg.R2_SIGNED_URL_EXPIRY + 's');

  if (!r2.r2Configured()) {
    log('  status: NOT CONFIGURED');
    log('  set the required R2 environment variables (account id, access key,');
    log('  secret key, bucket name) on the backend before running this check.');
    return 2;
  }

  // Signing is pure local crypto: proves the S3 wiring and URL shape without
  // touching the network or printing the signed URL.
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
    log('  (no writes performed - pass --roundtrip to run the complete diagnostic)');
    return 0;
  }

  const result = await runR2Diagnostic();
  for (const name of STEP_NAMES) {
    const step = result.steps[name] || { ok: false };
    const suffix = step.skipped
      ? 'SKIPPED'
      : step.ok
        ? 'OK'
        : 'FAILED' + (step.errorCode ? ` (${step.errorCode})` : '');
    log(`  ${STEP_LABELS[name]}: ${suffix}`);
  }
  log('  status: ' + (result.ok ? 'OK' : 'FAILED'));
  return result.ok ? 0 : 1;
}

if (require.main === module) {
  main()
    .then((code) => process.exit(code))
    .catch(() => {
      console.error('R2 diagnostic failed unexpectedly.');
      process.exit(1);
    });
}

module.exports = { main };
