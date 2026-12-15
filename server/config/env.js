/* Central configuration for the server. Local .env values fill gaps only;
 * production hosts provide their configuration through the process environment. */
'use strict';

const path = require('path');
const net = require('net');
const fs = require('fs');
const dotenv = require('dotenv');

const isRender = process.env.RENDER === 'true' || Boolean(process.env.RENDER_SERVICE_ID);
const environmentBeforeDotenv = (process.env.NODE_ENV || 'development').trim();
if (!isRender && environmentBeforeDotenv === 'development') {
  const serverEnvPath = path.resolve(__dirname, '../.env');
  const rootEnvPath = path.resolve(__dirname, '../../.env');
  const localEnvPath = fs.existsSync(serverEnvPath) ? serverEnvPath : rootEnvPath;
  if (fs.existsSync(localEnvPath)) dotenv.config({ path: localEnvPath, override: false });
}

function value(name, fallback) {
  const raw = process.env[name];
  return raw === undefined ? fallback : raw.trim();
}

const NODE_ENV = value('NODE_ENV', isRender ? 'production' : 'development');
if (!['development', 'test', 'production'].includes(NODE_ENV)) {
  throw new Error('NODE_ENV must be development, test, or production.');
}
const isProd = NODE_ENV === 'production';
const isTest = NODE_ENV === 'test';
if (isRender && !isProd) {
  throw new Error('Render deployments require NODE_ENV=production.');
}

function integer(name, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const raw = value(name, String(fallback));
  if (!/^-?\d+$/.test(raw)) throw new Error(`${name} must be an integer.`);
  const result = Number(raw);
  if (!Number.isSafeInteger(result) || result < min || result > max) {
    throw new Error(`${name} must be between ${min} and ${max}.`);
  }
  return result;
}

function boolean(name, fallback) {
  const raw = value(name, String(fallback)).toLowerCase();
  if (raw !== 'true' && raw !== 'false') {
    throw new Error(`${name} must be either "true" or "false".`);
  }
  return raw === 'true';
}

function parseUrl(name, raw, {
  allowLocalhost = true,
  requireHttps = false,
  requirePublicHostname = false,
} = {}) {
  if (!raw || !String(raw).trim()) {
    throw new Error(`${name} must be a non-empty absolute HTTP(S) URL.`);
  }
  let url;
  try {
    url = new URL(String(raw).trim());
  } catch {
    throw new Error(`${name} must be a valid absolute HTTP(S) URL.`);
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error(`${name} must be an absolute HTTP(S) URL without embedded credentials.`);
  }
  if (requireHttps && url.protocol !== 'https:') {
    throw new Error(`${name} must use an HTTPS URL in production.`);
  }
  if (!allowLocalhost && isLocalHostname(url.hostname)) {
    throw new Error(`${name} must not use a local hostname in production.`);
  }
  if (requirePublicHostname && isPrivateOrDevelopmentHostname(url.hostname)) {
    throw new Error(`${name} must use a public hostname in production; localhost, private IPs, and development hostnames are not allowed.`);
  }
  return url;
}

function isLocalHostname(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return host === 'localhost' || host === '::1' ||
    host === '127.0.0.1' || host.startsWith('127.');
}

function isPrivateOrDevelopmentHostname(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (isLocalHostname(host)) return true;
  const developmentSuffixes = [
    '.localhost',
    '.local',
    '.localdomain',
    '.internal',
    '.test',
    '.invalid',
    '.example',
    '.lan',
    '.home',
    '.home.arpa',
    '.intranet',
  ];
  if (developmentSuffixes.some((suffix) => host.endsWith(suffix))) return true;

  const ipVersion = net.isIP(host);
  if (ipVersion === 4) {
    const [first, second, third] = host.split('.').map(Number);
    return first === 0 || first === 10 || first === 127 ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && (second === 168 || (second === 0 && third === 0) ||
        (second === 0 && third === 2))) ||
      (first === 198 && (second === 18 || second === 19 ||
        (second === 51 && third === 100))) ||
      (first === 203 && second === 0 && third === 113) ||
      first >= 224;
  }
  if (ipVersion === 6) {
    return host === '::' || host === '::1' || host.startsWith('::ffff:') ||
      /^f[cd]/.test(host) || /^fe[89ab]/.test(host);
  }
  return !host.includes('.');
}

