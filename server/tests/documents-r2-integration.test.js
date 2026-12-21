/* End-to-end document/storage integration tests against the REAL Express app,
 * REAL MongoDB (mongodb-memory-server), and the real R2 orchestration with a
 * fake AWS SDK transport. No live Cloudflare credentials are used here; the
 * protected R2 diagnostic and every upload/view/download/delete flow are
 * exercised through the HTTP API.
 *
 * Run with: node tests/documents-r2-integration.test.js
 */
'use strict';

process.env.NODE_ENV = 'test';
require('./test-env');
process.env.JWT_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.ACCESS_TOKEN_EXPIRES_IN = '15m';
process.env.MAX_FAILED_LOGINS = '50';
process.env.DOCUMENT_STORAGE = 'cloudflare-r2';
process.env.UPLOAD_MAX_MB = '1';
process.env.UPLOAD_RATE_MAX = '1000';
process.env.R2_ACCOUNT_ID = '0123456789abcdef0123456789abcdef';
process.env.R2_ACCESS_KEY_ID = 'test-access-key-DO-NOT-LEAK';
process.env.R2_SECRET_ACCESS_KEY = 'test-secret-key-DO-NOT-LEAK';
process.env.R2_BUCKET_NAME = 'test-bucket-do-not-leak';
process.env.R2_SIGNED_URL_EXPIRY = '300';

const crypto = require('crypto');
const util = require('util');
const zlib = require('zlib');
const { Readable } = require('stream');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { PDFDocument } = require('pdf-lib');

const BUCKET = process.env.R2_BUCKET_NAME;
const ACCOUNT = process.env.R2_ACCOUNT_ID;
const ACCESS = process.env.R2_ACCESS_KEY_ID;
const SECRET = process.env.R2_SECRET_ACCESS_KEY;

let pass = 0;
let fail = 0;
const failures = [];
function ok(name, cond, detail) {
  if (cond) pass += 1;
  else {
    fail += 1;
    failures.push(name);
  }
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (!cond && detail ? ' :: ' + detail : ''));
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function providerError(name, message) {
  const error = new Error(message || 'simulated provider failure');
  error.name = name || 'InternalError';
  error.$metadata = { httpStatusCode: name === 'AccessDenied' ? 403 : 500 };
  return error;
}

function notFoundError() {
  const error = new Error('The specified key does not exist.');
  error.name = 'NoSuchKey';
  error.$metadata = { httpStatusCode: 404 };
  return error;
}

function createFakeS3() {
  const store = new Map();
  const commands = [];
  const behavior = {
    failHeadBucket: null,
    failPut: null,
    failHead: null,
    failGet: null,
    failDelete: null,
    corruptPutChecksum: false,
    corruptGet: false,
  };
  return {
    store,
    commands,
    behavior,
    async send(command) {
      const name = command.constructor.name;
      const input = command.input || {};
      commands.push({ name, input });
      if (name === 'HeadBucketCommand') {
        if (behavior.failHeadBucket) throw behavior.failHeadBucket;
        return {};
      }
      if (name === 'PutObjectCommand') {
        if (behavior.failPut) throw behavior.failPut;
        const metadata = { ...(input.Metadata || {}) };
        if (behavior.corruptPutChecksum) metadata.sha256 = '0'.repeat(64);
        store.set(input.Key, {
          body: Buffer.from(input.Body),
          contentType: input.ContentType,
          metadata,
        });
        return {};
      }
      if (name === 'HeadObjectCommand') {
        if (behavior.failHead) throw behavior.failHead;
        const object = store.get(input.Key);
        if (!object) throw notFoundError();
        return {
          ContentLength: object.body.length,
          ContentType: object.contentType,
          Metadata: object.metadata,
        };
      }
      if (name === 'GetObjectCommand') {
        if (behavior.failGet) throw behavior.failGet;
        const object = store.get(input.Key);
        if (!object) throw notFoundError();
        const body = behavior.corruptGet
          ? Buffer.from(object.body.map((byte) => byte ^ 0xff))
          : object.body;
        return {
          Body: Readable.from([body]),
          ContentLength: body.length,
          ContentType: object.contentType,
        };
      }
      if (name === 'DeleteObjectCommand') {
        if (behavior.failDelete) throw behavior.failDelete;
        store.delete(input.Key);
        return {};
      }
      throw new Error('Unexpected fake S3 command: ' + name);
    },
  };
}

function pdf(tag) {
  return Buffer.from('%PDF-1.4\n% ' + tag + '\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n');
}
function png(tag) {
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('png-' + tag)]);
}
function jpg(tag) {
  return Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.from('jpg-' + tag), Buffer.from([0xff, 0xd9])]);
}
function docx(tag) {
  return Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('docx-' + tag)]);
}

/** Extract drawn text from a pdf-lib generated document for privacy checks. */
function pdfText(buffer) {
  const raw = buffer.toString('latin1');
  const streams = [];
  let idx = 0;
  while (true) {
    const s = raw.indexOf('stream', idx);
    if (s === -1) break;
    let start = s + 'stream'.length;
    if (raw[start] === '\r') start += 1;
    if (raw[start] === '\n') start += 1;
    const end = raw.indexOf('endstream', start);
    if (end === -1) break;
    try {
      const decoded = zlib.inflateSync(buffer.slice(start, end)).toString('latin1');
      if (decoded.includes('Tj')) streams.push(decoded);
    } catch {
      /* binary stream */
    }
    idx = end + 'endstream'.length;
  }
  let text = '';
  const re = /<([0-9A-Fa-f]+)>\s*Tj/g;
  let m;
  while ((m = re.exec(streams.join('\n')))) {
    text += Buffer.from(m[1], 'hex').toString('latin1') + '\n';
  }
  return text;
}

async function captureErrors(fn) {
  const original = console.error;
  const logs = [];
  console.error = (...args) => logs.push(args.map((arg) => (typeof arg === 'string' ? arg : util.inspect(arg))).join(' '));
  try {
    const result = await fn();
    return { result, logs };
  } finally {
    console.error = original;
  }
}

function logsAreRedacted(logs) {
  const text = logs.join('\n');
  return (
    !text.includes(BUCKET) &&
    !text.includes(ACCOUNT) &&
    !text.includes(ACCESS) &&
    !text.includes(SECRET) &&
    !/\bhrm\/[A-Za-z0-9._/-]+/.test(text) &&
    !/\bchecks\/[A-Za-z0-9._/-]+/.test(text)
  );
}

