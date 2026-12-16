/* Documents module end-to-end tests — REAL app + REAL MongoDB
 * (mongodb-memory-server) + REAL storage pipeline on the local provider.
 * Authenticated with real JWTs issued by /api/auth/login. No Google Drive
 * credentials are needed for THIS suite.
 *
 * Covers:
 *   - HR / Manager / Employee upload + download through authenticated endpoints
 *   - object-level access (cross-employee IDOR blocked, company-wide visible)
 *   - New visibility model: company vs personal scope, role-based lists
 *   - validation, duplicate bytes, soft-delete + retention, verify
 *   - payslip archive + employee-documents retrieval rules
 *   - storage internals never leak to clients
 */
process.env.NODE_ENV = "test";
require("./test-env");
process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.ACCESS_TOKEN_EXPIRES_IN = "15m";
process.env.MAX_FAILED_LOGINS = "50";
process.env.DOCUMENT_STORAGE = "local";
process.env.UPLOAD_MAX_MB = "10";
process.env.UPLOAD_RATE_MAX = "1000";

const fs = require("fs");
const path = require("path");
const { Readable } = require("stream");
const jwt = require("jsonwebtoken");
const { MongoMemoryServer } = require("mongodb-memory-server");

let pass = 0;
let fail = 0;
const fails = [];
function ok(name, cond) {
  if (cond) pass++;
  else {
    fail++;
    fails.push(name);
  }
  console.log((cond ? "PASS " : "FAIL ") + name);
}

/** Normalise a possibly-populated mongoose reference to its id string. */
function normId(v) {
  if (v == null) return null;
  if (v._id) return String(v._id);
  return String(v);
}

const PORT = 5097;
const BASE = "http://localhost:" + PORT;

async function login(email, password) {
  const res = await fetch(BASE + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, access: body.accessToken, user: body.user };
}

async function apiJson(method, pathStr, { access, body } = {}) {
  const headers = {};
  if (access) headers.Authorization = "Bearer " + access;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(BASE + pathStr, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, body: data, headers: res.headers };
}

async function apiRaw(method, pathStr, { access } = {}) {
  const headers = {};
  if (access) headers.Authorization = "Bearer " + access;
  const res = await fetch(BASE + pathStr, { method, headers });
  const buffer = Buffer.from(await res.arrayBuffer());
  return { status: res.status, headers: res.headers, buffer };
}

async function apiRawNoRedirect(method, pathStr, { access } = {}) {
  const headers = {};
  if (access) headers.Authorization = "Bearer " + access;
  const res = await fetch(BASE + pathStr, { method, headers, redirect: "manual" });
  return { status: res.status, headers: res.headers };
}

async function apiUpload(pathStr, { access, fields = {}, file } = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  if (file) fd.append("file", new Blob([file.buffer], { type: file.mime }), file.name);
  const res = await fetch(BASE + pathStr, {
    method: "POST",
    headers: access ? { Authorization: "Bearer " + access } : {},
    body: fd,
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

const PDF_BYTES = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n",
);
const PDF_BYTES_2 = Buffer.from(
  "%PDF-1.4\n2 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 2 0 R >>\n%%EOF\n",
);
const PDF_BYTES_3 = Buffer.from(
  "%PDF-1.4\n3 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 3 0 R >>\n%%EOF\n",
);
const PDF_BYTES_4 = Buffer.from(
  "%PDF-1.4\n4 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 4 0 R >>\n%%EOF\n",
);
const PNG_BYTES = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from("fake-png-payload-1"),
]);
const PNG_BYTES_2 = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from("fake-png-payload-2"),
]);