function parseOrigin(name, raw, options) {
  const normalized = String(raw).trim().replace(/\/+$/, '');
  const url = parseUrl(name, normalized, options);
  if (url.pathname !== '/' || url.search || url.hash) {
    throw new Error(`${name} must be an origin with no path, query, or fragment.`);
  }
  return url.origin;
}

/* Cloudflare R2 S3 endpoints are account-scoped:
 *   https://<ACCOUNT_ID>.r2.cloudflarestorage.com
 * Some dashboards/hand-offs show the bucket appended:
 *   https://<ACCOUNT_ID>.r2.cloudflarestorage.com/<BUCKET>
 * The AWS SDK appends the bucket itself, so a single trailing bucket segment
 * is accepted for convenience and normalised away (it must not be duplicated).
 */
function parseStorageEndpoint(name, raw, options) {
  const url = parseUrl(name, raw, options);
  if (url.search || url.hash) {
    throw new Error(`${name} must not contain a query string or fragment.`);
  }
  // The *.r2.dev hostname is Cloudflare's public development URL, not an
  // S3-compatible endpoint. Pointing the SDK at it would make the bucket
  // effectively public (or simply fail) — reject it explicitly.
  if (/\.r2\.dev$/i.test(url.hostname)) {
    throw new Error(`${name} must be the S3 API endpoint (https://<ACCOUNT_ID>.r2.cloudflarestorage.com), not the public r2.dev URL.`);
  }
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments.length > 1) {
    throw new Error(`${name} must be the account S3 endpoint (an optional single bucket path is allowed).`);
  }
  return url.origin;
}

function parseCorsOrigins(raw, options) {
  const configured = String(raw || '').trim();
  if (!configured) return [];

  const origins = [];
  const errors = [];
  configured.split(',').forEach((entry, index) => {
    if (!entry.trim()) {
      errors.push(`CORS_ORIGINS entry ${index + 1} is empty; provide comma-separated HTTP(S) origins.`);
      return;
    }
    try {
      origins.push(parseOrigin(`CORS_ORIGINS entry ${index + 1}`, entry, options));
    } catch (error) {
      errors.push(error.message);
    }
  });
  if (errors.length) throw new Error(errors.join('\n'));
  return [...new Set(origins)];
}