(async () => {
  const mem = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mem.getUri();

  const { connectDB, disconnectDB } = require('../config/database');
  await connectDB(process.env.MONGODB_URI);
  const { seedDatabase } = require('../seeds/seed');
  await seedDatabase();

  const cfg = require('../config/env');
  const User = require('../models/User');
  const Employee = require('../models/Employee');
  const Payroll = require('../models/Payroll');
  const Document = require('../models/Document');
  const Certification = require('../models/Certification');
  const Training = require('../models/Training');
  const TrainingAssignment = require('../models/TrainingAssignment');
  const { S3Client } = require('@aws-sdk/client-s3');
  const r2 = require('../services/r2Storage');
  const storage = require('../services/storage');

  const fake = createFakeS3();
  // A real S3Client supplies middleware/config for @aws-sdk/s3-request-presigner,
  // while every network command is routed to the in-memory transport above.
  const signedClient = new S3Client({
    endpoint: cfg.R2_ENDPOINT,
    region: cfg.R2_REGION || 'auto',
    credentials: { accessKeyId: ACCESS, secretAccessKey: SECRET },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    maxAttempts: 1,
    forcePathStyle: true,
  });
  signedClient.send = (command, options) => fake.send(command, options);
  r2.__test.setClient(signedClient);

  await Document.init();
  const indexes = await Document.collection.indexes();
  ok(
    '0. unique partial duplicate/archive indexes are created',
    indexes.some((i) => i.name === 'uniq_active_owner_category_checksum' && i.unique) &&
      indexes.some((i) => i.name === 'uniq_active_payroll_archive' && i.unique),
  );

  const PORT = 5197;
  const BASE = 'http://localhost:' + PORT;
  const app = require('../app');
  const server = app.listen(PORT);
  await new Promise((resolve) => server.once('listening', resolve));

  async function login(email, password) {
    const res = await fetch(BASE + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const body = await res.json().catch(() => ({}));
    return { status: res.status, access: body.accessToken, user: body.user };
  }

  async function apiJson(method, path, { access, body } = {}) {
    const headers = {};
    if (access) headers.Authorization = 'Bearer ' + access;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = text;
    }
    return { status: res.status, body: data, text, headers: res.headers };
  }

  async function apiRaw(method, path, { access, redirect = 'follow' } = {}) {
    const headers = {};
    if (access) headers.Authorization = 'Bearer ' + access;
    const res = await fetch(BASE + path, { method, headers, redirect });
    const buffer = Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, buffer };
  }

  async function apiUpload(path, { access, fields = {}, file, method = 'POST' } = {}) {
    const fd = new FormData();
    for (const [key, value] of Object.entries(fields)) fd.append(key, String(value));
    if (file) fd.append('file', new Blob([file.buffer], { type: file.mime }), file.name);
    const res = await fetch(BASE + path, {
      method,
      headers: access ? { Authorization: 'Bearer ' + access } : {},
      body: fd,
    });
    const text = await res.text();
    let body;
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      body = text;
    }
    return { status: res.status, body, text, headers: res.headers };
  }

  function objectCount() {
    return fake.store.size;
  }
  function prefixCount(prefix) {
    return Array.from(fake.store.keys()).filter((key) => key.startsWith(prefix)).length;
  }
  function storedCopiesOf(buffer) {
    return Array.from(fake.store.values()).filter((entry) => entry.body.equals(buffer)).length;
  }
  function rawDoc(docOrId) {
    return Document.findById(docOrId && docOrId._id ? docOrId._id : docOrId);
  }
  function noInternals(responseBody) {
    const text = JSON.stringify(responseBody);
    return (
      !text.includes('storageKey') &&
      !text.includes('checksum') &&
      !text.includes('bucketName') &&
      !text.includes('driveFileId') &&
      !text.includes('r2Key')
    );
  }
  async function withPatched(target, key, replacement, fn) {
    const original = target[key];
    target[key] = replacement;
    try {
      return await fn();
    } finally {
      target[key] = original;
    }
  }

  try {
    const empA = await login('rohith.sai@cyethack.com', 'GangCY0525RS109');
    const empB = await login('athul.raja@cyethack.com', 'AthuCY0226AR110');
    const hr = await login('jaya.sahu@cyethack.com', 'JayaCY0125JS201');
    const manager = await login('surya.dwivedi@cyethack.com', 'SuryCY0824SD301');
    const admin = await login('admin@cyethack.com', 'Admin@123');
    ok(
      '1. employee A/B, HR, manager and admin log in',
      [empA, empB, hr, manager, admin].every((s) => s.status === 200 && !!s.access),
    );

    async function resolveEmployee(loginResult, email) {
      const user = await User.findOne({ email });
      const employee = await Employee.findOne({ $or: [{ user: user._id }, { employeeId: user.employeeId }] });
      return { user, emp: employee };
    }
    const A = await resolveEmployee(empA, 'rohith.sai@cyethack.com');
    const B = await resolveEmployee(empB, 'athul.raja@cyethack.com');
    ok('1b. seeded employees resolve for A and B', !!(A.emp && B.emp));

    /* ---------------- auth + validation ---------------- */
    const unauthUpload = await apiUpload('/api/documents', {
      fields: { title: 'x', category: 'Other' },
      file: { buffer: pdf('unauth'), mime: 'application/pdf', name: 'x.pdf' },
    });
    const unauthList = await apiJson('GET', '/api/documents');
    const unauthDiag = await apiJson('POST', '/api/documents/storage/r2-diagnostic');
    const unauthProfilePdf = await apiRaw('GET', '/api/employees/' + A.emp._id + '/document/pdf');
    ok(
      '2. unauthenticated upload/list/diagnostic/profile PDF return 401',
      unauthUpload.status === 401 && unauthList.status === 401 && unauthDiag.status === 401 && unauthProfilePdf.status === 401,
    );
    const empDiag = await apiJson('POST', '/api/documents/storage/r2-diagnostic', { access: empA.access });
    const hrDiag = await apiJson('POST', '/api/documents/storage/r2-diagnostic', { access: hr.access });
    const mgrDiag = await apiJson('POST', '/api/documents/storage/r2-diagnostic', { access: manager.access });
    ok('2b. non-admin diagnostic requests are 403', empDiag.status === 403 && hrDiag.status === 403 && mgrDiag.status === 403);

    const beforeInvalid = objectCount();
    const noFile = await apiUpload('/api/documents', { access: empA.access, fields: { title: 'none', category: 'Other' } });
    const fakePdf = await apiUpload('/api/documents', {
      access: empA.access,
      fields: { title: 'fake pdf', category: 'Other' },
      file: { buffer: Buffer.from('not-a-pdf'), mime: 'application/pdf', name: 'fake.pdf' },
    });
    const badExt = await apiUpload('/api/documents', {
      access: empA.access,
      fields: { title: 'bad ext', category: 'Other' },
      file: { buffer: pdf('ext'), mime: 'application/pdf', name: 'payload.pdf.exe' },
    });
    const badMime = await apiUpload('/api/documents', {
      access: empA.access,
      fields: { title: 'bad mime', category: 'Other' },
      file: { buffer: Buffer.from('zip'), mime: 'application/zip', name: 'archive.zip' },
    });
    const oversized = await apiUpload('/api/documents', {
      access: empA.access,
      fields: { title: 'too big', category: 'Other' },
      file: {
        buffer: Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(1024 * 1024 + 256, 65)]),
        mime: 'application/pdf',
        name: 'oversized.pdf',
      },
    });
    ok(
      '3. invalid/no-file/extension/MIME/oversized uploads are rejected cleanly',
      noFile.status === 400 && fakePdf.status === 400 && badExt.status === 400 && badMime.status === 400 && oversized.status === 413,
      [noFile.status, fakePdf.status, badExt.status, badMime.status, oversized.status].join(','),
    );
    ok('3b. rejected uploads wrote no R2 objects', objectCount() === beforeInvalid);

    /* ---------------- role uploads: PDF / PNG / JPG / DOCX ---------------- */
    const pdfA = pdf('emp-a-' + crypto.randomUUID());
    const upA = await apiUpload('/api/documents', {
      access: empA.access,
      fields: { title: 'Employee A PDF', category: 'Other', owner: String(B.emp._id), visibility: 'all' },
      file: { buffer: pdfA, mime: 'application/pdf', name: 'a-document.pdf' },
    });
    const docA = upA.body.document;
    const rawA = docA ? await rawDoc(docA._id) : null;
    ok(
      '4. employee uploads PDF as own private personal document (owner/visibility body ignored)',
      upA.status === 201 &&
        docA.owner === String(A.emp._id) &&
        docA.visibility === 'private' &&
        docA.scope === 'personal' &&
        docA.storageProvider === 'cloudflare-r2' &&
        docA.fileExtension === 'pdf' &&
        noInternals(upA.body),
      upA.text,
    );
    ok(
      '4b. R2 upload stores real size/checksum metadata and verified object bytes',
      !!rawA &&
        rawA.size === pdfA.length &&
        rawA.size === docA.size &&
        rawA.checksum === sha256(pdfA) &&
        rawA.bucketName === undefined &&
        fake.store.has(rawA.storageKey) &&
        fake.store.get(rawA.storageKey).body.equals(pdfA) &&
        fake.store.get(rawA.storageKey).metadata.sha256 === sha256(pdfA),
    );

    const pngHr = png('hr-company-' + crypto.randomUUID());
    const upHr = await apiUpload('/api/documents', {
      access: hr.access,
      fields: { title: 'Company PNG', category: 'Company Document' },
      file: { buffer: pngHr, mime: 'image/png', name: 'company.png' },
    });
    const docHr = upHr.body.document;
    ok(
      '5. HR uploads company-wide PNG resource',
      upHr.status === 201 &&
        docHr.scope === 'company' &&
        docHr.visibility === 'all' &&
        docHr.owner == null &&
        docHr.storageProvider === 'cloudflare-r2' &&
        docHr.fileExtension === 'png' &&
        noInternals(upHr.body),
      upHr.text,
    );

    const jpgMgr = jpg('manager-b-' + crypto.randomUUID());
    const upMgr = await apiUpload('/api/documents', {
      access: manager.access,
      fields: { title: 'Manager filed JPG', category: 'Other', owner: String(B.emp._id) },
      file: { buffer: jpgMgr, mime: 'image/jpeg', name: 'b-photo.jpg' },
    });
    const docMgr = upMgr.body.document;
    ok(
      '6. manager uploads JPEG for an employee (personal private)',
      upMgr.status === 201 &&
        docMgr.visibility === 'private' &&
        docMgr.scope === 'personal' &&
        docMgr.owner === String(B.emp._id) &&
        docMgr.fileExtension === 'jpg' &&
        noInternals(upMgr.body),
      upMgr.text,
    );

    const docxAdmin = docx('admin-company-' + crypto.randomUUID());
    const upAdmin = await apiUpload('/api/documents', {
      access: admin.access,
      fields: { title: 'Company DOCX manual', category: 'HR Manual' },
      file: { buffer: docxAdmin, mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', name: 'manual.docx' },
    });
    const docAdmin = upAdmin.body.document;
    ok(
      '7. admin uploads company-wide DOCX',
      upAdmin.status === 201 &&
        docAdmin.scope === 'company' &&
        docAdmin.visibility === 'all' &&
        docAdmin.fileExtension === 'docx' &&
        noInternals(upAdmin.body),
      upAdmin.text,
    );

    /* ---------------- authenticated streaming + byte integrity ---------------- */
    const dlPdf = await apiRaw('GET', '/api/documents/' + docA._id + '/download', { access: empA.access });
    ok(
      '8. owner downloads PDF inline with byte-exact bytes, SHA-256, real length and safety headers',
      dlPdf.status === 200 &&
        dlPdf.buffer.equals(pdfA) &&
        sha256(dlPdf.buffer) === sha256(pdfA) &&
        dlPdf.headers.get('content-type') === 'application/pdf' &&
        (dlPdf.headers.get('content-disposition') || '').startsWith('inline;') &&
        Number(dlPdf.headers.get('content-length')) === pdfA.length &&
        (dlPdf.headers.get('cache-control') || '').includes('no-store') &&
        (dlPdf.headers.get('x-content-type-options') || '').toLowerCase() === 'nosniff',
    );
    const dlPdfAttach = await apiRaw('GET', '/api/documents/' + docA._id + '/download?download=1', { access: empA.access });
    ok(
      '8b. ?download=1 returns attachment with exact bytes',
      dlPdfAttach.status === 200 &&
        (dlPdfAttach.headers.get('content-disposition') || '').startsWith('attachment;') &&
        dlPdfAttach.buffer.equals(pdfA),
    );
    const dlPng = await apiRaw('GET', '/api/documents/' + docHr._id + '/download', { access: empB.access });
    const dlJpg = await apiRaw('GET', '/api/documents/' + docMgr._id + '/download', { access: empB.access });
    const dlDocx = await apiRaw('GET', '/api/documents/' + docAdmin._id + '/download', { access: empA.access });
    ok(
      '9. company resources and personal files stream byte-exact for permitted roles (PNG/JPG/DOCX)',
      dlPng.status === 200 && dlPng.buffer.equals(pngHr) &&
        dlJpg.status === 200 && dlJpg.buffer.equals(jpgMgr) &&
        dlDocx.status === 200 && dlDocx.buffer.equals(docxAdmin),
      [dlPng.status, dlJpg.status, dlDocx.status].join(','),
    );
    const dlPngType = (dlPng.headers.get('content-type') || '').includes('image/png');
    const dlJpgType = (dlJpg.headers.get('content-type') || '').includes('image/jpeg');
    const dlDocxType = (dlDocx.headers.get('content-type') || '').includes('wordprocessingml.document');
    ok('9b. downloaded content types match stored MIME types', dlPngType && dlJpgType && dlDocxType);

    /* ---------------- ownership / IDOR ---------------- */
    const dlIdor = await apiRaw('GET', '/api/documents/' + docA._id + '/download', { access: empB.access });
    const viewIdor = await apiJson('GET', '/api/documents/' + docA._id + '/view', { access: empB.access });
    const preProfileIdor = await apiRaw('GET', '/api/employees/' + A.emp._id + '/document/pdf', { access: empB.access });
    ok(
      '10. cross-employee private download/view/profile PDF are 403',
      dlIdor.status === 403 && viewIdor.status === 403 && preProfileIdor.status === 403,
      [dlIdor.status, viewIdor.status, preProfileIdor.status].join(','),
    );

    /* ---------------- /view signed URL + expiry + redirect ---------------- */
    const viewA = await apiJson('GET', '/api/documents/' + docA._id + '/view', { access: empA.access });
    const viewUrl = viewA.body && viewA.body.url;
    ok(
      '11. /view issues a short-lived R2 signed inline URL without metadata internals',
      viewA.status === 200 &&
        viewA.body.provider === 'cloudflare-r2' &&
        viewA.body.expiresIn === 300 &&
        typeof viewUrl === 'string' &&
        viewUrl.includes('X-Amz-Expires=300') &&
        (viewA.headers.get('cache-control') || '').includes('no-store') &&
        noInternals(viewA.body),
      viewA.text,
    );
    const shortUrl = await storage.getSignedDownloadUrl({
      key: rawA.storageKey,
      expiresIn: 1,
      disposition: 'inline',
      filename: 'a-document.pdf',
      contentType: 'application/pdf',
    });
    ok(
      '11b. signed URL expiry is bounded by the requested short TTL',
      typeof shortUrl === 'string' && shortUrl.includes('X-Amz-Expires=1') && /X-Amz-Date=/.test(shortUrl),
    );
    const redirectView = await apiRaw('GET', '/api/documents/' + docA._id + '/download?redirect=1', {
      access: empA.access,
      redirect: 'manual',
    });
    ok(
      '11c. /download?redirect=1 redirects to a short-lived signed URL only after verifying the object',
      redirectView.status === 302 &&
        (redirectView.headers.get('location') || '').includes('X-Amz-Expires=300'),
      String(redirectView.status),
    );

    /* ---------------- duplicates + race handling ---------------- */
    const dupPdf = await apiUpload('/api/documents', {
      access: empA.access,
      fields: { title: 'Employee A PDF duplicate', category: 'Other' },
      file: { buffer: pdfA, mime: 'application/pdf', name: 'a-copy.pdf' },
    });
    const dupPng = await apiUpload('/api/documents', {
      access: hr.access,
      fields: { title: 'Company PNG duplicate', category: 'Company Document' },
      file: { buffer: pngHr, mime: 'image/png', name: 'company-copy.png' },
    });
    ok(
      '12. exact duplicate bytes are rejected with 409 and existingId',
      dupPdf.status === 409 && dupPng.status === 409 && dupPdf.body.existingId === docA._id,
      [dupPdf.status, dupPng.status].join(','),
    );

    const mongoFail = new Error('simulated MongoDB create outage');
    const beforeMongoFail = objectCount();
    const uploadMongoFail = await captureErrors(() =>
      withPatched(Document, 'create', async () => { throw mongoFail; }, () =>
        apiUpload('/api/documents', {
          access: empA.access,
          fields: { title: 'Mongo failure upload', category: 'Other' },
          file: { buffer: pdf('mongo-fail'), mime: 'application/pdf', name: 'mongo-fail.pdf' },
        }),
      ),
    );
    ok(
      '13. metadata-save failure returns a controlled 500 and compensates the stored R2 object',
      uploadMongoFail.result.status === 500 &&
        !uploadMongoFail.result.text.includes('simulated MongoDB') &&
        objectCount() === beforeMongoFail &&
        logsAreRedacted(uploadMongoFail.logs),
      uploadMongoFail.result.text,
    );

    const dupRaceError = new Error('duplicate race');
    dupRaceError.code = 11000;
    const beforeForcedRace = objectCount();
    const forcedRace = await captureErrors(() =>
      withPatched(Document, 'create', async () => { throw dupRaceError; }, () =>
        apiUpload('/api/documents', {
          access: empA.access,
          fields: { title: 'Forced duplicate race', category: 'Other' },
          file: { buffer: pdf('forced-race-' + crypto.randomUUID()), mime: 'application/pdf', name: 'forced-race.pdf' },
        }),
      ),
    );
    ok(
      '14. E11000 duplicate race cleans the loser object and returns controlled 409',
      forcedRace.result.status === 409 &&
        objectCount() === beforeForcedRace &&
        !forcedRace.result.text.includes('storageKey') &&
        logsAreRedacted(forcedRace.logs),
      forcedRace.result.text,
    );

    const raceBytes = pdf('parallel-race-' + crypto.randomUUID());
    const [race1, race2] = await Promise.all([
      apiUpload('/api/documents', {
        access: hr.access,
        fields: { title: 'Parallel race', category: 'Contract', owner: String(A.emp._id) },
        file: { buffer: raceBytes, mime: 'application/pdf', name: 'race-1.pdf' },
      }),
      apiUpload('/api/documents', {
        access: hr.access,
        fields: { title: 'Parallel race 2', category: 'Contract', owner: String(A.emp._id) },
        file: { buffer: raceBytes, mime: 'application/pdf', name: 'race-2.pdf' },
      }),
    ]);
    const raceStatuses = [race1.status, race2.status].sort();
    const activeRaceDocs = await Document.countDocuments({
      owner: A.emp._id,
      category: 'Contract',
      checksum: sha256(raceBytes),
      uploadStatus: 'active',
    });
    ok(
      '15. concurrent duplicate uploads yield exactly one 201 + one 409 and one stored object',
      raceStatuses[0] === 201 &&
        raceStatuses[1] === 409 &&
        activeRaceDocs === 1 &&
        storedCopiesOf(raceBytes) === 1,
      raceStatuses.join(',') + ' docs=' + activeRaceDocs + ' copies=' + storedCopiesOf(raceBytes),
    );

    /* ---------------- storage failures / outage handling ---------------- */
    const sensitiveMessage = 'provider failed for ' + BUCKET + ' using ' + ACCESS + ' key hrm/employees/secret/object at ' + ACCOUNT;
    const beforeFailPut = objectCount();
    fake.behavior.failPut = providerError('InternalError', sensitiveMessage);
    const failPutUpload = await captureErrors(() =>
      apiUpload('/api/documents', {
        access: empA.access,
        fields: { title: 'Outage upload', category: 'Other' },
        file: { buffer: pdf('outage-put-' + crypto.randomUUID()), mime: 'application/pdf', name: 'outage.pdf' },
      }),
    );
    fake.behavior.failPut = null;
    ok(
      '16. R2 outage during upload returns controlled 502, leaves no object and redacts logs',
      failPutUpload.result.status === 502 &&
        objectCount() === beforeFailPut &&
        !failPutUpload.result.text.includes(BUCKET) &&
        !failPutUpload.result.text.includes(ACCOUNT) &&
        logsAreRedacted(failPutUpload.logs),
      failPutUpload.result.status + ' logs=' + failPutUpload.logs.join(' | ').slice(0, 400),
    );

    const beforeCorruptPut = objectCount();
    fake.behavior.corruptPutChecksum = true;
    const corruptPut = await captureErrors(() =>
      apiUpload('/api/documents', {
        access: empA.access,
        fields: { title: 'Corrupt verification upload', category: 'Other' },
        file: { buffer: pdf('corrupt-put-' + crypto.randomUUID()), mime: 'application/pdf', name: 'corrupt.pdf' },
      }),
    );
    fake.behavior.corruptPutChecksum = false;
    ok(
      '16b. upload SHA-256 verification failure returns 502 and removes the bad object',
      corruptPut.result.status === 502 && objectCount() === beforeCorruptPut && logsAreRedacted(corruptPut.logs),
      corruptPut.result.text,
    );

    fake.behavior.failGet = providerError('InternalError', sensitiveMessage);
    const failDownload = await captureErrors(() =>
      apiRaw('GET', '/api/documents/' + docA._id + '/download', { access: empA.access }),
    );
    fake.behavior.failGet = null;
    const afterFailGetDoc = await rawDoc(docA._id);
    ok(
      '17. R2 read outage returns controlled 502 (not 404/200), keeps record active and redacts logs',
      failDownload.result.status === 502 &&
        afterFailGetDoc.uploadStatus === 'active' &&
        !failDownload.result.headers.get('content-disposition') &&
        logsAreRedacted(failDownload.logs),
      failDownload.result.status + ' logs=' + failDownload.logs.join(' | ').slice(0, 400),
    );

    const dlAfterOutage = await apiRaw('GET', '/api/documents/' + docA._id + '/download', { access: empA.access });
    ok('17b. download recovers after the storage outage ends', dlAfterOutage.status === 200 && dlAfterOutage.buffer.equals(pdfA));

    /* ---------------- missing objects ---------------- */
    const missingBytes = pdf('missing-' + crypto.randomUUID());
    const upMissing = await apiUpload('/api/documents', {
      access: empA.access,
      fields: { title: 'Missing object doc', category: 'Other' },
      file: { buffer: missingBytes, mime: 'application/pdf', name: 'missing.pdf' },
    });
    const docMissing = upMissing.body.document;
    const rawMissing = await rawDoc(docMissing._id);
    fake.store.delete(rawMissing.storageKey);
    const missingDownload = await apiJson('GET', '/api/documents/' + docMissing._id + '/download', { access: empA.access });
    const rawMissingAfter = await rawDoc(docMissing._id);
    const missingView = await apiJson('GET', '/api/documents/' + docMissing._id + '/view', { access: empA.access });
    const listMissing = await apiJson('GET', '/api/documents', { access: empA.access });
    const listedMissing = (listMissing.body.documents || []).find((d) => d._id === docMissing._id);
    ok(
      '18. missing R2 object returns 404 with controlled message and is flagged missing',
      missingDownload.status === 404 &&
        /no longer available in storage/i.test(missingDownload.text) &&
        rawMissingAfter.uploadStatus === 'missing' &&
        listedMissing &&
        listedMissing.status === 'missing',
      missingDownload.status + ' ' + missingDownload.text,
    );
    ok('18b. /view also rejects a missing object after flagging it', missingView.status === 404 && rawMissingAfter.uploadStatus === 'missing');
    const reuploadSameAfterMissing = await apiUpload('/api/documents', {
      access: empA.access,
      fields: { title: 'Reuploaded after missing', category: 'Other' },
      file: { buffer: missingBytes, mime: 'application/pdf', name: 'missing-retry.pdf' },
    });
    ok(
      '18c. same bytes may be re-filed after the prior object was flagged missing',
      reuploadSameAfterMissing.status === 201 && reuploadSameAfterMissing.body.document._id !== docMissing._id,
      reuploadSameAfterMissing.text,
    );

    /* ---------------- delete: permission, retention, failures ---------------- */
    const delBytes = pdf('delete-me-' + crypto.randomUUID());
    const upDel = await apiUpload('/api/documents', {
      access: hr.access,
      fields: { title: 'Delete me', category: 'Other', owner: String(A.emp._id) },
      file: { buffer: delBytes, mime: 'application/pdf', name: 'delete-me.pdf' },
    });
    const docDel = upDel.body.document;
    const rawDel = await rawDoc(docDel._id);
    const delIdor = await apiJson('DELETE', '/api/documents/' + docDel._id, { access: empB.access });
    const delOk = await apiJson('DELETE', '/api/documents/' + docDel._id, { access: hr.access });
    const rawDelAfter = await rawDoc(docDel._id);
    const dlDeleted = await apiRaw('GET', '/api/documents/' + docDel._id + '/download', { access: hr.access });
    ok(
      '19. cross-employee delete is 403; HR delete removes storage first and archives metadata',
      delIdor.status === 403 &&
        delOk.status === 200 &&
        delOk.body.storageAction === 'deleted' &&
        rawDelAfter.uploadStatus === 'deleted' &&
        !fake.store.has(rawDel.storageKey) &&
        dlDeleted.status === 404,
      [delIdor.status, delOk.status, rawDelAfter.uploadStatus].join(','),
    );

    const retainedBytes = png('retained-' + crypto.randomUUID());
    const upRetained = await apiUpload('/api/documents', {
      access: hr.access,
      fields: { title: 'Retained policy', category: 'Policy', owner: String(A.emp._id) },
      file: { buffer: retainedBytes, mime: 'image/png', name: 'policy.png' },
    });
    const docRetained = upRetained.body.document;
    const rawRetained = await rawDoc(docRetained._id);
    const delRetained = await apiJson('DELETE', '/api/documents/' + docRetained._id, { access: hr.access });
    const dlRetainedAfter = await apiRaw('GET', '/api/documents/' + docRetained._id + '/download', { access: hr.access });
    ok(
      '20. retained category keeps bytes in R2 while archiving the register record',
      delRetained.status === 200 &&
        delRetained.body.storageAction === 'retained' &&
        fake.store.has(rawRetained.storageKey) &&
        dlRetainedAfter.status === 404,
    );

    const delFailBytes = pdf('delete-outage-' + crypto.randomUUID());
    const upDelFail = await apiUpload('/api/documents', {
      access: hr.access,
      fields: { title: 'Delete outage', category: 'Other', owner: String(A.emp._id) },
      file: { buffer: delFailBytes, mime: 'application/pdf', name: 'delete-outage.pdf' },
    });
    const docDelFail = upDelFail.body.document;
    const rawDelFail = await rawDoc(docDelFail._id);
    fake.behavior.failDelete = providerError('InternalError', sensitiveMessage);
    const delFail = await captureErrors(() =>
      apiJson('DELETE', '/api/documents/' + docDelFail._id, { access: hr.access }),
    );
    fake.behavior.failDelete = null;
    const rawDelFailAfter = await rawDoc(docDelFail._id);
    ok(
      '21. R2 delete outage returns 502, keeps record active and redacts logs',
      delFail.result.status === 502 &&
        rawDelFailAfter.uploadStatus === 'active' &&
        fake.store.has(rawDelFail.storageKey) &&
        logsAreRedacted(delFail.logs),
      delFail.result.status + ' ' + delFail.result.text,
    );
    const delFailRetry = await apiJson('DELETE', '/api/documents/' + docDelFail._id, { access: hr.access });
    ok('21b. retrying the delete succeeds once storage is back', delFailRetry.status === 200 && delFailRetry.body.storageAction === 'deleted');

    const delMongoBytes = pdf('delete-mongo-' + crypto.randomUUID());
    const upDelMongo = await apiUpload('/api/documents', {
      access: hr.access,
      fields: { title: 'Delete mongo outage', category: 'Other', owner: String(A.emp._id) },
      file: { buffer: delMongoBytes, mime: 'application/pdf', name: 'delete-mongo.pdf' },
    });
    const docDelMongo = upDelMongo.body.document;
    const rawDelMongo = await rawDoc(docDelMongo._id);
    const delMongo = await captureErrors(() =>
      withPatched(Document.prototype, 'save', async function () { throw new Error('simulated metadata save outage'); }, () =>
        apiJson('DELETE', '/api/documents/' + docDelMongo._id, { access: hr.access }),
      ),
    );
    const rawDelMongoAfter = await rawDoc(docDelMongo._id);
    ok(
      '22. metadata-save failure during delete returns controlled 500 and reports the inconsistency',
      delMongo.result.status === 500 &&
        rawDelMongoAfter.uploadStatus === 'active' &&
        !fake.store.has(rawDelMongo.storageKey) &&
        !delMongo.result.text.includes('simulated metadata') &&
        logsAreRedacted(delMongo.logs),
      delMongo.result.status + ' ' + delMongo.result.text,
    );
    const delMongoCleanup = await apiJson('DELETE', '/api/documents/' + docDelMongo._id, { access: hr.access });
    ok('22b. retried delete after metadata recovery archives the record', delMongoCleanup.status === 200 && (await rawDoc(docDelMongo._id)).uploadStatus === 'deleted');

    /* ---------------- unconfigured provider ---------------- */
    const upUncfg = await apiUpload('/api/documents', {
      access: hr.access,
      fields: { title: 'Unconfigured guard', category: 'Other', owner: String(A.emp._id) },
      file: { buffer: pdf('unconfigured-' + crypto.randomUUID()), mime: 'application/pdf', name: 'guard.pdf' },
    });
    const docUncfg = upUncfg.body.document;
    const rawUncfg = await rawDoc(docUncfg._id);
    const savedSecret = cfg.R2_SECRET_ACCESS_KEY;
    cfg.R2_SECRET_ACCESS_KEY = '';
    const unconfiguredDownload = await captureErrors(() =>
      apiRaw('GET', '/api/documents/' + docUncfg._id + '/download', { access: hr.access }),
    );
    const unconfiguredDelete = await captureErrors(() =>
      apiJson('DELETE', '/api/documents/' + docUncfg._id, { access: hr.access }),
    );
    const unconfiguredDiag = await apiJson('POST', '/api/documents/storage/r2-diagnostic', { access: admin.access });
    cfg.R2_SECRET_ACCESS_KEY = savedSecret;
    const rawUncfgAfter = await rawDoc(docUncfg._id);
    ok(
      '23. unconfigured R2 returns controlled 502 for download/delete and 503 diagnostic without marking deleted',
      unconfiguredDownload.result.status === 502 &&
        unconfiguredDelete.result.status === 502 &&
        rawUncfgAfter.uploadStatus === 'active' &&
        fake.store.has(rawUncfg.storageKey) &&
        unconfiguredDiag.status === 503 &&
        unconfiguredDiag.body.ok === false &&
        unconfiguredDiag.body.configured === false &&
        unconfiguredDiag.body.steps.initialization.errorCode === 'StorageNotConfigured' &&
        logsAreRedacted(unconfiguredDownload.logs.concat(unconfiguredDelete.logs)),
      [unconfiguredDownload.result.status, unconfiguredDelete.result.status, unconfiguredDiag.status].join(','),
    );
    const cfgCleanup = await apiJson('DELETE', '/api/documents/' + docUncfg._id, { access: hr.access });
    ok('23b. delete works again after R2 config is restored', cfgCleanup.status === 200);

    /* ---------------- employee-documents (My Profile) flow ---------------- */
    const empDocPng = png('empdoc-' + crypto.randomUUID());
    const hrEmpDoc = await apiUpload('/api/employee-documents', {
      access: hr.access,
      fields: { employeeId: String(A.emp._id), title: 'A personal document', category: 'Personal Document' },
      file: { buffer: empDocPng, mime: 'image/png', name: 'a-personal.png' },
    });
    const empDoc = hrEmpDoc.body.document;
    ok(
      '24. HR uploads employee document to R2 with personal/private metadata',
      hrEmpDoc.status === 201 &&
        empDoc.scope === 'personal' &&
        empDoc.visibility === 'private' &&
        empDoc.owner === String(A.emp._id) &&
        empDoc.employee === String(A.emp._id) &&
        empDoc.storageProvider === 'cloudflare-r2' &&
        noInternals(hrEmpDoc.body),
      hrEmpDoc.text,
    );
    const rawEmpDoc = await rawDoc(empDoc._id);
    const hrEmpDocDup = await apiUpload('/api/employee-documents', {
      access: hr.access,
      fields: { employeeId: String(A.emp._id), title: 'Duplicate', category: 'Personal Document' },
      file: { buffer: empDocPng, mime: 'image/png', name: 'a-personal-copy.png' },
    });
    ok(
      '24b. employee-document duplicate bytes are rejected 409; real object/checksum stored',
      hrEmpDocDup.status === 409 &&
        rawEmpDoc.size === empDocPng.length &&
        rawEmpDoc.checksum === sha256(empDocPng) &&
        fake.store.get(rawEmpDoc.storageKey).body.equals(empDocPng),
      hrEmpDocDup.text,
    );
    const myA = await apiJson('GET', '/api/employee-documents/my', { access: empA.access });
    const myB = await apiJson('GET', '/api/employee-documents/my', { access: empB.access });
    ok(
      '25. employee-documents /my lists only the caller-owned documents',
      myA.status === 200 &&
        myA.body.documents.some((d) => d._id === empDoc._id) &&
        myB.status === 200 &&
        !myB.body.documents.some((d) => d._id === empDoc._id),
    );
    const empDocDl = await apiRaw('GET', '/api/employee-documents/' + empDoc._id + '/download', { access: empA.access });
    const empDocIdor = await apiRaw('GET', '/api/employee-documents/' + empDoc._id + '/download', { access: empB.access });
    ok(
      '25b. owner downloads employee document byte-exact; another employee gets 403',
      empDocDl.status === 200 &&
        empDocDl.buffer.equals(empDocPng) &&
        Number(empDocDl.headers.get('content-length')) === empDocPng.length &&
        (empDocDl.headers.get('cache-control') || '').includes('no-store') &&
        empDocIdor.status === 403,
      [empDocDl.status, empDocIdor.status].join(','),
    );
    const empDocView = await apiJson('GET', '/api/employee-documents/' + empDoc._id + '/view', { access: empA.access });
    ok(
      '25c. employee-document /view returns a short-lived signed inline URL',
      empDocView.status === 200 &&
        empDocView.body.provider === 'cloudflare-r2' &&
        empDocView.body.expiresIn === 300 &&
        typeof empDocView.body.url === 'string' &&
        empDocView.body.url.includes('X-Amz-Expires=300') &&
        noInternals(empDocView.body),
      empDocView.text,
    );
    fake.store.delete(rawEmpDoc.storageKey);
    const empDocMissingView = await apiJson('GET', '/api/employee-documents/' + empDoc._id + '/view', { access: empA.access });
    const empDocMissingDl = await apiJson('GET', '/api/employee-documents/' + empDoc._id + '/download', { access: empA.access });
    const rawEmpDocMissing = await rawDoc(empDoc._id);
    ok(
      '25d. missing employee-document object returns 404 and is flagged missing',
      empDocMissingView.status === 404 &&
        empDocMissingDl.status === 404 &&
        rawEmpDocMissing.uploadStatus === 'missing',
      [empDocMissingView.status, empDocMissingDl.status, rawEmpDocMissing.uploadStatus].join(','),
    );

    const empDocDelBytes = pdf('empdoc-del-' + crypto.randomUUID());
    const hrEmpDocDel = await apiUpload('/api/employee-documents', {
      access: hr.access,
      fields: { employeeId: String(A.emp._id), title: 'Delete employee doc', category: 'Other' },
      file: { buffer: empDocDelBytes, mime: 'application/pdf', name: 'emp-del.pdf' },
    });
    const empDocDelDoc = hrEmpDocDel.body.document;
    const rawEmpDocDel = await rawDoc(empDocDelDoc._id);
    const empDocDel = await apiJson('DELETE', '/api/employee-documents/' + empDocDelDoc._id, { access: hr.access });
    const rawEmpDocDelAfter = await rawDoc(empDocDelDoc._id);
    ok(
      '26. HR delete removes standard employee-document bytes and archives metadata',
      hrEmpDocDel.status === 201 &&
        empDocDel.status === 200 &&
        empDocDel.body.storageAction === 'deleted' &&
        rawEmpDocDelAfter.uploadStatus === 'deleted' &&
        !fake.store.has(rawEmpDocDel.storageKey),
      empDocDel.text,
    );

    const empDocRetBytes = png('empdoc-ret-' + crypto.randomUUID());
    const hrEmpDocRet = await apiUpload('/api/employee-documents', {
      access: hr.access,
      fields: { employeeId: String(A.emp._id), title: 'Retained employee doc', category: 'Policy' },
      file: { buffer: empDocRetBytes, mime: 'image/png', name: 'emp-ret.png' },
    });
    const empDocRetDoc = hrEmpDocRet.body.document;
    const rawEmpDocRet = await rawDoc(empDocRetDoc._id);
    const empDocRetDel = await apiJson('DELETE', '/api/employee-documents/' + empDocRetDoc._id, { access: hr.access });
    ok(
      '26b. retained employee-document category keeps R2 bytes',
      hrEmpDocRet.status === 201 &&
        empDocRetDel.status === 200 &&
        empDocRetDel.body.storageAction === 'retained' &&
        fake.store.has(rawEmpDocRet.storageKey),
    );

    /* ---------------- employee profile: JSON remains, real PDF added ---------------- */
    const docJsonA = await apiJson('GET', '/api/employees/' + A.emp._id + '/document', { access: empA.access });
    const docJsonHr = await apiJson('GET', '/api/employees/' + A.emp._id + '/document', { access: hr.access });
    ok(
      '27. employee profile JSON endpoint remains authorized and redacts salary/bank for employee',
      docJsonA.status === 200 &&
        docJsonA.body.document.salary === 'Restricted' &&
        docJsonA.body.document.accountNumber === 'Restricted' &&
        docJsonHr.status === 200,
      docJsonA.text.slice(0, 300),
    );
    const profilePdfEmp = await apiRaw('GET', '/api/employees/' + A.emp._id + '/document/pdf', { access: empA.access });
    const profilePdfHr = await apiRaw('GET', '/api/employees/' + A.emp._id + '/document/pdf', { access: hr.access });
    let profileEmpParsed = null;
    let profileHrParsed = null;
    try {
      profileEmpParsed = await PDFDocument.load(profilePdfEmp.buffer);
      profileHrParsed = await PDFDocument.load(profilePdfHr.buffer);
    } catch {
      /* asserted below */
    }
    const empPdfText = pdfText(profilePdfEmp.buffer);
    const hrPdfText = pdfText(profilePdfHr.buffer);
    const accountNumber = String(A.emp.accountNumber || '');
    ok(
      '28. server-generated employee profile PDF is a real, valid attachment with safe headers',
      profilePdfEmp.status === 200 &&
        profilePdfHr.status === 200 &&
        profilePdfEmp.buffer.slice(0, 5).toString() === '%PDF-' &&
        profileEmpParsed && profileEmpParsed.getPageCount() > 0 &&
        profileHrParsed && profileHrParsed.getPageCount() > 0 &&
        (profilePdfHr.headers.get('content-type') || '').includes('application/pdf') &&
        (profilePdfHr.headers.get('content-disposition') || '').startsWith('attachment; filename="Employee Profile - ') &&
        (profilePdfHr.headers.get('cache-control') || '').includes('no-store') &&
        (profilePdfHr.headers.get('x-content-type-options') || '').toLowerCase() === 'nosniff',
      [profilePdfEmp.status, profilePdfHr.status].join(','),
    );
    ok(
      '28b. employee profile PDF redacts salary/bank for employee and includes them for payroll-authorized HR',
      empPdfText.includes('Employee Profile') &&
        empPdfText.includes('Restricted') &&
        (!accountNumber || !empPdfText.includes(accountNumber)) &&
        hrPdfText.includes('Employee Profile') &&
        (!accountNumber || hrPdfText.includes(accountNumber)),
      'acct=' + accountNumber + ' empHas=' + empPdfText.includes(accountNumber) + ' hrHas=' + hrPdfText.includes(accountNumber),
    );

    /* ---------------- certifications ---------------- */
    await User.updateOne(
      { _id: A.user._id },
      { $addToSet: { permissions: { $each: ['certifications:read', 'certifications:write', 'certifications:delete'] } } },
    );
    const certCreate = await apiJson('POST', '/api/certifications', {
      access: empA.access,
      body: {
        employeeId: String(A.emp._id),
        name: 'Cloud Security',
        issuer: 'Cloud Academy',
        issueDate: '2026-01-15',
        certificateFileKey: 'evil/client-supplied/key',
      },
    });
    const certId = certCreate.body.certification && certCreate.body.certification._id;
    const rawCertNew = certId ? await Certification.findById(certId) : null;
    ok(
      '29. employee creates own certification; client-supplied storage key is ignored',
      certCreate.status === 201 &&
        !!certId &&
        rawCertNew.certificateFileKey === undefined &&
        noInternals(certCreate.body),
      certCreate.text,
    );
    const certFile1 = png('cert-file-1-' + crypto.randomUUID());
    const certUpload1 = await apiUpload('/api/certifications/' + certId + '/file', {
      access: empA.access,
      file: { buffer: certFile1, mime: 'image/png', name: 'cloud-cert.png' },
    });
    const rawCert1 = await Certification.findById(certId);
    const rawCertKey1 = rawCert1.certificateFileKey;
    ok(
      '30. certification file upload persists verified R2 metadata and strips internals',
      certUpload1.status === 200 &&
        rawCert1.storageProvider === 'cloudflare-r2' &&
        rawCert1.checksum === sha256(certFile1) &&
        rawCert1.certificateSize === certFile1.length &&
        rawCert1.certificateOriginalName === 'cloud-cert.png' &&
        fake.store.has(rawCertKey1) &&
        fake.store.get(rawCertKey1).body.equals(certFile1) &&
        noInternals(certUpload1.body),
      certUpload1.text,
    );
    const certDl1 = await apiRaw('GET', '/api/certifications/' + certId + '/download', { access: empA.access });
    const certDlIdor = await apiRaw('GET', '/api/certifications/' + certId + '/download', { access: empB.access });
    const certList = await apiJson('GET', '/api/certifications', { access: empA.access });
    ok(
      '31. certification download is byte-exact for owner, 403 for another employee, and listed for owner',
      certDl1.status === 200 &&
        certDl1.buffer.equals(certFile1) &&
        (certDl1.headers.get('content-disposition') || '').startsWith('attachment;') &&
        (certDl1.headers.get('cache-control') || '').includes('no-store') &&
        certDlIdor.status === 403 &&
        certList.status === 200 &&
        certList.body.certifications.some((c) => c._id === certId),
      [certDl1.status, certDlIdor.status, certList.status].join(','),
    );

    const certFile2 = pdf('cert-file-2-' + crypto.randomUUID());
    const certUpload2 = await apiUpload('/api/certifications/' + certId + '/file', {
      access: empA.access,
      file: { buffer: certFile2, mime: 'application/pdf', name: 'cloud-cert-2.pdf' },
    });
    const rawCert2 = await Certification.findById(certId);
    const certDl2 = await apiRaw('GET', '/api/certifications/' + certId + '/download', { access: empA.access });
    ok(
      '32. replacing a certification file stores the new object, removes the old object and serves new bytes',
      certUpload2.status === 200 &&
        rawCert2.certificateFileKey !== rawCertKey1 &&
        !fake.store.has(rawCertKey1) &&
        fake.store.has(rawCert2.certificateFileKey) &&
        certDl2.status === 200 &&
        certDl2.buffer.equals(certFile2),
      certUpload2.text,
    );

    const certFile3 = png('cert-file-3-' + crypto.randomUUID());
    const beforeCertSaveFail = objectCount();
    const certSaveFail = await captureErrors(() =>
      withPatched(Certification.prototype, 'save', async function () { throw new Error('simulated certification metadata failure'); }, () =>
        apiUpload('/api/certifications/' + certId + '/file', {
          access: empA.access,
          file: { buffer: certFile3, mime: 'image/png', name: 'cloud-cert-3.png' },
        }),
      ),
    );
    const rawCertAfterFail = await Certification.findById(certId);
    ok(
      '33. certification metadata-save failure compensates the new object and preserves the old reference',
      certSaveFail.result.status === 500 &&
        objectCount() === beforeCertSaveFail &&
        rawCertAfterFail.certificateFileKey === rawCert2.certificateFileKey &&
        fake.store.has(rawCert2.certificateFileKey) &&
        logsAreRedacted(certSaveFail.logs),
      certSaveFail.result.status + ' ' + certSaveFail.result.text,
    );

    fake.store.delete(rawCert2.certificateFileKey);
    const certMissingDl = await apiRaw('GET', '/api/certifications/' + certId + '/download', { access: empA.access });
    ok('34. missing certification object returns controlled 404', certMissingDl.status === 404 && /no longer available|not found/i.test(certMissingDl.buffer.toString()));

    const certFile4 = png('cert-file-4-' + crypto.randomUUID());
    const certUpload4 = await apiUpload('/api/certifications/' + certId + '/file', {
      access: empA.access,
      file: { buffer: certFile4, mime: 'image/png', name: 'cloud-cert-4.png' },
    });
    const rawCert4 = await Certification.findById(certId);
    fake.behavior.failDelete = providerError('InternalError', sensitiveMessage);
    const certDeleteFail = await captureErrors(() =>
      apiJson('DELETE', '/api/certifications/' + certId, { access: empA.access }),
    );
    fake.behavior.failDelete = null;
    const certStillExists = await Certification.findById(certId);
    ok(
      '35. certification delete storage failure returns 502, restores metadata and redacts logs',
      certUpload4.status === 200 &&
        certDeleteFail.result.status === 502 &&
        !!certStillExists &&
        fake.store.has(rawCert4.certificateFileKey) &&
        logsAreRedacted(certDeleteFail.logs),
      certDeleteFail.result.status + ' ' + certDeleteFail.result.text,
    );
    const certDeleteOk = await apiJson('DELETE', '/api/certifications/' + certId, { access: empA.access });
    const certGone = await Certification.findById(certId);
    ok(
      '35b. retried certification delete removes metadata and stored R2 object',
      certDeleteOk.status === 200 &&
        certDeleteOk.body.storageRemoved === true &&
        !certGone &&
        !fake.store.has(rawCert4.certificateFileKey),
    );

    /* ---------------- training certificates ---------------- */
    const training = await Training.create({
      title: 'Security Awareness',
      description: 'Test training',
      category: 'Compliance',
      durationHours: 2,
      createdBy: A.user._id,
    });
    const assignment = await TrainingAssignment.create({
      employee: A.emp._id,
      training: training._id,
      assignedBy: A.user._id,
      dueDate: new Date(Date.now() + 7 * 86400000),
    });
    const trainFile1 = jpg('training-cert-1-' + crypto.randomUUID());
    const trainUpload1 = await apiUpload('/api/training/assignments/' + assignment._id + '/certificate', {
      access: empA.access,
      file: { buffer: trainFile1, mime: 'image/jpeg', name: 'training-cert.jpg' },
    });
    const rawAssignment1 = await TrainingAssignment.findById(assignment._id);
    const trainKey1 = rawAssignment1.certificateFileKey;
    ok(
      '36. training certificate upload stores provider/size/checksum and strips storage fields',
      trainUpload1.status === 200 &&
        rawAssignment1.storageProvider === 'cloudflare-r2' &&
        rawAssignment1.checksum === sha256(trainFile1) &&
        rawAssignment1.certificateSize === trainFile1.length &&
        rawAssignment1.certificateOriginalName === 'training-cert.jpg' &&
        fake.store.has(trainKey1) &&
        fake.store.get(trainKey1).body.equals(trainFile1) &&
        noInternals(trainUpload1.body),
      trainUpload1.text,
    );
    const trainDl1 = await apiRaw('GET', '/api/training/assignments/' + assignment._id + '/certificate', { access: empA.access });
    const trainIdor = await apiRaw('GET', '/api/training/assignments/' + assignment._id + '/certificate', { access: empB.access });
    ok(
      '37. training certificate downloads byte-exact for owner and returns 403 to another employee',
      trainDl1.status === 200 &&
        trainDl1.buffer.equals(trainFile1) &&
        (trainDl1.headers.get('content-disposition') || '').startsWith('attachment;') &&
        trainIdor.status === 403,
      [trainDl1.status, trainIdor.status].join(','),
    );
    const trainFile2 = png('training-cert-2-' + crypto.randomUUID());
    const trainSaveFail = await captureErrors(() =>
      withPatched(TrainingAssignment.prototype, 'save', async function () { throw new Error('simulated training metadata failure'); }, () =>
        apiUpload('/api/training/assignments/' + assignment._id + '/certificate', {
          access: empA.access,
          file: { buffer: trainFile2, mime: 'image/png', name: 'training-cert-2.png' },
        }),
      ),
    );
    const rawAssignmentAfterFail = await TrainingAssignment.findById(assignment._id);
    ok(
      '38. training metadata-save failure compensates the new object and preserves previous file',
      trainSaveFail.result.status === 500 &&
        rawAssignmentAfterFail.certificateFileKey === trainKey1 &&
        fake.store.has(trainKey1) &&
        !fake.store.has(rawAssignmentAfterFail.certificateFileKey === trainKey1 ? '__none__' : 'never') &&
        logsAreRedacted(trainSaveFail.logs) &&
        storedCopiesOf(trainFile2) === 0,
      trainSaveFail.result.status + ' ' + trainSaveFail.result.text,
    );
    fake.store.delete(trainKey1);
    const trainMissing = await apiRaw('GET', '/api/training/assignments/' + assignment._id + '/certificate', { access: empA.access });
    ok('38b. missing training certificate object returns controlled 404', trainMissing.status === 404, String(trainMissing.status));

    /* ---------------- payslip archive: concurrency, failure, repair ---------------- */
    const slipA = await Payroll.findOne({ employee: A.emp._id }).sort({ period: -1 });
    const slipB = await Payroll.findOne({ employee: B.emp._id }).sort({ period: -1 });
    ok('39. seeded payslips exist for A and B', !!slipA && !!slipB);

    const beforeSlipFail = prefixCount('hrm/payslips/');
    const archiveFail = await captureErrors(() =>
      withPatched(Document, 'create', async () => { throw new Error('simulated archive metadata failure'); }, () =>
        apiJson('POST', '/api/payroll/' + slipA._id + '/payslip/archive', { access: admin.access }),
      ),
    );
    ok(
      '40. payslip archive metadata failure returns controlled 500, removes R2 object and redacts logs',
      archiveFail.result.status === 500 &&
        prefixCount('hrm/payslips/') === beforeSlipFail &&
        (await Document.countDocuments({ relatedModel: 'Payroll', relatedId: slipA._id, uploadStatus: 'active' })) === 0 &&
        logsAreRedacted(archiveFail.logs) &&
        !archiveFail.result.text.includes('simulated archive'),
      archiveFail.result.status + ' ' + archiveFail.result.text,
    );

    fake.behavior.failPut = providerError('InternalError', sensitiveMessage);
    const downloadWhileOutage = await captureErrors(() =>
      apiRaw('GET', '/api/payroll/' + slipA._id + '/download', { access: admin.access }),
    );
    fake.behavior.failPut = null;
    ok(
      '41. payroll download still returns the generated PDF as attachment when R2 archiving is down (best effort)',
      downloadWhileOutage.result.status === 200 &&
        downloadWhileOutage.result.buffer.slice(0, 5).toString() === '%PDF-' &&
        (downloadWhileOutage.result.headers.get('content-disposition') || '').startsWith('attachment;') &&
        prefixCount('hrm/payslips/') === beforeSlipFail &&
        logsAreRedacted(downloadWhileOutage.logs),
      downloadWhileOutage.result.status + ' logs=' + downloadWhileOutage.logs.join(' | ').slice(0, 300),
    );

    const downloadAutoArchive = await apiRaw('GET', '/api/payroll/' + slipA._id + '/download', { access: admin.access });
    const archiveA = await Document.findOne({ relatedModel: 'Payroll', relatedId: slipA._id, uploadStatus: 'active' });
    ok(
      '41b. subsequent payroll download automatically archives one verified R2 object',
      downloadAutoArchive.status === 200 &&
        !!archiveA &&
        archiveA.storageProvider === 'cloudflare-r2' &&
        archiveA.size === fake.store.get(archiveA.storageKey).body.length &&
        archiveA.checksum === sha256(fake.store.get(archiveA.storageKey).body),
      downloadAutoArchive.status + ' archive=' + !!archiveA,
    );

    const beforeRaceKeys = prefixCount('hrm/payslips/');
    const [archB1, archB2] = await Promise.all([
      apiJson('POST', '/api/payroll/' + slipB._id + '/payslip/archive', { access: admin.access }),
      apiJson('POST', '/api/payroll/' + slipB._id + '/payslip/archive', { access: admin.access }),
    ]);
    const archStatuses = [archB1.status, archB2.status].sort();
    const activeArchB = await Document.countDocuments({ relatedModel: 'Payroll', relatedId: slipB._id, uploadStatus: 'active' });
    ok(
      '42. concurrent payslip archive requests produce one 201 + one 409, one document and one stored object',
      archStatuses[0] === 201 &&
        archStatuses[1] === 409 &&
        activeArchB === 1 &&
        prefixCount('hrm/payslips/') === beforeRaceKeys + 1,
      archStatuses.join(',') + ' docs=' + activeArchB + ' keys=' + (prefixCount('hrm/payslips/') - beforeRaceKeys),
    );

    const archiveDocB = await Document.findOne({ relatedModel: 'Payroll', relatedId: slipB._id, uploadStatus: 'active' });
    const rawArchiveB = await rawDoc(archiveDocB._id);
    const archivedBytesB = fake.store.get(rawArchiveB.storageKey).body;
    const statusAdminB = await apiJson('GET', '/api/payroll/' + slipB._id + '/archive/status', { access: admin.access });
    const statusEmpB = await apiJson('GET', '/api/payroll/' + slipB._id + '/archive/status', { access: empB.access });
    const statusEmpA = await apiJson('GET', '/api/payroll/' + slipB._id + '/archive/status', { access: empA.access });
    ok(
      '43. archive status enforces object-level payroll scope and returns safe verified metadata',
      statusAdminB.status === 200 &&
        statusAdminB.body.archived === true &&
        statusAdminB.body.downloadAvailable === true &&
        statusAdminB.body.storageProvider === 'cloudflare-r2' &&
        statusAdminB.body.fileSize === archivedBytesB.length &&
        statusEmpB.status === 200 &&
        statusEmpB.body.archived === true &&
        statusEmpA.status === 403 &&
        noInternals(statusAdminB.body),
      [statusAdminB.status, statusEmpB.status, statusEmpA.status].join(','),
    );
    ok(
      '43b. archived payslip metadata is private/retained with actual byte length and checksum',
      rawArchiveB.visibility === 'private' &&
        rawArchiveB.retention === 'retain' &&
        rawArchiveB.size === archivedBytesB.length &&
        rawArchiveB.checksum === sha256(archivedBytesB) &&
        archivedBytesB.slice(0, 5).toString() === '%PDF-',
    );
    const archEmpDl = await apiRaw('GET', '/api/employee-documents/' + archiveDocB._id + '/download', { access: empB.access });
    const archEmpIdor = await apiRaw('GET', '/api/employee-documents/' + archiveDocB._id + '/download', { access: empA.access });
    const empArchiveAttempt = await apiJson('POST', '/api/payroll/' + slipB._id + '/payslip/archive', { access: empB.access });
    ok(
      '44. archived payslip downloads byte-exact for owner employee, 403 for others and employee cannot archive',
      archEmpDl.status === 200 &&
        archEmpDl.buffer.equals(archivedBytesB) &&
        empArchiveAttempt.status === 403,
      [archEmpDl.status, empArchiveAttempt.status].join(','),
    );
    if (archEmpIdor.status !== 403) ok('44b. IDOR archive download must be 403', false, String(archEmpIdor.status));
    else pass += 1;

    // Missing archived object: download flags it missing, status reports it, retry repairs it.
    fake.store.delete(rawArchiveB.storageKey);
    const archMissingDl = await apiJson('GET', '/api/employee-documents/' + archiveDocB._id + '/download', { access: empB.access });
    const rawArchiveMissing = await rawDoc(archiveDocB._id);
    const statusMissing = await apiJson('GET', '/api/payroll/' + slipB._id + '/archive/status', { access: admin.access });
    ok(
      '45. missing archived payslip object returns 404, flags missing and status reports unavailable',
      archMissingDl.status === 404 &&
        rawArchiveMissing.uploadStatus === 'missing' &&
        statusMissing.status === 200 &&
        statusMissing.body.archived === true &&
        statusMissing.body.downloadAvailable === false &&
        statusMissing.body.uploadStatus === 'missing' &&
        !!statusMissing.body.uploadError,
      archMissingDl.text + ' status=' + statusMissing.text,
    );
    const retryEmp = await apiJson('POST', '/api/payroll/' + slipB._id + '/archive/retry-drive', { access: empB.access });
    const retryAdmin = await apiJson('POST', '/api/payroll/' + slipB._id + '/archive/retry-drive', { access: admin.access });
    const rawArchiveRepaired = await rawDoc(archiveDocB._id);
    const repairedBytes = fake.store.get(rawArchiveRepaired.storageKey) && fake.store.get(rawArchiveRepaired.storageKey).body;
    const archDlRepaired = await apiRaw('GET', '/api/employee-documents/' + archiveDocB._id + '/download', { access: empB.access });
    ok(
      '46. archive retry is authorized (403 employee, 200 admin), repairs same metadata with a new object and restores download',
      retryEmp.status === 403 &&
        retryAdmin.status === 200 &&
        retryAdmin.body.status === 'active' &&
        rawArchiveRepaired.uploadStatus === 'active' &&
        rawArchiveRepaired.storageKey !== rawArchiveB.storageKey &&
        !!repairedBytes &&
        repairedBytes.slice(0, 5).toString() === '%PDF-' &&
        rawArchiveRepaired.size === repairedBytes.length &&
        archDlRepaired.status === 200 &&
        archDlRepaired.buffer.equals(repairedBytes),
      [retryEmp.status, retryAdmin.status, rawArchiveRepaired.uploadStatus].join(','),
    );

    // POST /archive on a record whose object vanished must repair rather than 409.
    fake.store.delete(rawArchiveRepaired.storageKey);
    const reArchive = await apiJson('POST', '/api/payroll/' + slipB._id + '/payslip/archive', { access: admin.access });
    const rawArchiveRe = await rawDoc(archiveDocB._id);
    ok(
      '46b. POST archive repairs an active metadata record whose R2 object vanished (201, same document id)',
      reArchive.status === 201 &&
        reArchive.body.document &&
        reArchive.body.document._id === String(archiveDocB._id) &&
        rawArchiveRe.uploadStatus === 'active' &&
        fake.store.has(rawArchiveRe.storageKey),
      reArchive.status + ' ' + reArchive.text.slice(0, 200),
    );

    const slipPdfDefault = await apiRaw('GET', '/api/payroll/' + slipB._id + '/payslip/pdf', { access: admin.access });
    const slipPdfDownload = await apiRaw('GET', '/api/payroll/' + slipB._id + '/payslip/pdf?download=1', { access: admin.access });
    ok(
      '47. payslip PDF default is inline, ?download=1 is attachment, both valid PDFs with no-store/nosniff',
      slipPdfDefault.status === 200 &&
        (slipPdfDefault.headers.get('content-disposition') || '').startsWith('inline;') &&
        slipPdfDownload.status === 200 &&
        (slipPdfDownload.headers.get('content-disposition') || '').startsWith('attachment;') &&
        slipPdfDefault.buffer.slice(0, 5).toString() === '%PDF-' &&
        slipPdfDownload.buffer.slice(0, 5).toString() === '%PDF-' &&
        (slipPdfDefault.headers.get('cache-control') || '').includes('no-store') &&
        (slipPdfDefault.headers.get('x-content-type-options') || '').toLowerCase() === 'nosniff',
    );

    /* ---------------- protected admin R2 diagnostic ---------------- */
    const diagPass = await apiJson('POST', '/api/documents/storage/r2-diagnostic', { access: admin.access });
    const diagSerialized = JSON.stringify(diagPass.body);
    ok(
      '48. protected admin R2 diagnostic runs all steps successfully and returns status-only output',
      diagPass.status === 200 &&
        diagPass.body.ok === true &&
        diagPass.body.configured === true &&
        [
          'initialization', 'connectivity', 'upload', 'head', 'download',
          'checksumComparison', 'delete', 'absenceVerification',
        ].every((step) => diagPass.body.steps[step] && diagPass.body.steps[step].ok === true) &&
        !diagSerialized.includes(BUCKET) &&
        !diagSerialized.includes(ACCOUNT) &&
        !diagSerialized.includes(ACCESS) &&
        !diagSerialized.includes(SECRET) &&
        !diagSerialized.includes('checks/') &&
        !/["'][0-9a-f]{64}["']/i.test(diagSerialized) &&
        prefixCount('checks/') === 0,
      diagPass.text.slice(0, 600),
    );

    fake.behavior.failHeadBucket = providerError('AccessDenied', sensitiveMessage);
    const diagConnectivityFail = await captureErrors(() =>
      apiJson('POST', '/api/documents/storage/r2-diagnostic', { access: admin.access }),
    );
    fake.behavior.failHeadBucket = null;
    ok(
      '48b. diagnostic connectivity failure returns 502 with statuses only and redacted logs',
      diagConnectivityFail.result.status === 502 &&
        diagConnectivityFail.result.body.ok === false &&
        diagConnectivityFail.result.body.steps.connectivity.ok === false &&
        diagConnectivityFail.result.body.steps.upload.skipped === true &&
        !diagConnectivityFail.result.text.includes(BUCKET) &&
        !diagConnectivityFail.result.text.includes(ACCESS) &&
        logsAreRedacted(diagConnectivityFail.logs),
      diagConnectivityFail.result.status + ' ' + diagConnectivityFail.result.text,
    );

    fake.behavior.corruptGet = true;
    const diagChecksumFail = await captureErrors(() =>
      apiJson('POST', '/api/documents/storage/r2-diagnostic', { access: admin.access }),
    );
    fake.behavior.corruptGet = false;
    ok(
      '48c. diagnostic catches corrupted download via SHA-256 comparison, returns 502 and cleans up probe',
      diagChecksumFail.result.status === 502 &&
        diagChecksumFail.result.body.ok === false &&
        diagChecksumFail.result.body.steps.checksumComparison.ok === false &&
        diagChecksumFail.result.body.steps.checksumComparison.sha256Matches === false &&
        diagChecksumFail.result.body.steps.delete.ok === true &&
        diagChecksumFail.result.body.steps.absenceVerification.ok === true &&
        prefixCount('checks/') === 0,
      diagChecksumFail.result.text,
    );

    const storedSecretAfter = cfg.R2_SECRET_ACCESS_KEY;
    cfg.R2_SECRET_ACCESS_KEY = '';
    const diagUnconfigured = await apiJson('POST', '/api/documents/storage/r2-diagnostic', { access: admin.access });
    cfg.R2_SECRET_ACCESS_KEY = storedSecretAfter;
    ok(
      '49. admin diagnostic returns 503 when R2 is not configured',
      diagUnconfigured.status === 503 &&
        diagUnconfigured.body.ok === false &&
        diagUnconfigured.body.configured === false &&
        diagUnconfigured.body.steps.initialization.errorCode === 'StorageNotConfigured',
    );

    const pingAfterDiag = await apiRaw('GET', '/api/documents/' + docA._id + '/download', { access: empA.access });
    ok('50. existing documents remain downloadable after all failure/diagnostic scenarios', pingAfterDiag.status === 200 && pingAfterDiag.buffer.equals(pdfA));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
    await mem.stop();
  }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) {
    console.log('Failures:\n - ' + failures.join('\n - '));
    process.exitCode = 1;
  } else {
    process.exitCode = 0;
  }
})().catch((error) => {
  console.error('Unexpected test failure:', error);
  process.exitCode = 1;
});
