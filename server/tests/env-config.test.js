'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const SERVER_DIR = path.resolve(__dirname, '..');
const ACCESS_SECRET = 'test-access-secret-for-environment-validation-only';
const REFRESH_SECRET = 'test-refresh-secret-for-environment-validation';
const ATLAS_URI = 'mongodb+srv://atlas-user:atlas-password@cluster.mongodb.net/cyethack_hr';
const BASE_ENV = {
  NODE_ENV: 'development',
  MONGODB_URI: '',
  JWT_SECRET: '',
  JWT_REFRESH_SECRET: '',
  PORT: '5000',
  HOST: '0.0.0.0',
  CORS_ORIGINS: '',
  DOCUMENT_STORAGE: 'auto',
  EMAIL_ENABLED: 'false',
  RENDER: '',
  RENDER_SERVICE_ID: '',
  RENDER_EXTERNAL_URL: '',
};

function loadConfig(overrides = {}, removed = []) {
  const env = { ...process.env, ...BASE_ENV, ...overrides };
  for (const name of removed) delete env[name];
  return spawnSync(
    process.execPath,
    ['-e', [
      'try {',
      'const c = require("./config/env");',
      'const uri = c.MONGODB_URI ? new URL(c.MONGODB_URI) : null;',
      'console.log(JSON.stringify({',
      'NODE_ENV: c.NODE_ENV,',
      'mongoProtocol: uri && uri.protocol,',
      'mongoHost: uri && uri.hostname,',
      'mongoPort: uri && Number(uri.port || 27017),',
      'mongoDatabase: uri && decodeURIComponent(uri.pathname.slice(1)),',
      'PORT: c.PORT, HOST: c.HOST, TRUST_PROXY: c.TRUST_PROXY,',
      'FRONTEND_DIST: c.FRONTEND_DIST,',
      'FRONTEND_URL: c.FRONTEND_URL, PORTAL_URL: c.PORTAL_URL,',
      'CORS_ORIGINS: c.CORS_ORIGINS,',
      'JWT_SECRETS_DISTINCT: c.JWT_SECRET !== c.JWT_REFRESH_SECRET,',
      'DOCUMENT_STORAGE: c.DOCUMENT_STORAGE,',
      'R2_ENDPOINT: c.R2_ENDPOINT,',
      'R2_PUBLIC_DEVELOPMENT_URL: c.R2_PUBLIC_DEVELOPMENT_URL,',
      'R2_BUCKET: c.R2_BUCKET,',
      'R2_BUCKET_NAME: c.R2_BUCKET_NAME,',
      'R2_SIGNED_URL_EXPIRY: c.R2_SIGNED_URL_EXPIRY',
      '}));',
      '} catch (error) { console.error(error.message); process.exitCode = 1; }',
    ].join(' ')],
    { cwd: SERVER_DIR, encoding: 'utf8', env },
  );
}

function parsed(result) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout.trim());
}

const local = loadConfig({ PORT: '4321' });
assert.notEqual(local.status, 0, local.stderr);
assert.match(local.stderr, /MONGODB_URI environment variable is required/);
assert.doesNotMatch(local.stdout + local.stderr, /127\.0\.0\.1|localhost/);

const fromLocalEnvFile = loadConfig({}, [
  'NODE_ENV',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
]);
assert.notEqual(fromLocalEnvFile.status, 0, fromLocalEnvFile.stderr);
assert.match(fromLocalEnvFile.stderr, /MONGODB_URI environment variable is required/);
assert.doesNotMatch(fromLocalEnvFile.stdout + fromLocalEnvFile.stderr, /127\.0\.0\.1|localhost/);

const customLocalMongo = parsed(loadConfig({
  MONGODB_URI: 'mongodb://localhost:27018/hrm_dev',
}));
assert.equal(customLocalMongo.mongoHost, 'localhost');
assert.equal(customLocalMongo.mongoPort, 27018);
assert.equal(customLocalMongo.mongoDatabase, 'hrm_dev');