function validateProductionEnvironment() {
  const missing = [];
  const invalidConfiguration = [];
  const requireNames = (names) => {
    for (const name of names) {
      if (!value(name, '')) missing.push(name);
    }
  };
  if (isProd) {
    requireNames(['MONGODB_URI', 'JWT_SECRET', 'JWT_REFRESH_SECRET']);

    const mongoUri = value('MONGODB_URI', '');
    if (mongoUri) {
      try {
        validateDatabaseUri(mongoUri, { production: true });
      } catch (error) {
        invalidConfiguration.push(error.message);
      }
    }

    const accessSecret = value('JWT_SECRET', '');
    const refreshSecret = value('JWT_REFRESH_SECRET', '');
    for (const [name, secret] of [
      ['JWT_SECRET', accessSecret],
      ['JWT_REFRESH_SECRET', refreshSecret],
    ]) {
      if (secret && (secret.length < 32 ||
        /change-me|change-this|placeholder|example|development|local-only/i.test(secret) ||
        new Set(secret).size < 10)) {
        invalidConfiguration.push(`${name} must be a strong, non-placeholder random secret of at least 32 characters.`);
      }
    }
    if (accessSecret && refreshSecret && accessSecret === refreshSecret) {
      invalidConfiguration.push('JWT_SECRET and JWT_REFRESH_SECRET must be different secrets.');
    }

    if (value('EMAIL_ENABLED', 'false').toLowerCase() === 'true') {
      requireNames(['SMTP_HOST', 'SMTP_USER']);
      if (!value('SMTP_PASSWORD', value('SMTP_PASS', ''))) missing.push('SMTP_PASSWORD');
      if (!value('SMTP_FROM', value('EMAIL_FROM', ''))) missing.push('SMTP_FROM');
    }

    const storage = value('DOCUMENT_STORAGE', '');
    if (storage === 'cloudflare-r2') {
      requireNames([
        'R2_ACCOUNT_ID',
        'R2_ACCESS_KEY_ID',
        'R2_SECRET_ACCESS_KEY',
        'R2_BUCKET_NAME',
      ]);
    } else if (storage === 'google-drive') {
      requireNames(['GOOGLE_DRIVE_FOLDER_ID']);
      if (value('GOOGLE_DRIVE_AUTH_MODE', 'service_account') === 'oauth') {
        requireNames([
          'GOOGLE_OAUTH_CLIENT_ID',
          'GOOGLE_OAUTH_CLIENT_SECRET',
          'GOOGLE_OAUTH_REFRESH_TOKEN',
        ]);
      } else if (!value('GOOGLE_SERVICE_ACCOUNT_JSON', '') &&
        !value('GOOGLE_SERVICE_ACCOUNT_FILE', '')) {
        missing.push('GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_SERVICE_ACCOUNT_FILE');
      }
    }

    const productionUrlOptions = {
      allowLocalhost: false,
      requireHttps: true,
      requirePublicHostname: true,
    };
    const validateUrl = (name, raw, validator) => {
      if (!raw) return;
      try {
        validator(name, raw, productionUrlOptions);
      } catch (error) {
        invalidConfiguration.push(error.message);
      }
    };
    validateUrl('RENDER_EXTERNAL_URL', value('RENDER_EXTERNAL_URL', ''), parseOrigin);
    validateUrl('COMPANY_WEBSITE', value('COMPANY_WEBSITE', ''), parseUrl);
    validateUrl('R2_PUBLIC_DEVELOPMENT_URL', value('R2_PUBLIC_DEVELOPMENT_URL', ''), parseUrl);
    const corsOrigins = value('CORS_ORIGINS', '');
    if (corsOrigins) {
      try {
        parseCorsOrigins(corsOrigins, productionUrlOptions);
      } catch (error) {
        invalidConfiguration.push(error.message);
      }
    }
  }

  const diagnostics = [];
  if (missing.length) {
    diagnostics.push(`Missing required environment variables: ${[...new Set(missing)].join(', ')}`);
  }
  if (invalidConfiguration.length) {
    diagnostics.push(`Invalid production configuration:\n- ${[...new Set(invalidConfiguration)].join('\n- ')}`);
  }
  if (diagnostics.length) throw new Error(diagnostics.join('\n'));
}

function validateDatabaseUri(uri, { production = false, test = false } = {}) {
  const isTestUri = test;
  if (!uri) throw new Error('MONGODB_URI must be a valid MongoDB connection string.');
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error(
      'MONGODB_URI must be a valid MongoDB connection string. Use mongodb+srv://USER:URL_ENCODED_PASSWORD@HOST.mongodb.net/DB_NAME without quotes or placeholder text.',
    );
  }

  if (!['mongodb:', 'mongodb+srv:'].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error('MONGODB_URI must use mongodb:// or mongodb+srv:// and include a hostname.');
  }
  let uriDatabase = '';
  try {
    uriDatabase = decodeURIComponent(parsed.pathname.slice(1));
  } catch {
    throw new Error('MONGODB_URI contains an invalid database name.');
  }
  if ((!uriDatabase && !isTestUri) ||
    (uriDatabase && !/^[A-Za-z0-9_-]{1,63}$/.test(uriDatabase))) {
    throw new Error('MONGODB_URI must include a valid database name.');
  }
  if (!isTestUri && uriDatabase.toLowerCase() === 'test') {
    throw new Error('The test database is not allowed for normal application startup.');
  }
  if (production) {
    if (parsed.protocol !== 'mongodb+srv:' || !parsed.hostname.toLowerCase().endsWith('.mongodb.net')) {
      throw new Error('Production MONGODB_URI must be a MongoDB Atlas mongodb+srv:// hostname.');
    }
    if (!parsed.username || !parsed.password) {
      throw new Error('Production MongoDB Atlas URI must include database credentials.');
    }
  }
  return uri;
}