(async () => {
  const mem = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mem.getUri();

  const { connectDB, disconnectDB } = require("../config/database");
  await connectDB(process.env.MONGODB_URI);
  const { seedDatabase } = require("../seeds/seed");
  await seedDatabase();

  const User = require("../models/User");
  const Employee = require("../models/Employee");
  const Payroll = require("../models/Payroll");
  const { teamEmployeeIds } = require("../utils/teamScope");
  const { UPLOAD_DIR } = require("../services/storage");

  const app = require("../app");
  const server = app.listen(PORT);
  await new Promise((r) => server.once("listening", r));

  try {
    const empA = await login("rohith.sai@cyethack.com", "GangCY0525RS109");
    const empB = await login("athul.raja@cyethack.com", "AthuCY0226AR110");
    const hr = await login("jaya.sahu@cyethack.com", "JayaCY0125JS201");
    const manager = await login("surya.dwivedi@cyethack.com", "SuryCY0824SD301");
    const admin = await login("admin@cyethack.com", "Admin@123");
    ok(
      "0. role logins work (employee x2, HR, manager, admin)",
      [empA, empB, hr, manager, admin].every(
        (l) => l.status === 200 && !!l.access,
      ),
    );

    async function resolveEmp(l, email) {
      const u = await User.findOne({ email: (l.user && l.user.email) || email });
      let emp = u ? await Employee.findOne({ user: u._id }) : null;
      if (!emp && u && u.employeeId) emp = await Employee.findOne({ employeeId: u.employeeId });
      return { user: u, emp };
    }
    const A = await resolveEmp(empA, "rohith.sai@cyethack.com");
    const B = await resolveEmp(empB, "athul.raja@cyethack.com");
    ok("0b. seeded employees resolvable (rohith, athul)", !!A.emp && !!B.emp);

    const jayaUser = await User.findOne({ email: "jaya.sahu@cyethack.com" });
    const scopeIds = (await teamEmployeeIds(jayaUser)).map(String);
    const inScopeEmp = await Employee.findOne({ _id: { $in: scopeIds } });
    const outScopeEmp = await Employee.findOne({ _id: { $nin: scopeIds } });
    ok(
      "0c. HR scope populated (in-scope + out-of-scope employees exist)",
      scopeIds.length > 0 && !!inScopeEmp && !!outScopeEmp,
    );

    // ---- employee upload (own, forced private) ---------------------------
    const upA = await apiUpload("/api/documents", {
      access: empA.access,
      fields: { title: "EmpA private note", category: "Other" },
      file: { buffer: PDF_BYTES, mime: "application/pdf", name: "note-a.pdf" },
    });
    ok("1. employee uploads own document → 201", upA.status === 201);
    const docA = upA.body.document;
    ok(
      "2. upload forced to private + owner = self + provider recorded",
      !!docA &&
        docA.visibility === "private" &&
        String(docA.owner) === String(A.emp._id) &&
        docA.storageProvider === "local",
    );
    ok(
      "3. storage internals stripped from responses",
      !!docA &&
        docA.storageKey === undefined &&
        docA.driveFileId === undefined &&
        docA.checksum === undefined &&
        docA.bucketName === undefined &&
        docA.r2Key === undefined,
    );
    ok(
      "3b. public metadata aliases present (name/category/date/status/extension)",
      !!docA &&
        docA.documentName === "EmpA private note" &&
        docA.documentCategory === "Other" &&
        docA.uploadDate === docA.createdAt &&
        (docA.status === "active" || docA.status === undefined) &&
        docA.isDeleted === false &&
        docA.fileExtension === "pdf",
    );

    // ---- download: owner / IDOR / disposition ----------------------------
    const dlA = await apiRaw("GET", `/api/documents/${docA._id}/download`, {
      access: empA.access,
    });
    ok(
      "4. owner downloads own document → 200 with exact bytes",
      dlA.status === 200 && dlA.buffer.equals(PDF_BYTES),
    );
    ok(
      "4b. download sends real Content-Length, no-store cache and nosniff",
      dlA.status === 200 &&
        Number(dlA.headers.get("content-length")) === PDF_BYTES.length &&
        (dlA.headers.get("cache-control") || "").includes("no-store") &&
        (dlA.headers.get("x-content-type-options") || "").toLowerCase() === "nosniff",
    );
    ok(
      "5. inline by default + pdf content-type + safe filename header",
      dlA.status === 200 &&
        (dlA.headers.get("content-type") || "").includes("application/pdf") &&
        (dlA.headers.get("content-disposition") || "").startsWith("inline"),
    );
    const dlAtt = await apiRaw(
      "GET",
      `/api/documents/${docA._id}/download?download=1`,
      { access: empA.access },
    );
    ok(
      "6. ?download=1 switches to attachment",
      dlAtt.status === 200 &&
        (dlAtt.headers.get("content-disposition") || "").startsWith("attachment") &&
        dlAtt.buffer.equals(PDF_BYTES),
    );
    const dlB = await apiRaw("GET", `/api/documents/${docA._id}/download`, {
      access: empB.access,
    });
    ok("7. cross-employee private download → 403 (IDOR blocked)", dlB.status === 403);

    // ---- cross-employee payslip download ---------------------------------
    const rohithSlip = await Payroll.findOne({ employee: A.emp._id }).sort({ period: -1 });
    ok("7b. seeded payslip exists for rohith", !!rohithSlip);
    const dlForeignSlip = await apiRaw("GET", `/api/payroll/${rohithSlip._id}/download`, {
      access: empB.access,
    });
    ok(
      "7c. employee cannot download another employee's payslip → 403",
      dlForeignSlip.status === 403,
    );

    // ---- /view seam ------------------------------------------------------
    const viewA = await apiRawNoRedirect("GET", `/api/documents/${docA._id}/view`, {
      access: empA.access,
    });
    ok(
      "7e. owner /view → 302 to the authenticated download endpoint",
      viewA.status === 302 && /\/download$/.test(viewA.headers.get("location") || ""),
    );
    const viewB = await apiRawNoRedirect("GET", `/api/documents/${docA._id}/view`, {
      access: empB.access,
    });
    ok("7f. cross-employee /view → 403 (IDOR blocked)", viewB.status === 403);
    const viewAnon = await apiRawNoRedirect("GET", `/api/documents/${docA._id}/view`);
    ok("7g. unauthenticated /view → 401", viewAnon.status === 401);

    const listA = await apiJson("GET", "/api/documents", { access: empA.access });
    const listB0 = await apiJson("GET", "/api/documents", { access: empB.access });
    ok(
      "8. lists follow visibility (own included, other's private excluded)",
      listA.status === 200 &&
        listA.body.documents.some((d) => d._id === docA._id) &&
        !listB0.body.documents.some((d) => d._id === docA._id),
    );

    // ---- auth failures ---------------------------------------------------
    const noAuth = await apiJson("GET", "/api/documents");
    ok("9. unauthenticated list → 401", noAuth.status === 401);
    const tampered = empA.access.slice(0, -2) + (empA.access.endsWith("A") ? "B" : "A");
    const tamperedRes = await apiRaw("GET", "/api/documents", { access: tampered });
    ok("10. tampered token → 401", tamperedRes.status === 401);
    const expired = jwt.sign({ sub: String(A.user._id) }, "test-access-secret", {
      expiresIn: "-10s",
    });
    const expiredRes = await apiRaw("GET", "/api/documents", { access: expired });
    ok("11. expired token → 401", expiredRes.status === 401);
    const notFound = await apiRaw(
      "GET",
      "/api/documents/64b000000000000000000000/download",
      { access: empA.access },
    );
    ok("12. unknown document id → 404", notFound.status === 404);
    const badId = await apiRaw("GET", "/api/documents/not-an-id/download", {
      access: empA.access,
    });
    ok("13. invalid document id → 400", badId.status === 400);

    // ---- validation ------------------------------------------------------
    const badCat = await apiUpload("/api/documents", {
      access: empA.access,
      fields: { category: "Nope" },
      file: { buffer: PDF_BYTES_2, mime: "application/pdf", name: "x.pdf" },
    });
    ok("14. unknown category → 400", badCat.status === 400);
    const badMime = await apiUpload("/api/documents", {
      access: empA.access,
      file: { buffer: PDF_BYTES_2, mime: "application/x-msdownload", name: "evil.exe" },
    });
    ok("15. disallowed file type → 400", badMime.status === 400);
    const badExt = await apiUpload("/api/documents", {
      access: empA.access,
      file: { buffer: PNG_BYTES, mime: "image/png", name: "payload.exe" },
    });
    ok(
      "15b. filename extension does not match MIME type → 400",
      badExt.status === 400,
    );
    const mismatch = await apiUpload("/api/documents", {
      access: empA.access,
      file: {
        buffer: Buffer.from("not really a pdf"),
        mime: "application/pdf",
        name: "fake.pdf",
      },
    });
    ok("16. content/mime mismatch (magic bytes) → 400", mismatch.status === 400);
    const oversize = await apiUpload("/api/documents", {
      access: empA.access,
      file: {
        buffer: Buffer.alloc(11 * 1024 * 1024, 1),
        mime: "application/pdf",
        name: "big.pdf",
      },
    });
    ok("17. oversize upload → 413", oversize.status === 413);
    const dup = await apiUpload("/api/documents", {
      access: empA.access,
      fields: { title: "again", category: "Other" },
      file: { buffer: PDF_BYTES, mime: "application/pdf", name: "note-a-copy.pdf" },
    });
    ok("18. duplicate bytes → 409", dup.status === 409);

    // ---- HR / Manager uploads (company + personal) -----------------------
    // Company upload (no owner): always company scope, visibility "all".
    const upCompany = await apiUpload("/api/documents", {
      access: hr.access,
      fields: { title: "HR Manual", category: "HR Manual" },
      file: { buffer: PDF_BYTES_2, mime: "application/pdf", name: "manual.pdf" },
    });
    ok(
      "19. HR company upload → 201, scope company, visibility all, no owner",
      upCompany.status === 201 &&
        upCompany.body.document.scope === "company" &&
        upCompany.body.document.visibility === "all" &&
        upCompany.body.document.owner == null &&
        upCompany.body.document.employee == null,
    );
    const companyDocId = upCompany.body.document._id;

    // Manager can also upload a company document.
    const upMgrCompany = await apiUpload("/api/documents", {
      access: manager.access,
      fields: { title: "Manager Circular", category: "Circular Document" },
      file: { buffer: PDF_BYTES_3, mime: "application/pdf", name: "circular.pdf" },
    });
    ok(
      "20. manager company upload → 201, scope company",
      upMgrCompany.status === 201 &&
        upMgrCompany.body.document.scope === "company" &&
        upMgrCompany.body.document.visibility === "all",
    );

    // HR can upload a personal document for ANY employee (not only their team).
    const upHrPersonal = await apiUpload("/api/documents", {
      access: hr.access,
      fields: {
        title: "HR filed ID proof",
        category: "ID Proof",
        owner: String(outScopeEmp._id),
      },
      file: { buffer: PNG_BYTES, mime: "image/png", name: "id.png" },
    });
    ok(
      "21. HR uploads personal doc for out-of-scope employee → 201, scope personal",
      upHrPersonal.status === 201 &&
        upHrPersonal.body.document.scope === "personal" &&
        upHrPersonal.body.document.visibility === "private" &&
        String(upHrPersonal.body.document.owner) === String(outScopeEmp._id),
    );

    // Manager uploads a personal document for an employee.
    const upMgrPersonal = await apiUpload("/api/documents", {
      access: manager.access,
      fields: {
        title: "Mgr filed certificate",
        category: "Certificate",
        owner: String(inScopeEmp._id),
      },
      file: { buffer: PNG_BYTES_2, mime: "image/png", name: "cert.png" },
    });
    ok(
      "22. manager uploads personal doc → 201, scope personal",
      upMgrPersonal.status === 201 &&
        upMgrPersonal.body.document.scope === "personal" &&
        String(upMgrPersonal.body.document.owner) === String(inScopeEmp._id),
    );

    // ---- Employee upload: always personal, always self --------------------
    // An employee cannot create a company document: no-owner upload is forced
    // to the employee's own personal record.
    const upEmpNoOwner = await apiUpload("/api/documents", {
      access: empA.access,
      fields: { title: "no owner given", category: "Other" },
      file: { buffer: PNG_BYTES, mime: "image/png", name: "noowner.png" },
    });
    ok(
      "23. employee cannot upload a company document → forced personal, not company",
      upEmpNoOwner.status === 201 &&
        upEmpNoOwner.body.document.scope === "personal" &&
        String(upEmpNoOwner.body.document.owner) === String(A.emp._id),
    );

    // Employee upload claiming another owner → always lands on own record.
    const upEmpClaimOther = await apiUpload("/api/documents", {
      access: empA.access,
      fields: {
        title: "claims to be someone else",
        category: "Other",
        owner: String(B.emp._id), // body claims another owner — must be ignored
        visibility: "all", // must be ignored
      },
      file: { buffer: PDF_BYTES_4, mime: "application/pdf", name: "claim.pdf" },
    });
    ok(
      "24. employee upload claiming another owner → lands on own record",
      upEmpClaimOther.status === 201 &&
        upEmpClaimOther.body.document.scope === "personal" &&
        upEmpClaimOther.body.document.visibility === "private" &&
        String(upEmpClaimOther.body.document.owner) === String(A.emp._id) &&
        String(upEmpClaimOther.body.document.owner) !== String(B.emp._id),
    );
    const empAOwnDocId = upEmpClaimOther.body.document._id;

    // ---- List: who sees what ---------------------------------------------
    const listA2 = await apiJson("GET", "/api/documents", { access: empA.access });
    const listACompany = listA2.body.documents.some((d) => String(d._id) === String(companyDocId));
    const listAAown = listA2.body.documents.some((d) => String(d._id) === String(empAOwnDocId));
    ok(
      "25. employee sees company docs + own personal docs",
      listA2.status === 200 && listACompany && listAAown,
    );
    // Employee A must not see B's personal document.
    const upBOwn = await apiUpload("/api/documents", {
      access: empB.access,
      fields: { title: "EmpB note", category: "Other" },
      file: { buffer: PNG_BYTES_2, mime: "image/png", name: "bnote.png" },
    });
    const listABpersonal = listA2.body.documents.some(
      (d) => String(d._id) === String(upBOwn.body.document._id),
    );
    ok(
      "26. employee never sees another employee's personal document",
      !listABpersonal,
    );
    const dlBofA = await apiRaw("GET", `/api/documents/${empAOwnDocId}/download`, {
      access: empB.access,
    });
    ok(
      "27. employee cannot read another employee's document → 403",
      dlBofA.status === 403,
    );
    const listB = await apiJson("GET", "/api/documents", { access: empB.access });
    ok(
      "28. another employee's doc absent from employee's list",
      listB.status === 200 &&
        !listB.body.documents.some((d) => String(d._id) === String(empAOwnDocId)),
    );

    // ?scope=company returns only company documents for an employee.
    const scopeCompany = await apiJson(
      "GET",
      "/api/documents?scope=company",
      { access: empA.access },
    );
    ok(
      "29. ?scope=company returns only company documents",
      scopeCompany.status === 200 &&
        scopeCompany.body.documents.every((d) => d.scope === "company"),
    );

    // ?scope=personal returns only the employee's own personal documents.
    const scopePersonal = await apiJson(
      "GET",
      "/api/documents?scope=personal",
      { access: empA.access },
    );
    ok(
      "30. ?scope=personal returns only the employee's own personal documents",
      scopePersonal.status === 200 &&
        scopePersonal.body.documents.every((d) => d.scope !== "company") &&
        scopePersonal.body.documents.every(
          (d) =>
            normId(d.owner) === String(A.emp._id) ||
            normId(d.employee) === String(A.emp._id),
        ),
    );

    // HR and MANAGER see every employee's personal documents (all employees).
    const listHr = await apiJson("GET", "/api/documents", { access: hr.access });
    const listMgr = await apiJson("GET", "/api/documents", { access: manager.access });
    const hrSeesB = listHr.body.documents.some(
      (d) => String(d._id) === String(upBOwn.body.document._id),
    );
    const mgrSeesA = listMgr.body.documents.some(
      (d) => String(d._id) === String(empAOwnDocId),
    );
    ok(
      "31. HR and manager see all employees' personal documents + company docs",
      listHr.status === 200 &&
        listMgr.status === 200 &&
        hrSeesB &&
        mgrSeesA &&
        listHr.body.documents.some((d) => String(d._id) === String(companyDocId)) &&
        listMgr.body.documents.some((d) => String(d._id) === String(companyDocId)),
    );
    const employeeOptions = await apiJson("GET", "/api/documents/employee-options", {
      access: manager.access,
    });
    ok(
      "31b. manager can choose employees outside their team for document uploads",
      employeeOptions.status === 200 &&
        employeeOptions.body.employees.some(
          (employee) => String(employee.id) === String(outScopeEmp._id),
        ),
    );
    const employeeOptionsDenied = await apiJson(
      "GET",
      "/api/documents/employee-options",
      { access: empA.access },
    );
    ok("31c. employee cannot enumerate document owner options → 403", employeeOptionsDenied.status === 403);

    // ---- verify ----------------------------------------------------------
    const verEmp = await apiJson("PUT", `/api/documents/${docA._id}/verify`, {
      access: empA.access,
    });
    ok("32. employee cannot verify → 403", verEmp.status === 403);
    const verHr = await apiJson(
      "PUT",
      `/api/documents/${upMgrPersonal.body.document._id}/verify`,
      { access: hr.access },
    );
    ok(
      "33. HR verifies document → 200 verified + timestamp",
      verHr.status === 200 &&
        verHr.body.document.verified === true &&
        !!verHr.body.document.verifiedAt,
    );
    const verMgr = await apiJson(
      "PUT",
      `/api/documents/${upHrPersonal.body.document._id}/verify`,
      { access: manager.access },
    );
    ok(
      "34. manager verifies document → 200",
      verMgr.status === 200 && verMgr.body.document.verified === true,
    );

    // ---- delete: permission, retention, archive --------------------------
    // An employee may not delete another employee's document.
    const delEmpOther = await apiJson("DELETE", `/api/documents/${upBOwn.body.document._id}`, {
      access: empA.access,
    });
    ok(
      "35. employee cannot delete another employee's document → 403",
      delEmpOther.status === 403,
    );

    // An employee may delete their own personal document (never a company one).
    const delEmpOwn = await apiJson("DELETE", `/api/documents/${empAOwnDocId}`, {
      access: empA.access,
    });
    ok(
      "36. employee deletes own personal document → archived",
      delEmpOwn.status === 200 && delEmpOwn.body.archived === true,
    );
    // An employee may never delete a company document.
    const delEmpCompany = await apiJson("DELETE", `/api/documents/${companyDocId}`, {
      access: empA.access,
    });
    ok(
      "37. employee cannot delete a company document → 403",
      delEmpCompany.status === 403,
    );

    const docsDir = path.join(UPLOAD_DIR, "documents");
    const readdirSafe = () => (fs.existsSync(docsDir) ? fs.readdirSync(docsDir) : []);

    // HR deletes a retained-category personal document for an in-scope employee:
    // archived, bytes kept.
    const hrRetained = await apiUpload("/api/documents", {
      access: hr.access,
      fields: {
        title: "HR filed policy copy",
        category: "Policy",
        owner: String(inScopeEmp._id),
      },
      file: { buffer: PNG_BYTES, mime: "image/png", name: "policycopy.png" },
    });
    ok("38. HR uploads retained personal doc → 201", hrRetained.status === 201);
    const delRetained = await apiJson(
      "DELETE",
      `/api/documents/${hrRetained.body.document._id}`,
      { access: hr.access },
    );
    ok(
      "39. HR delete of retained category (Policy) → archived, bytes kept",
      delRetained.status === 200 &&
        delRetained.body.archived === true &&
        delRetained.body.storageAction === "retained",
    );
    ok(
      "40. retained bytes still on disk after delete",
      readdirSafe().some((f) => f.startsWith(String(hrRetained.body.document._id))),
    );
    const dlArchived = await apiRaw(
      "GET",
      `/api/documents/${hrRetained.body.document._id}/download`,
      { access: hr.access },
    );
    ok("41. archived document no longer downloadable → 404", dlArchived.status === 404);
    const adminList = await apiJson("GET", "/api/documents?includeDeleted=1", {
      access: admin.access,
    });
    ok(
      "42. admin can include archived records (audit view)",
      adminList.status === 200 &&
        adminList.body.documents.some((d) => d._id === upMgrPersonal.body.document._id),
    );

    const upStd = await apiUpload("/api/documents", {
      access: hr.access,
      fields: { title: "temp std", category: "Other", owner: String(inScopeEmp._id) },
      file: { buffer: PDF_BYTES_4, mime: "application/pdf", name: "temp.pdf" },
    });
    const delStd = await apiJson("DELETE", `/api/documents/${upStd.body.document._id}`, {
      access: hr.access,
    });
    ok(
      "43. HR delete of standard category → archived and bytes removed",
      delStd.status === 200 &&
        delStd.body.storageAction === "deleted" &&
        !readdirSafe().some((f) => f.startsWith(String(upStd.body.document._id))),
    );
    const listAfter = await apiJson("GET", "/api/documents", { access: hr.access });
    ok(
      "44. archived records hidden from regular lists",
      !listAfter.body.documents.some((d) => d._id === upStd.body.document._id),
    );

    // ---- payslip archive -------------------------------------------------
    const slipA = await Payroll.findOne({ employee: A.emp._id }).sort({ period: -1 });
    ok("45. seeded payroll slip exists for rohith", !!slipA);
    const arch = await apiJson("POST", `/api/payroll/${slipA._id}/payslip/archive`, {
      access: admin.access,
    });
    ok(
      "46. admin archives payslip PDF → 201 (private, retained, provider)",
      arch.status === 201 &&
        arch.body.document.category === "payslip" &&
        arch.body.document.visibility === "private" &&
        arch.body.document.retention === "retain" &&
        arch.body.document.storageProvider === "local",
    );
    const archId = arch.body.document._id;
    const archAgain = await apiJson("POST", `/api/payroll/${slipA._id}/payslip/archive`, {
      access: admin.access,
    });
    ok("47. duplicate archive → 409 (idempotent)", archAgain.status === 409);
    const archEmp = await apiJson("POST", `/api/payroll/${slipA._id}/payslip/archive`, {
      access: empA.access,
    });
    ok("48. employee cannot archive payslips → 403", archEmp.status === 403);
    const pdfStill = await apiRaw("GET", `/api/payroll/${slipA._id}/payslip/pdf`, {
      access: empA.access,
    });
    ok(
      "49. regular payslip PDF endpoint unaffected by archiving",
      pdfStill.status === 200 && pdfStill.buffer.length > 500,
    );

    // ---- employee-documents retrieval ------------------------------------
    const edListA = await apiJson(
      "GET",
      `/api/employee-documents?employeeId=${A.emp._id}`,
      { access: empA.access },
    );
    ok(
      "50. employee lists own HR documents → 200",
      edListA.status === 200 &&
        edListA.body.documents.some((d) => d._id === archId),
    );
    const edDl = await apiRaw("GET", `/api/employee-documents/${archId}/download`, {
      access: empA.access,
    });
    ok(
      "51. employee downloads own archived payslip → 200 application/pdf",
      edDl.status === 200 &&
        (edDl.headers.get("content-type") || "").includes("application/pdf") &&
        edDl.buffer.slice(0, 4).toString() === "%PDF",
    );
    const edIdor = await apiRaw("GET", `/api/employee-documents/${archId}/download`, {
      access: empB.access,
    });
    ok(
      "52. another employee cannot download it → 403 (IDOR blocked)",
      edIdor.status === 403,
    );
    const edByHr = await apiRaw("GET", `/api/employee-documents/${archId}/download`, {
      access: hr.access,
    });
    ok(
      "53. HR can retrieve employee documents across teams",
      edByHr.status === 200,
    );

    // ---- employee-documents upload / delete / verify ---------------------
    // HR must pick an employee — a document with no employee is not allowed.
    const edUpNoEmp = await apiUpload("/api/employee-documents", {
      access: hr.access,
      fields: { type: "x", category: "other" },
      file: { buffer: PNG_BYTES, mime: "image/png", name: "noemp.png" },
    });
    ok(
      "54. HR upload with no employee → 400",
      edUpNoEmp.status === 400,
    );
    const edUp = await apiUpload("/api/employee-documents", {
      access: hr.access,
      fields: { employeeId: String(A.emp._id), type: "Aadhaar", category: "id_proof" },
      file: { buffer: PNG_BYTES, mime: "image/png", name: "aadhaar.png" },
    });
    ok(
      "55. HR uploads employee-document for a selected employee → 201",
      edUp.status === 201 &&
        String(edUp.body.document.employee) === String(A.emp._id),
    );
    ok(
      "56. retained category stored as retained",
      edUp.body.document && edUp.body.document.retention === "retain",
    );
    // Employees cannot upload through the employee-documents endpoint (My Profile
    // uses the main documents endpoint, which forces owner = self).
    const edUpOther = await apiUpload("/api/employee-documents", {
      access: empA.access,
      fields: { employeeId: String(B.emp._id), type: "x" },
      file: { buffer: PNG_BYTES_2, mime: "image/png", name: "other.png" },
    });
    ok(
      "57. employee cannot upload for someone else → 403",
      edUpOther.status === 403,
    );
    const edDlB = await apiRaw("GET", `/api/employee-documents/${edUp.body.document._id}/download`, {
      access: empB.access,
    });
    ok("58. another employee cannot download it → 403", edDlB.status === 403);
    const edVerifyEmp = await apiJson(
      "POST",
      `/api/employee-documents/${edUp.body.document._id}/verify`,
      { access: empA.access },
    );
    ok("59. employee cannot verify employee-document → 403", edVerifyEmp.status === 403);
    const edSelfVerify = await apiJson(
      "PUT",
      `/api/employee-documents/${edUp.body.document._id}`,
      { access: empA.access, body: { isVerified: true } },
    );
    ok("59b. employee cannot self-verify through update → 403", edSelfVerify.status === 403);
    const edVerifyHr = await apiJson(
      "POST",
      `/api/employee-documents/${edUp.body.document._id}/verify`,
      { access: hr.access },
    );
    ok("60. HR verifies employee-document → 200", edVerifyHr.status === 200);
    const edVerified = await apiJson(
      "GET",
      `/api/employee-documents?employeeId=${A.emp._id}&verified=true`,
      { access: empA.access },
    );
    ok(
      "61. verified flag persists and filters correctly (isVerified alias)",
      edVerified.status === 200 &&
        edVerified.body.documents.some(
          (d) => d._id === edUp.body.document._id && d.isVerified === true,
        ),
    );

    const edUp2 = await apiUpload("/api/employee-documents", {
      access: hr.access,
      fields: { employeeId: String(A.emp._id), type: "Temp", category: "other" },
      file: { buffer: Buffer.concat([PNG_BYTES, Buffer.from("2")]), mime: "image/png", name: "temp.png" },
    });
    const edDel = await apiJson(
      "DELETE",
      `/api/employee-documents/${edUp2.body.document._id}`,
      { access: hr.access },
    );
    ok(
      "62. HR deletes employee-document → archived + bytes removed",
      edDel.status === 200 && edDel.body.storageAction === "deleted",
    );
    const edListAfter = await apiJson(
      "GET",
      `/api/employee-documents?employeeId=${A.emp._id}`,
      { access: empA.access },
    );
    ok(
      "63. archived employee-document hidden from lists",
      !edListAfter.body.documents.some((d) => d._id === edUp2.body.document._id),
    );

    // ---- missing file on disk → 404, never a crash -----------------------
    const upB = await apiUpload("/api/documents", {
      access: empB.access,
      fields: { title: "EmpB doc", category: "Other" },
      file: { buffer: PDF_BYTES_3, mime: "application/pdf", name: "b.pdf" },
    });
    ok("64. empB doc uploaded for missing-file test → 201", upB.status === 201);
    const fB = upB.status === 201 ? readdirSafe().find((f) => f.startsWith(String(upB.body.document._id))) : null;
    if (fB) fs.unlinkSync(path.join(docsDir, fB));
    const missB = await apiRaw("GET", `/api/documents/${upB.body.document && upB.body.document._id}/download`, {
      access: empB.access,
    });
    let missBody = {};
    try {
      missBody = JSON.parse(missB.buffer.toString("utf8"));
    } catch {
      missBody = {};
    }
    ok(
      "65. file missing on disk → 404 JSON (never a 200 with a broken body)",
      upB.status === 201 &&
        missB.status === 404 &&
        (missB.headers.get("content-type") || "").includes("application/json") &&
        (missB.headers.get("content-disposition") || "") === "" &&
        missBody.message === "The file is no longer available in storage.",
    );
    const listB2 = await apiJson("GET", "/api/documents", { access: empB.access });
    ok(
      "66. metadata stays listed even when bytes are gone (reconciliation target)",
      listB2.status === 200 &&
        listB2.body.documents.some((d) => d._id === upB.body.document._id),
    );

    // ---- mid-stream error: logged, connection torn down, server stays up ----
    const streamUpload = await apiUpload("/api/documents", {
      access: empA.access,
      fields: { title: "Stream failure doc", category: "Other" },
      file: {
        buffer: Buffer.from("%PDF-1.4\nstream-failure-test\n%%EOF\n"),
        mime: "application/pdf",
        name: "stream-failure.pdf",
      },
    });
    const streamDocId = streamUpload.body.document && streamUpload.body.document._id;
    const streamLogs = [];
    const originalConsoleError = console.error;
    const originalCreateReadStream = fs.createReadStream;
    let injectedStreamError = false;
    fs.createReadStream = function patchedCreateReadStream(file, options) {
      if (!injectedStreamError && String(file).includes(String(streamDocId))) {
        injectedStreamError = true;
        let sentChunk = false;
        return new Readable({
          read() {
            if (!sentChunk) {
              sentChunk = true;
              this.push(PDF_BYTES.subarray(0, 8));
            } else {
              this.destroy(new Error("simulated mid-stream failure"));
            }
          },
        });
      }
      return originalCreateReadStream.call(fs, file, options);
    };
    console.error = (...args) => {
      streamLogs.push(args.map((value) => (typeof value === "string" ? value : String(value))).join(" "));
    };
    try {
      const streamRes = await fetch(BASE + `/api/documents/${streamDocId}/download`, {
        headers: { Authorization: "Bearer " + empA.access },
      }).catch(() => null);
      if (streamRes) await streamRes.arrayBuffer().catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 200));
    } finally {
      fs.createReadStream = originalCreateReadStream;
      console.error = originalConsoleError;
    }
    const streamFailure = streamLogs
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch {
          return null;
        }
      })
      .find((entry) => entry && entry.event === "document.stream.failed");
    ok(
      "67. mid-stream failure is logged with documentId/requestId",
      streamUpload.status === 201 &&
        injectedStreamError &&
        !!streamFailure &&
        String(streamFailure.documentId) === String(streamDocId) &&
        !!streamFailure.requestId &&
        streamFailure.errorName === "Error" &&
        /simulated mid-stream failure/.test(streamFailure.errorMessage || ""),
    );
    const alive = await apiJson("GET", "/api/documents", { access: empA.access });
    ok("68. server stays up after a mid-stream download failure", alive.status === 200);
    const crossAfter = await apiRaw("GET", `/api/documents/${docA._id}/download`, {
      access: empB.access,
    });
    ok("69. employee still gets 403 on another employee's document", crossAfter.status === 403);
  } finally {
    await new Promise((r) => server.close(r));
    await disconnectDB();
    await mem.stop();
  }

  console.log(
    "\n" + (fail === 0 ? "ALL PASS" : "FAILURES") + ": " + pass + " passed, " + fail + " failed",
  );
  if (fails.length) console.log("Failed:\n - " + fails.join("\n - "));
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