const localWithUri = parsed(loadConfig({
  PORT: '4321',
  MONGODB_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/cyethack_hr?retryWrites=true&w=majority',
}));
assert.equal(localWithUri.NODE_ENV, 'development');
assert.equal(localWithUri.mongoProtocol, 'mongodb+srv:');
assert.equal(localWithUri.mongoHost, 'cluster.mongodb.net');
assert.equal(localWithUri.mongoDatabase, 'cyethack_hr');
assert.equal(localWithUri.PORT, 4321);
assert.equal(localWithUri.HOST, '127.0.0.1');
assert.equal(localWithUri.TRUST_PROXY, 0);
assert.match(localWithUri.FRONTEND_DIST, /server[\\/]public$/);
assert.equal(localWithUri.FRONTEND_URL, 'http://localhost:4321');
assert.deepEqual(localWithUri.CORS_ORIGINS, ['http://localhost:4321', 'http://localhost:5173']);
assert.equal(localWithUri.JWT_SECRETS_DISTINCT, true);
assert.equal(localWithUri.DOCUMENT_STORAGE, 'auto');

const invalidLocalMongo = loadConfig({ MONGODB_URI: 'postgres://localhost/hrm' });
assert.notEqual(invalidLocalMongo.status, 0);
assert.match(invalidLocalMongo.stderr, /MONGODB_URI must use mongodb:\/\/ or mongodb\+srv:\/\//);

const malformedLocalMongo = loadConfig({ MONGODB_URI: 'mongodb://[invalid/cyethack_hr' });
assert.notEqual(malformedLocalMongo.status, 0);
assert.match(malformedLocalMongo.stderr, /URL_ENCODED_PASSWORD.*without quotes or placeholder text/);

const invalidImportCheck = spawnSync(
  process.execPath,
  ['scripts/check-imports.js'],
  {
    cwd: SERVER_DIR,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...BASE_ENV,
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb://[invalid/cyethack_hr',
      JWT_SECRET: ACCESS_SECRET,
      JWT_REFRESH_SECRET: REFRESH_SECRET,
    },
  },
);
assert.notEqual(invalidImportCheck.status, 0);
assert.match(invalidImportCheck.stderr, /\[CONFIG CHECK FAILED\] server\/config\/env\.js/);
assert.match(invalidImportCheck.stderr, /URL_ENCODED_PASSWORD.*without quotes or placeholder text/);
assert.doesNotMatch(invalidImportCheck.stderr, /\[IMPORT CHECK FAILED\]/);

const missingProduction = loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: '',
  JWT_SECRET: '',
  JWT_REFRESH_SECRET: '',
});
assert.notEqual(missingProduction.status, 0);
assert.match(missingProduction.stderr, /Missing required environment variables: MONGODB_URI, JWT_SECRET, JWT_REFRESH_SECRET/);
assert.doesNotMatch(missingProduction.stderr, /atlas-password|test-access-secret/);

const missingRenderConfiguration = loadConfig({
  RENDER: 'true',
  MONGODB_URI: '',
  JWT_SECRET: '',
  JWT_REFRESH_SECRET: '',
}, ['NODE_ENV']);
assert.notEqual(missingRenderConfiguration.status, 0);
assert.match(missingRenderConfiguration.stderr, /Missing required environment variables: MONGODB_URI, JWT_SECRET, JWT_REFRESH_SECRET/);

const production = parsed(loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
  PORT: '10000',
  RENDER_EXTERNAL_URL: 'https://hrm-service.onrender.com/',
  CORS_ORIGINS: '',
  EMAIL_ENABLED: 'false',
  DOCUMENT_STORAGE: 'auto',
}));
assert.equal(production.mongoProtocol, 'mongodb+srv:');
assert.equal(production.mongoHost, 'cluster.mongodb.net');
assert.equal(production.mongoDatabase, 'cyethack_hr');
assert.equal(production.PORT, 10000);
assert.equal(production.HOST, '0.0.0.0');
assert.equal(production.TRUST_PROXY, 1);
assert.equal(production.FRONTEND_URL, 'https://hrm-service.onrender.com');
assert.equal(production.PORTAL_URL, production.FRONTEND_URL);
assert.deepEqual(production.CORS_ORIGINS, []);