validateProductionEnvironment();

const PORT = integer('PORT', 5000, { min: 1, max: 65535 });
const isContainer = fs.existsSync('/.dockerenv') || fs.existsSync('/run/.containerenv');
const HOST = isProd || isContainer ? '0.0.0.0' : '127.0.0.1';
const TRUST_PROXY = isProd ? 1 : 0;
const suppliedMongoUri = value('MONGODB_URI', '');
let MONGODB_URI = suppliedMongoUri;
if (!MONGODB_URI) {
  if (isProd) {
    throw new Error(
      'MONGODB_URI environment variable is required in production. Set it in the Render Environment tab, e.g. ' +
      'mongodb+srv://USERNAME:PASSWORD@YOUR_CLUSTER.mongodb.net/cyethack_hr?retryWrites=true&w=majority',
    );
  }
  if (isTest) {
    throw new Error('NODE_ENV=test requires an isolated MONGODB_URI environment variable.');
  }
  throw new Error(
    'MONGODB_URI environment variable is required. Set it in server/.env or your shell, e.g. ' +
    'mongodb+srv://USERNAME:PASSWORD@YOUR_CLUSTER.mongodb.net/cyethack_hr?retryWrites=true&w=majority',
  );
}
if (!isProd) {
  validateDatabaseUri(MONGODB_URI, { test: isTest });
}
if (NODE_ENV === 'development' && isContainer && MONGODB_URI) {
  // The Compose Mongo service is named "mongo"; local .env files use loopback.
  const parsedMongoUri = new URL(MONGODB_URI);
  if (['localhost', '127.0.0.1', '::1'].includes(parsedMongoUri.hostname)) {
    parsedMongoUri.hostname = 'mongo';
    MONGODB_URI = parsedMongoUri.toString();
  }
}
const MONGODB_DATABASE_NAME = MONGODB_URI
  ? decodeURIComponent(new URL(MONGODB_URI).pathname.slice(1)) || (isTest ? 'test' : '')
  : '';

const JWT_SECRET = value('JWT_SECRET', '') || (isProd
  ? ''
  : 'local-development-access-secret-not-for-production-2026');
const JWT_REFRESH_SECRET = value('JWT_REFRESH_SECRET', '') || (isProd
  ? ''
  : 'local-development-refresh-secret-not-for-production-2026');
if (!isTest) {
  for (const [name, secret] of Object.entries({ JWT_SECRET, JWT_REFRESH_SECRET })) {
    if (secret.length < 32) {
      throw new Error(`${name} must be at least 32 characters outside test environments.`);
    }
    if (isProd && (/change-me|change-this|placeholder|example|development|local-only/i.test(secret) ||
      new Set(secret).size < 10)) {
      throw new Error(`${name} must be a strong, non-placeholder random secret in production.`);
    }
  }
}
if (isProd && JWT_SECRET === JWT_REFRESH_SECRET) {
  throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be different secrets.');
}

const urlOptions = {
  allowLocalhost: !isProd,
  requireHttps: isProd,
  requirePublicHostname: isProd,
};
const renderExternalUrl = value('RENDER_EXTERNAL_URL', '');
const derivedPublicUrl = renderExternalUrl
  ? parseOrigin('RENDER_EXTERNAL_URL', renderExternalUrl, urlOptions)
  : (isProd ? '' : `http://localhost:${PORT}`);
