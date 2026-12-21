/* Generic Files API integration tests — REAL Express app + REAL MongoDB
 * (mongodb-memory-server) + real R2 orchestration with a fake AWS SDK transport.
 * No live Cloudflare credentials or network calls are used.
 *
 * Covers:
 *   - authentication required on every /api/files route
 *   - upload validation (missing, type, extension mismatch, magic bytes, 10 MB)
 *   - all five allowed types + metadata persistence + key stripping
 *   - role/team object-level access (Employee / Manager / HR / Admin / Super Admin)
 *   - 5-minute signed open/download links and missing-object checks
 *   - delete authorization, R2 delete failure, and metadata cleanup
 *
 * Run with: node tests/files-api.test.js
 */
'use strict';

process.env.NODE_ENV = 'test';
require('./test-env');
process.env.JWT_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.ACCESS_TOKEN_EXPIRES_IN = '15m';
process.env.MAX_FAILED_LOGINS = '50';
process.env.UPLOAD_RATE_MAX = '1000';
process.env.UPI_RATE_MAX = '1000';
process.env.DOCUMENT_STORAGE = 'cloudflare-r2';
process.env.R2_ACCOUNT_ID = '0123456789abcdef0123456789abcdef';
process.env.R2_ACCESS_KEY_ID = 'test-files-access-key-DO-NOT-LEAK';
process.env.R2_SECRET_ACCESS_KEY = 'test-files-secret-key-DO-NOT-LEAK';
process.env.R2_BUCKET = 'test-files-bucket-do-not-leak';
delete process.env.R2_BUCKET_NAME; // exercise the canonical R2_BUCKET setting
process.env.R2_SIGNED_URL_EXPIRY = '300';

const { MongoMemoryServer } = require('mongodb-memory-server');
const { S3Client } = require('@aws-sdk/client-s3');

const SECRET = process.env.R2_SECRET_ACCESS_KEY;
const ACCESS_KEY = process.env.R2_ACCESS_KEY_ID;
const BUCKET = process.env.R2_BUCKET;

function createFakeS3() {
  const store = new Map();
  const behavior = { failDelete: null, failPut: null };
  const calls = [];

  function commandName(command) {
    return command && command.constructor ? command.constructor.name : 'UnknownCommand';
  }

  function metadataError(name, status) {
    const error = new Error(name);
    error.name = name;
    error.$metadata = { httpStatusCode: status };
    return error;
  }

  const fake = {
    store,
    behavior,
    calls,
    async send(command) {
      const name = commandName(command);
      const input = command.input || {};
      calls.push({ name, input });
      if (name === 'HeadBucketCommand') return {};
      if (name === 'PutObjectCommand') {
        if (behavior.failPut) throw behavior.failPut;
        store.set(input.Key, {
          body: Buffer.from(input.Body),
          contentType: input.ContentType,
          metadata: { ...(input.Metadata || {}) },
        });
        return {};
      }
      if (name === 'HeadObjectCommand') {
        const obj = store.get(input.Key);
        if (!obj) throw metadataError('NotFound', 404);
        return {
          ContentLength: obj.body.length,
          ContentType: obj.contentType,
          Metadata: obj.metadata,
        };
      }
      if (name === 'DeleteObjectCommand') {
        if (behavior.failDelete) throw behavior.failDelete;
        store.delete(input.Key);
        return {};
      }
      throw new Error(`Unexpected S3 command in fake: ${name}`);
    },
  };
  return fake;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
  }
}

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
const JPG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.from('JFIF-test-image'),
  Buffer.from([0xff, 0xd9]),
]);
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('png-test-image'),
]);
const DOCX = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('docx-test')]);
const XLSX = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('xlsx-test')]);

const MIME = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  png: 'image/png',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