const minimalProduction = parsed(loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
  PORT: '10000',
  CORS_ORIGINS: '',
  EMAIL_ENABLED: 'false',
  DOCUMENT_STORAGE: 'auto',
  RENDER: 'true',
  RENDER_EXTERNAL_URL: '',
}));
assert.equal(minimalProduction.NODE_ENV, 'production');
assert.equal(minimalProduction.PORT, 10000);
assert.equal(minimalProduction.HOST, '0.0.0.0');
assert.deepEqual(minimalProduction.CORS_ORIGINS, []);

const noSecretsLogged = loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
  RENDER_EXTERNAL_URL: 'https://hrm-service.onrender.com',
  CORS_ORIGINS: '',
  EMAIL_ENABLED: 'false',
  DOCUMENT_STORAGE: 'auto',
});
assert.equal(noSecretsLogged.status, 0, noSecretsLogged.stderr);
assert.doesNotMatch(noSecretsLogged.stdout + noSecretsLogged.stderr, /atlas-password|test-access-secret|test-refresh-secret/);

const prodLocalMongo = loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/cyethack_hr',
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
});
assert.notEqual(prodLocalMongo.status, 0);
assert.match(prodLocalMongo.stderr, /Production MONGODB_URI must be a MongoDB Atlas mongodb\+srv:\/\//);

const weakSecret = loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: 'weak',
  JWT_REFRESH_SECRET: REFRESH_SECRET,
});
assert.notEqual(weakSecret.status, 0);
assert.match(weakSecret.stderr, /JWT_SECRET must be a strong, non-placeholder random secret/);

const productionLocalStorage = loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
  DOCUMENT_STORAGE: 'local',
});
assert.notEqual(productionLocalStorage.status, 0);
assert.match(productionLocalStorage.stderr, /DOCUMENT_STORAGE=local is not permitted in production/);

const reusedSecrets = loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: ACCESS_SECRET,
});
assert.notEqual(reusedSecrets.status, 0);
assert.match(reusedSecrets.stderr, /JWT_SECRET and JWT_REFRESH_SECRET must be different secrets/);

const corsList = parsed(loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
  CORS_ORIGINS: ' https://hr.example.com/ , https://portal.example.com/// ',
  RENDER_EXTERNAL_URL: 'https://hrm-service.onrender.com',
}));
assert.deepEqual(corsList.CORS_ORIGINS, ['https://hr.example.com', 'https://portal.example.com']);

const badCors = loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
  CORS_ORIGINS: 'https://hr.example.com, ,https://portal.local',
});
assert.notEqual(badCors.status, 0);
assert.match(badCors.stderr, /CORS_ORIGINS entry 2 is empty/);
assert.match(badCors.stderr, /CORS_ORIGINS entry 3 must use a public hostname/);

const disabledOptionalIntegrations = loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
  EMAIL_ENABLED: 'false',
  DOCUMENT_STORAGE: 'auto',
}, [
  'SMTP_HOST',
  'SMTP_USER',
  'SMTP_PASSWORD',
  'SMTP_FROM',
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'R2_ENDPOINT',
]);
assert.equal(disabledOptionalIntegrations.status, 0, disabledOptionalIntegrations.stderr);

const enabledEmailMissingSettings = loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
  EMAIL_ENABLED: 'true',
  DOCUMENT_STORAGE: 'auto',
}, ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM']);
assert.notEqual(enabledEmailMissingSettings.status, 0);
assert.match(enabledEmailMissingSettings.stderr, /Missing required environment variables: SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM/);