const FRONTEND_URL = derivedPublicUrl;
const PORTAL_URL = derivedPublicUrl;
const corsSetting = value('CORS_ORIGINS', '');
const CORS_ORIGINS = parseCorsOrigins(
  corsSetting || (isProd ? '' : `${FRONTEND_URL},http://localhost:${integer('VITE_DEV_PORT', 5173, { min: 1, max: 65535 })}`),
  urlOptions,
);
const COMPANY_WEBSITE_SETTING = value('COMPANY_WEBSITE', '');
const COMPANY_WEBSITE = COMPANY_WEBSITE_SETTING
  ? parseUrl('COMPANY_WEBSITE', COMPANY_WEBSITE_SETTING, urlOptions).toString()
  : '';

const API_PREFIX = value('API_PREFIX', '/api');
if (!/^\/[A-Za-z0-9/_-]*$/.test(API_PREFIX) || API_PREFIX.endsWith('/')) {
  throw new Error('API_PREFIX must start with "/" and must not end with "/".');
}

const COOKIE_NAME = value('REFRESH_COOKIE_NAME', 'cyethack_refresh');
if (!/^[A-Za-z0-9_-]+$/.test(COOKIE_NAME)) {
  throw new Error('REFRESH_COOKIE_NAME may contain only letters, digits, underscores, and hyphens.');
}

const FRONTEND_DIST = path.resolve(__dirname, '../public');

const ACCESS_TOKEN_EXPIRES_IN = value('ACCESS_TOKEN_EXPIRES_IN', '15m');
const REFRESH_TOKEN_EXPIRES_IN = value('REFRESH_TOKEN_EXPIRES_IN', '7d');
const SETUP_TOKEN_EXPIRES_IN = value('SETUP_TOKEN_EXPIRES_IN', '24h');
const ACTIVATION_TOKEN_EXPIRES_IN = value('ACTIVATION_TOKEN_EXPIRES_IN', '7d');
for (const [name, ttl] of Object.entries({
  ACCESS_TOKEN_EXPIRES_IN,
  REFRESH_TOKEN_EXPIRES_IN,
  SETUP_TOKEN_EXPIRES_IN,
  ACTIVATION_TOKEN_EXPIRES_IN,
})) {
  if (!/^[1-9]\d*[smhd]$/.test(ttl)) throw new Error(`${name} must be a positive duration such as 15m or 7d.`);
}

const SMTP_PORT = integer('SMTP_PORT', 587, { min: 1, max: 65535 });
const EMAIL_ENABLED = boolean('EMAIL_ENABLED', false);
const SMTP_HOST = value('SMTP_HOST', '');
const SMTP_USER = value('SMTP_USER', '');
const SMTP_PASSWORD = value('SMTP_PASSWORD', value('SMTP_PASS', ''));
const SMTP_FROM = value('SMTP_FROM', value('EMAIL_FROM', ''));
if (EMAIL_ENABLED && (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM)) {
  throw new Error('EMAIL_ENABLED=true requires SMTP_HOST, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM.');
}

const setupToken = value('SETUP_TOKEN', '');
if (isProd && setupToken && (setupToken.length < 32 || /change-me|change-this|placeholder/i.test(setupToken))) {
  throw new Error('SETUP_TOKEN must be at least 32 random characters in production, or left blank to disable bootstrap.');
}
if (setupToken && setupToken === JWT_SECRET) {
  throw new Error('SETUP_TOKEN and JWT_SECRET must be different secrets.');
}