(async () => {
  let mem;
  let server;
  let pass = 0;

  try {
    mem = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mem.getUri();

    const mongoose = require('mongoose');
    const { connectDB, disconnectDB } = require('../config/database');
    await connectDB(process.env.MONGODB_URI);
    await require('../seeds/seed').seedDatabase();

    const cfg = require('../config/env');
    const FileRecord = require('../models/File');
    const User = require('../models/User');
    await FileRecord.init();

    assertEqual(cfg.R2_BUCKET, BUCKET, 'config.R2_BUCKET should be set');
    assertEqual(cfg.R2_BUCKET_NAME, BUCKET, 'config.R2_BUCKET_NAME should alias R2_BUCKET');

    const fake = createFakeS3();
    const r2 = require('../services/r2Storage');
    const fakeClient = new S3Client({
      region: cfg.R2_REGION,
      endpoint: cfg.R2_ENDPOINT,
      forcePathStyle: true,
      credentials: { accessKeyId: ACCESS_KEY, secretAccessKey: SECRET },
    });
    fakeClient.send = fake.send.bind(fake);
    r2.__test.setClient(fakeClient);

    const app = require('../app');
    server = await new Promise((resolve, reject) => {
      const started = app.listen(0, () => resolve(started));
      started.once('error', reject);
    });
    const BASE = `http://127.0.0.1:${server.address().port}`;

    async function apiJson(method, path, { token, body } = {}) {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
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

    async function apiUpload(token, { buffer, filename, type } = {}) {
      const form = new FormData();
      if (filename !== undefined) {
        form.append('file', new Blob([buffer], { type }), filename);
      }
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(BASE + '/api/files', { method: 'POST', headers, body: form });
      const text = await res.text();
      let data;
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = text;
      }
      return { status: res.status, body: data, text, headers: res.headers };
    }

    async function login(email, password) {
      const res = await apiJson('POST', '/api/auth/login', { body: { email, password } });
      assertEqual(res.status, 200, `login failed for ${email}: ${res.text}`);
      assert(res.body.accessToken, `login for ${email} did not return an access token`);
      const user = { ...res.body.user };
      if (!user._id && user.id) user._id = user.id;
      return { token: res.body.accessToken, user };
    }

    async function list(token) {
      const res = await apiJson('GET', '/api/files', { token });
      assertEqual(res.status, 200, `GET /api/files failed: ${res.text}`);
      assert(Array.isArray(res.body.files), 'GET /api/files should return a files array');
      return res.body.files;
    }

    function assertNoLeakedFields(bodyOrText, label) {
      const text = typeof bodyOrText === 'string' ? bodyOrText : JSON.stringify(bodyOrText);
      assert(!text.includes(SECRET), `${label} leaked the R2 secret access key`);
      assert(!text.includes(ACCESS_KEY), `${label} leaked the R2 access key id`);
      assert(!text.includes(BUCKET), `${label} leaked the R2 bucket name`);
    }

    function step(name) {
      pass += 1;
      console.log(`  ok ${pass} - ${name}`);
    }

    const empA = await login('rohith.sai@cyethack.com', 'GangCY0525RS109');
    const empB = await login('athul.raja@cyethack.com', 'AthuCY0226AR110');
    const manager = await login('surya.dwivedi@cyethack.com', 'SuryCY0824SD301');
    const hr = await login('jaya.sahu@cyethack.com', 'JayaCY0125JS201');
    const admin = await login('admin@cyethack.com', 'Admin@123');
    const superAdmin = await login('superadmin@cyethack.com', 'Admin@123');
    step('seeded logins for employee, manager, HR, admin and super admin');

    /* ---------- authentication ---------- */
    const fakeId = new mongoose.Types.ObjectId().toString();
    assertEqual((await apiJson('GET', '/api/files')).status, 401, 'GET /api/files must require login');
    assertEqual((await apiUpload(null, { buffer: PDF, filename: 'x.pdf', type: MIME.pdf })).status, 401, 'POST /api/files must require login');
    assertEqual((await apiJson('GET', `/api/files/${fakeId}/open-link`)).status, 401, 'open-link must require login');
    assertEqual((await apiJson('GET', `/api/files/${fakeId}/download-link`)).status, 401, 'download-link must require login');
    assertEqual((await apiJson('DELETE', `/api/files/${fakeId}`)).status, 401, 'DELETE /api/files/:id must require login');
    step('all file routes reject unauthenticated requests with 401');

    /* ---------- initial empty list ---------- */
    assertEqual((await list(empA.token)).length, 0, 'fresh register should be empty for employee');
    assertEqual((await list(admin.token)).length, 0, 'fresh register should be empty for admin');
    step('fresh register starts empty');

    /* ---------- upload validation ---------- */
    const missing = await apiUpload(empA.token, {});
    assertEqual(missing.status, 400, 'upload without a file should be 400');
    const missingFile = await apiUpload(empA.token, { buffer: PDF, filename: undefined, type: MIME.pdf });
    assertEqual(missingFile.status, 400, 'multipart upload without "file" should be 400');
    // The helper skips append when filename is undefined, so both are missing-field checks.
    void missingFile;

    const rejectedCases = [
      { buffer: Buffer.from('plain text'), filename: 'notes.txt', type: 'text/plain', label: 'text file' },
      { buffer: PNG, filename: 'photo.gif', type: 'image/png', label: 'disallowed extension' },
      { buffer: Buffer.from('not a pdf'), filename: 'fake.pdf', type: MIME.pdf, label: 'spoofed magic bytes' },
      { buffer: PDF, filename: 'mismatch.pdf.txt', type: MIME.pdf, label: 'extension/MIME mismatch' },
      { buffer: PDF, filename: 'renamed.png', type: MIME.pdf, label: 'PDF MIME with PNG extension' },
    ];
    for (const item of rejectedCases) {
      const res = await apiUpload(empA.token, item);
      assertEqual(res.status, 400, `${item.label} should be rejected with 400`);
      assertNoLeakedFields(res.text, `${item.label} error`);
    }

    const huge = Buffer.alloc(10 * 1024 * 1024 + 1);
    huge.write('%PDF-1.4', 0);
    const tooLarge = await apiUpload(empA.token, { buffer: huge, filename: 'too-big.pdf', type: MIME.pdf });
    assertEqual(tooLarge.status, 413, 'file larger than 10 MB should be 413');
    assert(/10\s*MB/i.test(String(tooLarge.body.message || tooLarge.text)), '413 should mention the 10 MB limit');
    assertEqual(await FileRecord.countDocuments(), 0, 'rejected uploads must not create metadata rows');
    assertEqual(fake.store.size, 0, 'rejected uploads must not store objects in R2');
    step('upload validation rejects missing, disallowed, spoofed, mismatched and >10 MB files');

    /* ---------- valid uploads of all five types ---------- */
    const uploadSpecs = [
      { key: 'pdf', buffer: PDF, filename: 'policy.pdf', type: MIME.pdf },
      { key: 'jpg', buffer: JPG, filename: 'photo.jpg', type: MIME.jpg },
      { key: 'png', buffer: PNG, filename: 'diagram.png', type: MIME.png },
      { key: 'docx', buffer: DOCX, filename: 'handbook.docx', type: MIME.docx },
      { key: 'xlsx', buffer: XLSX, filename: 'sheet.xlsx', type: MIME.xlsx },
    ];
    const aFiles = {};
    for (const spec of uploadSpecs) {
      const res = await apiUpload(empA.token, spec);
      assertEqual(res.status, 201, `${spec.filename} upload failed: ${res.text}`);
      const file = res.body.file;
      assert(file && file.id, `${spec.filename} response missing file.id`);
      assertEqual(file.originalName, spec.filename, `${spec.filename} originalName`);
      assertEqual(file.type, spec.type, `${spec.filename} type`);
      assertEqual(file.size, spec.buffer.length, `${spec.filename} size`);
      assertEqual(file.uploadedBy.id, String(empA.user._id), `${spec.filename} uploader id`);
      assert(file.uploadedBy.name && file.uploadedBy.email, `${spec.filename} uploader summary`);
      assertEqual(file.canDelete, true, `${spec.filename} canDelete`);
      assert(typeof file.createdAt === 'string' && !Number.isNaN(Date.parse(file.createdAt)), `${spec.filename} createdAt`);
      assert(!Object.prototype.hasOwnProperty.call(file, 'key'), `${spec.filename} response must not expose key`);
      assert(!Object.prototype.hasOwnProperty.call(file, 'storageKey'), `${spec.filename} response must not expose storageKey`);
      assertNoLeakedFields(res.body, `${spec.filename} response`);
      aFiles[spec.key] = { ...file, buffer: spec.buffer };

      const stored = await FileRecord.findById(file.id);
      assert(stored, `${spec.filename} metadata row must exist`);
      assert(/^hrm\/files\/[0-9a-f-]{36}$/.test(stored.key), `${spec.filename} key should use the hrm/files prefix`);
      assertEqual(stored.originalName, spec.filename, `${spec.filename} DB originalName`);
      assertEqual(stored.type, spec.type, `${spec.filename} DB type`);
      assertEqual(stored.size, spec.buffer.length, `${spec.filename} DB size`);
      assertEqual(String(stored.uploadedBy), String(empA.user._id), `${spec.filename} DB uploadedBy`);
      assert(stored.createdAt instanceof Date, `${spec.filename} DB createdAt`);

      const object = fake.store.get(stored.key);
      assert(object, `${spec.filename} bytes must be stored in R2`);
      assert(object.body.equals(spec.buffer), `${spec.filename} stored bytes must match the upload`);
      assertEqual(object.contentType, spec.type, `${spec.filename} stored ContentType`);
      assertEqual(object.metadata.originalname, spec.filename, `${spec.filename} stored originalname metadata`);

      const json = stored.toJSON();
      assert(!Object.prototype.hasOwnProperty.call(json, 'key'), 'File.toJSON must strip the storage key');
      assert(!Object.prototype.hasOwnProperty.call(json, '__v'), 'File.toJSON must strip __v');
    }
    assertEqual(await FileRecord.countDocuments(), 5, 'five metadata rows should exist');
    assertEqual(fake.store.size, 5, 'five objects should be stored in R2');
    step('all five allowed file types upload and persist bytes + metadata without leaking keys');

    /* ---------- listing and role/team scoping ---------- */
    const aList = await list(empA.token);
    assertEqual(aList.length, 5, 'employee should list all own uploads');
    assert(aList.every((file) => file.uploadedBy.id === String(empA.user._id)), 'employee list should only contain own uploads');
    assertNoLeakedFields(aList, 'GET /api/files list');
    assert(aList.every((file) => !Object.prototype.hasOwnProperty.call(file, 'key')), 'list rows must not include key');
    assertEqual((await list(empB.token)).length, 0, 'employee B should not see employee A uploads');
    assertEqual((await list(manager.token)).length, 5, 'manager should see direct report uploads');
    assertEqual((await list(hr.token)).length, 5, 'HR should see all uploads');
    assertEqual((await list(admin.token)).length, 5, 'Admin should see all uploads');
    assertEqual((await list(superAdmin.token)).length, 5, 'Super Admin should see all uploads');
    step('list is scoped by role/team (employee, manager, HR, admin, super admin)');

    /* ---------- object-level access blocks ---------- */
    const deniedOpen = await apiJson('GET', `/api/files/${aFiles.pdf.id}/open-link`, { token: empB.token });
    assertEqual(deniedOpen.status, 403, 'employee B must not open employee A file');
    const deniedDownload = await apiJson('GET', `/api/files/${aFiles.pdf.id}/download-link`, { token: empB.token });
    assertEqual(deniedDownload.status, 403, 'employee B must not download employee A file');
    const deniedDelete = await apiJson('DELETE', `/api/files/${aFiles.pdf.id}`, { token: empB.token });
    assertEqual(deniedDelete.status, 403, 'employee B must not delete employee A file');
    assertNoLeakedFields(deniedOpen.text, '403 open-link response');
    assert(await FileRecord.findById(aFiles.pdf.id), 'forbidden delete must not remove metadata');
    assert(
      fake.store.has((await FileRecord.findById(aFiles.pdf.id)).key),
      'forbidden delete must not remove the R2 object',
    );
    step('cross-user open/download/delete are rejected with 403 and leave data intact');

    /* ---------- manager & HR own uploads and scoping ---------- */
    const managerUpload = await apiUpload(manager.token, {
      buffer: PDF,
      filename: 'manager-plan.pdf',
      type: MIME.pdf,
    });
    assertEqual(managerUpload.status, 201, `manager upload failed: ${managerUpload.text}`);
    const managerFile = managerUpload.body.file;
    assertEqual(managerFile.uploadedBy.id, String(manager.user._id), 'manager upload uploader');

    assertEqual((await list(manager.token)).length, 6, 'manager should see own + team uploads');
    assertEqual((await list(empA.token)).length, 5, 'employee A must not see manager upload');

    const managerOpen = await apiJson('GET', `/api/files/${aFiles.pdf.id}/open-link`, { token: manager.token });
    assertEqual(managerOpen.status, 200, 'manager should open direct report file');
    const empOpenManager = await apiJson('GET', `/api/files/${managerFile.id}/open-link`, { token: empA.token });
    assertEqual(empOpenManager.status, 403, 'employee must not access manager own upload');
    const empDeleteManager = await apiJson('DELETE', `/api/files/${managerFile.id}`, { token: empA.token });
    assertEqual(empDeleteManager.status, 403, 'employee must not delete manager upload');

    const hrUpload = await apiUpload(hr.token, {
      buffer: DOCX,
      filename: 'hr-letter.docx',
      type: MIME.docx,
    });
    assertEqual(hrUpload.status, 201, `HR upload failed: ${hrUpload.text}`);
    const hrFile = hrUpload.body.file;

    assertEqual((await list(hr.token)).length, 7, 'HR should see every upload');
    assertEqual((await list(admin.token)).length, 7, 'Admin should see every upload');
    assertEqual((await list(superAdmin.token)).length, 7, 'Super Admin should see every upload');
    assertEqual((await list(manager.token)).length, 6, 'manager must not see HR upload outside team');
    assertEqual((await list(empA.token)).length, 5, 'employee A must not see HR or manager uploads');

    const managerOpenHr = await apiJson('GET', `/api/files/${hrFile.id}/open-link`, { token: manager.token });
    assertEqual(managerOpenHr.status, 403, 'manager must not open HR file outside team');
    const hrOpenManager = await apiJson('GET', `/api/files/${managerFile.id}/download-link`, { token: hr.token });
    assertEqual(hrOpenManager.status, 200, 'HR should access any file');
    const adminOpenHr = await apiJson('GET', `/api/files/${hrFile.id}/open-link`, { token: admin.token });
    assertEqual(adminOpenHr.status, 200, 'Admin should access any file');
    const superOpenHr = await apiJson('GET', `/api/files/${hrFile.id}/download-link`, { token: superAdmin.token });
    assertEqual(superOpenHr.status, 200, 'Super Admin should access any file');
    step('manager sees own + team only; HR/Admin/Super Admin see all');

    /* ---------- signed links: 5-minute expiry, disposition, no secrets ---------- */
    assert(!managerOpen.body.url.includes(SECRET), 'signed URL must not include the R2 secret');
    assert(!JSON.stringify(managerOpen.body).includes(SECRET), 'open-link body must not include the R2 secret');
    assert(!Object.prototype.hasOwnProperty.call(managerOpen.body, 'key'), 'open-link body must not include key');

    const openPdf = await apiJson('GET', `/api/files/${aFiles.pdf.id}/open-link`, { token: empA.token });
    assertEqual(openPdf.status, 200, `pdf open-link failed: ${openPdf.text}`);
    assertEqual(openPdf.body.expiresIn, 300, 'open-link should expire in 300 seconds');
    assertEqual(openPdf.body.disposition, 'inline', 'open-link disposition should be inline');
    assertEqual(openPdf.body.filename, 'policy.pdf', 'open-link should echo filename');
    assertEqual(openPdf.body.type, MIME.pdf, 'open-link should echo contentType');
    assertEqual(openPdf.body.size, PDF.length, 'open-link should echo size');
    assertEqual(openPdf.headers.get('cache-control'), 'private, no-store', 'open-link must not be cached');
    assertNoLeakedFields({ ...openPdf.body, url: undefined }, 'open-link metadata');

    const openUrl = new URL(openPdf.body.url);
    assertEqual(openUrl.protocol, 'https:', 'signed URL should use HTTPS');
    assertEqual(openUrl.searchParams.get('X-Amz-Expires'), '300', 'signed URL should carry X-Amz-Expires=300');
    assert(openUrl.searchParams.get('X-Amz-Signature'), 'signed URL should carry a signature');
    assert(
      String(openUrl.searchParams.get('response-content-disposition') || '').startsWith('inline'),
      'open-link signed URL should request inline disposition',
    );
    assertEqual(openUrl.searchParams.get('response-content-type'), MIME.pdf, 'open-link signed URL content type');
    assert(openUrl.pathname.includes('/hrm/files/'), 'signed URL should target the hrm/files object key');

    const downloadDocx = await apiJson('GET', `/api/files/${aFiles.docx.id}/download-link`, { token: empA.token });
    assertEqual(downloadDocx.status, 200, `docx download-link failed: ${downloadDocx.text}`);
    assertEqual(downloadDocx.body.expiresIn, 300, 'download-link should expire in 300 seconds');
    assertEqual(downloadDocx.body.disposition, 'attachment', 'download-link disposition should be attachment');
    assertNoLeakedFields({ ...downloadDocx.body, url: undefined }, 'download-link metadata');
    assert(!downloadDocx.body.url.includes(SECRET), 'download signed URL must not include the R2 secret');
    const downloadUrl = new URL(downloadDocx.body.url);
    assertEqual(downloadUrl.searchParams.get('X-Amz-Expires'), '300', 'download URL should expire in 300 seconds');
    assert(
      String(downloadUrl.searchParams.get('response-content-disposition') || '').startsWith('attachment'),
      'download-link signed URL should request attachment disposition',
    );
    step('open/download links are signed for 300 seconds with correct dispositions and no secret leakage');

    /* ---------- link when R2 object is missing ---------- */
    const pngRow = await FileRecord.findById(aFiles.png.id);
    fake.store.delete(pngRow.key);
    const missingOpen = await apiJson('GET', `/api/files/${aFiles.png.id}/open-link`, { token: empA.token });
    assertEqual(missingOpen.status, 404, 'open-link should return 404 when R2 object is missing');
    const missingDownload = await apiJson('GET', `/api/files/${aFiles.png.id}/download-link`, { token: empA.token });
    assertEqual(missingDownload.status, 404, 'download-link should return 404 when R2 object is missing');
    const missingJson = await apiJson('GET', `/api/files/${fakeId}/open-link`, { token: empA.token });
    assertEqual(missingJson.status, 404, 'unknown file id should return 404');
    step('open/download links refuse missing R2 objects and unknown ids with 404');

    /* ---------- delete scoping and flow ---------- */
    const missingPngDelete = await apiJson('DELETE', `/api/files/${aFiles.png.id}`, { token: empA.token });
    assertEqual(missingPngDelete.status, 200, `deleting file with absent R2 object should succeed: ${missingPngDelete.text}`);
    assertEqual(missingPngDelete.body.ok, true, 'delete response ok');
    assertEqual(missingPngDelete.body.storageRemoved, true, 'delete response storageRemoved');
    assert(!(await FileRecord.findById(aFiles.png.id)), 'delete should remove metadata');

    const managerDeleteTeam = await apiJson('DELETE', `/api/files/${aFiles.docx.id}`, { token: manager.token });
    assertEqual(managerDeleteTeam.status, 200, `manager deleting team file failed: ${managerDeleteTeam.text}`);
    assertEqual(await FileRecord.countDocuments(), 5, 'metadata count after two deletes');
    assertEqual(fake.store.size, 5, 'R2 object count after two deletes (PNG was already removed manually)');

    const selfDelete = await apiJson('DELETE', `/api/files/${aFiles.jpg.id}`, { token: empA.token });
    assertEqual(selfDelete.status, 200, 'employee self-delete should succeed');
    assert(!(await FileRecord.findById(aFiles.jpg.id)), 'self-deleted metadata row should be gone');

    const afterDeletes = await list(empA.token);
    assertEqual(afterDeletes.length, 2, 'employee should have two files left');
    assert(afterDeletes.every((file) => file.id !== aFiles.png.id && file.id !== aFiles.docx.id && file.id !== aFiles.jpg.id), 'deleted files must disappear from list');
    assertEqual((await list(manager.token)).length, 3, 'manager should see own + remaining team files');
    assertEqual((await list(hr.token)).length, 4, 'HR should see all remaining files');

    const empDeleteHr = await apiJson('DELETE', `/api/files/${hrFile.id}`, { token: empA.token });
    assertEqual(empDeleteHr.status, 403, 'employee must not delete HR file');
    const managerDeleteHr = await apiJson('DELETE', `/api/files/${hrFile.id}`, { token: manager.token });
    assertEqual(managerDeleteHr.status, 403, 'manager must not delete HR file outside team');
    assert(await FileRecord.findById(hrFile.id), 'forbidden deletes must keep HR file');

    const adminDeleteHr = await apiJson('DELETE', `/api/files/${hrFile.id}`, { token: admin.token });
    assertEqual(adminDeleteHr.status, 200, 'Admin should be able to delete any file');
    assert(!(await FileRecord.findById(hrFile.id)), 'Admin delete should remove metadata');

    const deletedOpen = await apiJson('GET', `/api/files/${aFiles.jpg.id}/open-link`, { token: empA.token });
    assertEqual(deletedOpen.status, 404, 'open-link for deleted file should be 404');
    const deletedAgain = await apiJson('DELETE', `/api/files/${aFiles.jpg.id}`, { token: empA.token });
    assertEqual(deletedAgain.status, 404, 'second delete should be 404');
    step('delete enforces scope, removes R2 object + metadata, and returns 404 afterwards');

    /* ---------- storage delete failure preserves metadata ---------- */
    const failError = new Error('Simulated R2 AccessDenied');
    failError.name = 'AccessDenied';
    failError.$metadata = { httpStatusCode: 403 };
    fake.behavior.failDelete = failError;
    const failedDelete = await apiJson('DELETE', `/api/files/${aFiles.xlsx.id}`, { token: empA.token });
    assertEqual(failedDelete.status, 502, 'R2 delete failure should surface as 502');
    assertNoLeakedFields(failedDelete.text, '502 delete failure response');
    assert(await FileRecord.findById(aFiles.xlsx.id), 'failed R2 delete must keep metadata for retry');
    const xlsxRow = await FileRecord.findById(aFiles.xlsx.id);
    assert(fake.store.has(xlsxRow.key), 'failed R2 delete must keep the object');
    fake.behavior.failDelete = null;
    assertEqual((await list(empA.token)).length, 2, 'failed delete should not change the visible list');
    step('R2 delete failure returns a safe 502 and leaves metadata/object for retry');

    /* ---------- final role counts ---------- */
    // Remaining: Rohith PDF + XLSX (2), Surya PDF (1) = 3.
    assertEqual((await list(empA.token)).length, 2, 'final employee A count');
    assertEqual((await list(empB.token)).length, 0, 'final employee B count');
    assertEqual((await list(manager.token)).length, 3, 'final manager count');
    assertEqual((await list(hr.token)).length, 3, 'final HR count');
    assertEqual((await list(admin.token)).length, 3, 'final admin count');
    assertEqual((await list(superAdmin.token)).length, 3, 'final super admin count');
    assertEqual(await FileRecord.countDocuments(), 3, 'final metadata count');
    assertEqual(fake.store.size, 3, 'final R2 object count');
    step('final lists and storage counts match after all operations');

    await disconnectDB();
    console.log(`\nFiles API integration tests passed (${pass} groups).`);
  } catch (error) {
    console.error('\nFiles API integration test FAILED:', error && error.stack ? error.stack : error);
    process.exitCode = 1;
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mem) {
      await mem.stop();
    }
    process.exit(process.exitCode || 0);
  }
})();
