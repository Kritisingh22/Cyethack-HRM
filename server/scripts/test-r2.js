#!/usr/bin/env node
/* Cloudflare R2 connection + permissions test: `npm run test:r2`.
 *
 * Standalone from the API/database: loads server/.env (or root .env) without
 * overriding already-set environment variables, then checks:
 *   connectivity -> upload -> HEAD metadata -> download/bytes match ->
 *   delete -> absence verification
 *
 * The probe object is written under checks/ and always removed afterwards.
 * Only environment variable names and safe error codes/HTTP statuses are ever
 * printed — never credentials, bucket, endpoint, object keys, or signed URLs.
 * Exit codes: 0 = passed, 1 = failed, 2 = not configured/invalid config.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dotenv = require('dotenv');
const {
  S3Client,
  HeadBucketCommand,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3');

const REQUIRED_NAMES = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET',
];

function readEnv() {
  const serverEnv = path.resolve(__dirname, '../.env');
  const rootEnv = path.resolve(__dirname, '../../.env');
  if (fs.existsSync(serverEnv)) {
    dotenv.config({ path: serverEnv, override: false });
  } else if (fs.existsSync(rootEnv)) {
    dotenv.config({ path: rootEnv, override: false });
  }
  const raw = (name) => (process.env[name] === undefined ? '' : String(process.env[name]).trim());
  // R2_BUCKET is canonical; R2_BUCKET_NAME is accepted for existing setups.
  return {
    accountId: raw('R2_ACCOUNT_ID'),
    accessKeyId: raw('R2_ACCESS_KEY_ID'),
    secretAccessKey: raw('R2_SECRET_ACCESS_KEY'),
    bucket: raw('R2_BUCKET') || raw('R2_BUCKET_NAME'),
    bucketVar: raw('R2_BUCKET') ? 'R2_BUCKET' : 'R2_BUCKET_NAME',
    region: raw('R2_REGION') || 'auto',
  };
}

function validateConfig(cfg) {
  const missing = [];
  if (!cfg.accountId) missing.push('R2_ACCOUNT_ID');
  if (!cfg.accessKeyId) missing.push('R2_ACCESS_KEY_ID');
  if (!cfg.secretAccessKey) missing.push('R2_SECRET_ACCESS_KEY');
  if (!cfg.bucket) missing.push('R2_BUCKET');
  if (missing.length) {
    return { missing };
  }

  if (!/^[a-f0-9]{32}$/i.test(cfg.accountId)) {
    return { invalid: 'R2_ACCOUNT_ID must be the 32-character hexadecimal Cloudflare account ID.' };
  }
  if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(cfg.bucket)) {
    return { invalid: `${cfg.bucketVar} must be a valid lowercase Cloudflare R2 bucket name.` };
  }
  return {};
}

function safeError(error) {
  const name = String((error && (error.name || error.code)) || 'Error').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 64) || 'Error';
  const code = typeof (error && error.code) === 'string'
    ? error.code.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 64)
    : '';
  const status = Number(error && error.$metadata && error.$metadata.httpStatusCode);
  const httpStatus = Number.isInteger(status) && status > 0 ? status : 0;
  return { name, code, httpStatus, lower: `${name} ${code}`.toLowerCase() };
}

function explainFailure(step, error) {
  const info = safeError(error);
  const key = info.lower;

  if (/invalidaccesskeyid/.test(key)) {
    return 'Access key ID was not recognised. Copy the R2 API token Access Key ID again.';
  }
  if (/signaturedoesnotmatch/.test(key)) {
    return 'Secret access key does not match the access key ID. Copy the R2 Secret Access Key again.';
  }
  if (/nosuchbucket/.test(key) || (step === 'connectivity' && info.httpStatus === 404)) {
    return 'Bucket was not found. Check R2_BUCKET and that it belongs to this R2_ACCOUNT_ID.';
  }
  if (/accessdenied/.test(key) || info.httpStatus === 403) {
    return 'Access denied. The R2 API token needs Object Read & Write permission scoped to this bucket.';
  }
  if (/invalidtoken|tokenrefreshrequired|expiredtoken/.test(key)) {
    return 'The R2 API token is invalid or expired. Create a new Object Read & Write token.';
  }
  if (/requesttimetooskewed/.test(key)) {
    return 'The system clock is too far from Cloudflare time. Check the machine date/time and retry.';
  }
  if (/timeout/.test(key) || /networking|econnrefused|enotfound|eai_again|eproto|socket/.test(key)) {
    return 'Could not reach Cloudflare R2. Check your internet connection, firewall/proxy and R2_ACCOUNT_ID.';
  }
  if (/nosuchkey|notfound/.test(key) || info.httpStatus === 404) {
    return 'The probe object was not found in the bucket.';
  }
  if (info.httpStatus >= 500) {
    return 'Cloudflare R2 returned a server error. Wait a moment and try again.';
  }
  return `Cloudflare R2 request failed (${info.name}${info.code && info.code !== info.name ? `/${info.code}` : ''}${info.httpStatus ? `, HTTP ${info.httpStatus}` : ''}).`;
}

function isNotFound(error) {
  const info = safeError(error);
  return info.httpStatus === 404 || /nosuchkey|notfound/.test(info.lower);
}

async function main() {
  const log = (line) => console.log(line);
  log('Cyethack HRM - Cloudflare R2 connection test');

  const cfg = readEnv();
  const config = validateConfig(cfg);
  if (config.missing) {
    log('  status: NOT CONFIGURED');
    log(`  missing: ${config.missing.join(', ')}`);
    log('  Set these variables in server/.env locally (or the Render Environment tab),');
    log('  then run: npm run test:r2');
    log('  Required: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET');
    return 2;
  }
  if (config.invalid) {
    log('  status: INVALID CONFIGURATION');
    log(`  error: ${config.invalid}`);
    return 2;
  }

  log('  config: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, ' + cfg.bucketVar + ' (set)');
  log('  region: ' + (/^[a-z0-9-]{1,32}$/i.test(cfg.region) ? cfg.region : 'auto'));

  const client = new S3Client({
    endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
    region: cfg.region || 'auto',
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    maxAttempts: 1,
    forcePathStyle: true,
    requestHandler: { connectionTimeout: 5000, requestTimeout: 30000 },
  });

  let failed = false;
  const fail = (step, error) => {
    failed = true;
    log(`  [FAILED] ${step}: ${explainFailure(step, error)}`);
  };

  try {
    await client.send(new HeadBucketCommand({ Bucket: cfg.bucket }));
    log('  [OK] connectivity (HeadBucket)');
  } catch (error) {
    fail('connectivity', error);
    log('  status: FAILED (no test object was written)');
    return 1;
  }

  const key = `checks/test-r2-${crypto.randomUUID()}.txt`;
  const payload = Buffer.from(`cyethack-r2-connection-test:${crypto.randomUUID()}`);
  const payloadSha256 = crypto.createHash('sha256').update(payload).digest('hex');
  let uploaded = false;
  let deleted = false;

  try {
    await client.send(new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
      Body: payload,
      ContentType: 'text/plain',
      Metadata: { sha256: payloadSha256 },
    }));
    uploaded = true;
    log('  [OK] upload (PutObject)');

    const head = await client.send(new HeadObjectCommand({ Bucket: cfg.bucket, Key: key }));
    const sizeMatches = Number(head.ContentLength) === payload.length;
    const checksumMatches = Boolean(
      head.Metadata && String(head.Metadata.sha256 || '').toLowerCase() === payloadSha256,
    );
    if (!sizeMatches || !checksumMatches) {
      throw Object.assign(new Error('HEAD verification mismatch'), { name: 'ProbeVerificationError' });
    }
    log('  [OK] metadata (HeadObject size + checksum)');

    const get = await client.send(new GetObjectCommand({ Bucket: cfg.bucket, Key: key }));
    const downloaded = Buffer.from(await get.Body.transformToByteArray());
    if (!downloaded.equals(payload)) {
      throw Object.assign(new Error('Downloaded bytes differ'), { name: 'ProbeVerificationError' });
    }
    log('  [OK] download (GetObject bytes match)');
  } catch (error) {
    fail(uploaded ? 'read-back' : 'upload', error);
  } finally {
    if (uploaded) {
      try {
        await client.send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }));
        deleted = true;
        log('  [OK] delete (DeleteObject)');
      } catch (error) {
        fail('delete', error);
      }
    }
  }

  if (deleted) {
    try {
      await client.send(new HeadObjectCommand({ Bucket: cfg.bucket, Key: key }));
      failed = true;
      log('  [FAILED] cleanup verification: probe object still exists after delete.');
    } catch (error) {
      if (isNotFound(error)) {
        log('  [OK] cleanup verification (probe object absent)');
      } else {
        fail('cleanup verification', error);
      }
    }
  }

  if (failed) {
    log('  status: FAILED');
    return 1;
  }
  log('  status: PASSED');
  return 0;
}

if (require.main === module) {
  main()
    .then((code) => process.exit(code))
    .catch(() => {
      // Never print raw errors here: SDK errors may include request details.
      console.error('Cloudflare R2 connection test failed unexpectedly.');
      process.exit(1);
    });
}

module.exports = { main, readEnv, validateConfig, explainFailure };