const DOCUMENT_STORAGE = value('DOCUMENT_STORAGE', 'auto');
if (!['auto', 'local', 'google-drive', 'cloudflare-r2'].includes(DOCUMENT_STORAGE)) {
  throw new Error('DOCUMENT_STORAGE must be auto, local, google-drive, or cloudflare-r2.');
}
if (isProd && DOCUMENT_STORAGE === 'cloudflare-r2' &&
  !['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME']
    .every((name) => value(name, ''))) {
  throw new Error('Production Cloudflare R2 storage requires R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME.');
}
const GOOGLE_DRIVE_AUTH_MODE = value('GOOGLE_DRIVE_AUTH_MODE', 'service_account');
if (!['service_account', 'oauth'].includes(GOOGLE_DRIVE_AUTH_MODE)) {
  throw new Error('GOOGLE_DRIVE_AUTH_MODE must be service_account or oauth.');
}
if (isProd && DOCUMENT_STORAGE === 'google-drive') {
  const driveConfigured = GOOGLE_DRIVE_AUTH_MODE === 'oauth'
    ? ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET', 'GOOGLE_OAUTH_REFRESH_TOKEN']
      .every((name) => value(name, ''))
    : Boolean(value('GOOGLE_SERVICE_ACCOUNT_JSON', '') || value('GOOGLE_SERVICE_ACCOUNT_FILE', ''));
  if (!value('GOOGLE_DRIVE_FOLDER_ID', '') || !driveConfigured) {
    throw new Error('Production Google Drive storage requires a folder and valid configured credentials.');
  }
}

const DEFAULT_LEAVE_ENTITLEMENTS = { 'Casual Leave': 12, 'Sick Leave': 12, 'Earned Leave': 15 };
let LEAVE_ENTITLEMENTS = DEFAULT_LEAVE_ENTITLEMENTS;
const leaveEntitlementJson = value('LEAVE_ENTITLEMENT_JSON', '');
if (leaveEntitlementJson) {
  try {
    const parsed = JSON.parse(leaveEntitlementJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
      Object.values(parsed).some((amount) => !Number.isSafeInteger(amount) || amount < 0)) {
      throw new Error();
    }
    LEAVE_ENTITLEMENTS = { ...DEFAULT_LEAVE_ENTITLEMENTS, ...parsed };
  } catch {
    throw new Error('LEAVE_ENTITLEMENT_JSON must be a JSON object with non-negative integer values.');
  }
}
const DEMO_ACCOUNT_PASSWORD = value('DEMO_ACCOUNT_PASSWORD', isTest ? 'test-only-demo-password' : '');
const SEED_ACCOUNT_PASSWORD = value('SEED_ACCOUNT_PASSWORD', isTest ? 'test-only-seed-password' : '');
const FORCE_SEED = boolean('FORCE_SEED', false);
const DEMO_MODE = boolean('DEMO_MODE', false);
if (isProd && (DEMO_MODE || FORCE_SEED)) {
  throw new Error('Demo seeding and forced seeding are not permitted in production.');
}
const R2_ACCOUNT_ID = value('R2_ACCOUNT_ID', '');
if (R2_ACCOUNT_ID && !/^[a-f0-9]{32}$/i.test(R2_ACCOUNT_ID)) {
  throw new Error('R2_ACCOUNT_ID must be a 32-character hexadecimal Cloudflare account ID.');
}
const R2_BUCKET_NAME = value('R2_BUCKET_NAME', '');
if (R2_BUCKET_NAME && !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(R2_BUCKET_NAME)) {
  throw new Error('R2_BUCKET_NAME must be a valid lowercase Cloudflare R2 bucket name.');
}
const R2_ENDPOINT = R2_ACCOUNT_ID
  ? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
  : '';
const R2_PUBLIC_DEVELOPMENT_URL_SETTING = value('R2_PUBLIC_DEVELOPMENT_URL', '');
let R2_PUBLIC_DEVELOPMENT_URL = '';
if (R2_PUBLIC_DEVELOPMENT_URL_SETTING) {
  try {
    const parsed = parseUrl('R2_PUBLIC_DEVELOPMENT_URL', R2_PUBLIC_DEVELOPMENT_URL_SETTING, {
      allowLocalhost: false,
      requireHttps: true,
      requirePublicHostname: true,
    });
    R2_PUBLIC_DEVELOPMENT_URL = parsed.origin;
  } catch (error) {
    if (isProd) throw error;
  }
}