const renderDevelopment = loadConfig({
  NODE_ENV: 'development',
  RENDER: 'true',
});
assert.notEqual(renderDevelopment.status, 0);
assert.match(renderDevelopment.stderr, /Render deployments require NODE_ENV=production/);

/* ---- Cloudflare R2 endpoint derivation --------------------------------- */
const R2_ENV = {
  DOCUMENT_STORAGE: 'cloudflare-r2',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/cyethack_hr',
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
  R2_ACCOUNT_ID: '0123456789abcdef0123456789abcdef',
  R2_ACCESS_KEY_ID: 'r2-access-key',
  R2_SECRET_ACCESS_KEY: 'r2-secret-key',
  R2_BUCKET_NAME: 'cyethackhrstorage',
  R2_SIGNED_URL_EXPIRY: '300',
};
const r2WithBucketPath = parsed(loadConfig({ ...R2_ENV }));
assert.equal(
  r2WithBucketPath.R2_ENDPOINT,
  'https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com',
);
assert.equal(r2WithBucketPath.R2_BUCKET_NAME, 'cyethackhrstorage');
assert.equal(r2WithBucketPath.R2_BUCKET, 'cyethackhrstorage');
assert.equal(r2WithBucketPath.R2_SIGNED_URL_EXPIRY, 300);

const r2CanonicalBucket = parsed(loadConfig({
  ...R2_ENV,
  R2_BUCKET: 'canonical-files-bucket',
  R2_BUCKET_NAME: '',
}, ['R2_BUCKET_NAME']));
assert.equal(r2CanonicalBucket.R2_BUCKET, 'canonical-files-bucket');
assert.equal(r2CanonicalBucket.R2_BUCKET_NAME, 'canonical-files-bucket');

const r2ProductionCanonical = parsed(loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
  DOCUMENT_STORAGE: 'cloudflare-r2',
  R2_ACCOUNT_ID: '0123456789abcdef0123456789abcdef',
  R2_ACCESS_KEY_ID: 'r2-access-key',
  R2_SECRET_ACCESS_KEY: 'r2-secret-key',
  R2_BUCKET: 'canonical-files-bucket',
}, ['R2_BUCKET_NAME']));
assert.equal(r2ProductionCanonical.R2_BUCKET, 'canonical-files-bucket');
assert.equal(r2ProductionCanonical.R2_BUCKET_NAME, 'canonical-files-bucket');

const r2ProductionMissingBucket = loadConfig({
  NODE_ENV: 'production',
  MONGODB_URI: ATLAS_URI,
  JWT_SECRET: ACCESS_SECRET,
  JWT_REFRESH_SECRET: REFRESH_SECRET,
  DOCUMENT_STORAGE: 'cloudflare-r2',
  R2_ACCOUNT_ID: '0123456789abcdef0123456789abcdef',
  R2_ACCESS_KEY_ID: 'r2-access-key',
  R2_SECRET_ACCESS_KEY: 'r2-secret-key',
}, ['R2_BUCKET', 'R2_BUCKET_NAME']);
assert.notEqual(r2ProductionMissingBucket.status, 0);
assert.match(r2ProductionMissingBucket.stderr, /Missing required environment variables: R2_BUCKET/);
assert.doesNotMatch(r2ProductionMissingBucket.stderr, /r2-access-key|r2-secret-key/);

const r2PublicDevUrl = parsed(loadConfig({
  ...R2_ENV,
  R2_PUBLIC_DEVELOPMENT_URL: 'https://pub-d6af81b4a744458daf77499254a44956.r2.dev',
}));
assert.equal(
  r2PublicDevUrl.R2_PUBLIC_DEVELOPMENT_URL,
  'https://pub-d6af81b4a744458daf77499254a44956.r2.dev',
);

console.log('Environment configuration tests passed.');