module.exports = {
  NODE_ENV,
  isProd,
  PORT,
  HOST,
  TRUST_PROXY,
  MONGODB_DATABASE_NAME,
  MONGODB_URI,
  JWT_SECRET,
  JWT_REFRESH_SECRET,
  ACCESS_TOKEN_EXPIRES_IN,
  REFRESH_TOKEN_EXPIRES_IN,
  SETUP_TOKEN_EXPIRES_IN,
  ACTIVATION_TOKEN_EXPIRES_IN,
  FRONTEND_URL,
  PORTAL_URL,
  CORS_ORIGINS,
  VITE_DEV_PORT: integer('VITE_DEV_PORT', 5173, { min: 1, max: 65535 }),
  API_PREFIX,
  FRONTEND_DIST,
  COOKIE_NAME,
  SETUP_TOKEN: setupToken,
  MAX_FAILED_LOGINS: integer('MAX_FAILED_LOGINS', 5, { min: 1 }),
  ACCOUNT_LOCK_MINUTES: integer('ACCOUNT_LOCK_MINUTES', 15, { min: 1 }),
  PASSWORD_MIN_LENGTH: integer('PASSWORD_MIN_LENGTH', 8, { min: 8, max: 128 }),
  PASSWORD_CHANGE_MIN_LENGTH: integer('PASSWORD_CHANGE_MIN_LENGTH', 12, { min: 8, max: 128 }),
  PASSWORD_RESET_RATE_LIMIT: integer('PASSWORD_RESET_RATE_LIMIT', 5, { min: 1 }),
  PASSWORD_RESET_RATE_WINDOW_MINUTES: integer('PASSWORD_RESET_RATE_WINDOW_MINUTES', 60, { min: 1 }),
  TEMP_PASSWORD_EXPIRY_MINUTES: integer('TEMP_PASSWORD_EXPIRY_MINUTES', 1440, { min: 1 }),
  BCRYPT_ROUNDS: integer('BCRYPT_ROUNDS', 12, { min: 10, max: 15 }),
  LOGIN_RATE_LIMIT: integer('LOGIN_RATE_LIMIT', 20, { min: 1 }),
  LOGIN_RATE_WINDOW_MINUTES: integer('LOGIN_RATE_WINDOW_MINUTES', 15, { min: 1 }),
  API_RATE_LIMIT: integer('API_RATE_LIMIT', 1000, { min: 1 }),
  API_RATE_WINDOW_MINUTES: integer('API_RATE_WINDOW_MINUTES', 15, { min: 1 }),
  BOOTSTRAP_RATE_LIMIT: integer('BOOTSTRAP_RATE_LIMIT', 10, { min: 1 }),
  BOOTSTRAP_RATE_WINDOW_MINUTES: integer('BOOTSTRAP_RATE_WINDOW_MINUTES', 60, { min: 1 }),

  EMAIL_ENABLED,
  SMTP_HOST,
  SMTP_PORT,
  SMTP_SECURE: boolean('SMTP_SECURE', false),
  SMTP_USER,
  SMTP_PASSWORD,
  SMTP_FROM,

  COMPANY_NAME: value('COMPANY_NAME', 'CYETHACK Solution'),
  COMPANY_ADDRESS: value('COMPANY_ADDRESS', ''),
  COMPANY_EMAIL: value('COMPANY_EMAIL', ''),
  COMPANY_PHONE: value('COMPANY_PHONE', ''),
  COMPANY_WEBSITE,
  PAYROLL_CURRENCY: value('PAYROLL_CURRENCY', 'INR').toUpperCase(),

  DOCUMENT_STORAGE,
  R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID: value('R2_ACCESS_KEY_ID', ''),
  R2_SECRET_ACCESS_KEY: value('R2_SECRET_ACCESS_KEY', ''),
  R2_BUCKET_NAME,
  R2_ENDPOINT,
  R2_PUBLIC_DEVELOPMENT_URL,
  R2_REGION: value('R2_REGION', 'auto'),
  R2_SIGNED_URL_EXPIRY: integer('R2_SIGNED_URL_EXPIRY', 300, { min: 1, max: 604800 }),
  GOOGLE_DRIVE_AUTH_MODE,
  GOOGLE_DRIVE_FOLDER_ID: value('GOOGLE_DRIVE_FOLDER_ID', ''),
  GOOGLE_DRIVE_TEST_FOLDER_ID: value('GOOGLE_DRIVE_TEST_FOLDER_ID', ''),
  GOOGLE_SERVICE_ACCOUNT_FILE: value('GOOGLE_SERVICE_ACCOUNT_FILE', ''),
  GOOGLE_SERVICE_ACCOUNT_JSON: value('GOOGLE_SERVICE_ACCOUNT_JSON', ''),
  GOOGLE_OAUTH_CLIENT_ID: value('GOOGLE_OAUTH_CLIENT_ID', ''),
  GOOGLE_OAUTH_CLIENT_SECRET: value('GOOGLE_OAUTH_CLIENT_SECRET', ''),
  GOOGLE_OAUTH_REFRESH_TOKEN: value('GOOGLE_OAUTH_REFRESH_TOKEN', ''),

  UPLOAD_MAX_MB: integer('UPLOAD_MAX_MB', 10, { min: 1 }),
  UPLOAD_ALLOWED_MIME: value('UPLOAD_ALLOWED_MIME', ''),
  UPLOAD_RESUMABLE_THRESHOLD_MB: integer('UPLOAD_RESUMABLE_THRESHOLD_MB', 5, { min: 1 }),
  UPLOAD_RATE_MAX: integer('UPLOAD_RATE_MAX', 30, { min: 1 }),
  UPLOAD_RATE_WINDOW_MIN: integer('UPLOAD_RATE_WINDOW_MIN', 15, { min: 1 }),
  PAYSLIP_ARCHIVE_TO_DRIVE: boolean('PAYSLIP_ARCHIVE_TO_DRIVE', false),
  DAILY_REPORT_DEADLINE_HOUR: integer('DAILY_REPORT_DEADLINE_HOUR', 17, { min: 0, max: 23 }),
  DAILY_REPORT_DEADLINE_MINUTE: integer('DAILY_REPORT_DEADLINE_MINUTE', 0, { min: 0, max: 59 }),
  DAILY_REPORT_REMINDER_FREQUENCY_HOURS: integer('DAILY_REPORT_REMINDER_FREQUENCY_HOURS', 24, { min: 1 }),
  DAILY_REPORT_ESCALATE_TO_MANAGER: boolean('DAILY_REPORT_ESCALATE_TO_MANAGER', true),
  DAILY_REPORT_ESCALATE_TO_HR: boolean('DAILY_REPORT_ESCALATE_TO_HR', false),
  ATTENDANCE_LATE_AFTER: value('ATTENDANCE_LATE_AFTER', '10:00'),
  ATTENDANCE_OVERTIME_AFTER_HOURS: integer('ATTENDANCE_OVERTIME_AFTER_HOURS', 9, { min: 1 }),
  LEAVE_ENTITLEMENTS,
  FORCE_SEED,
  DEMO_MODE,
  DEMO_ACCOUNT_PASSWORD,
  DEMO_ACCOUNT_EMAIL: value('DEMO_ACCOUNT_EMAIL', 'demo.hr.one@cyethack.demo'),
  SEED_ACCOUNT_PASSWORD,
  INITIAL_PASSWORDS: Object.fromEntries([
    'INITIAL_PASSWORD_CY0125JS201',
    'INITIAL_PASSWORD_CY0824SD301',
    'INITIAL_PASSWORD_CY0525RS109',
    'INITIAL_PASSWORD_CY0226AR110',
    'INITIAL_PASSWORD_CY0626AD111',
    'INITIAL_PASSWORD_CY0726SS112',
  ].map((name) => [name, value(name, '')])),
};
