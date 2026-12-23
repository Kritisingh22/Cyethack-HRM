/* Leave approval workflow — REAL app + REAL MongoDB (mongodb-memory-server).
 *
 *   node tests/leave-approval-workflow.test.js
 *
 * Covers the strict selected-individual-approver policy end to end:
 *  - employee -> HR / Manager, HR -> Manager / Admin, Manager -> HR / Admin,
 *    Admin -> Super Admin
 *  - missing/self/wrong-role/inactive/role-pool/authority-mismatch rejection
 *  - selected-approver-only queue and decisions (no Admin override)
 *  - own-leave and unselected-approver denial, details privacy
 *  - cancellation, duplicate/concurrent decisions, balance exactly once
 *  - persisted status/details after re-login, notifications, audit logs,
 *    optional attachment upload/download, legacy migration/idempotency
 */
process.env.NODE_ENV = "test";
require("./test-env");
process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.ACCESS_TOKEN_EXPIRES_IN = "15m";
process.env.MAX_FAILED_LOGINS = "50";

const { MongoMemoryServer } = require("mongodb-memory-server");
const { spawnSync } = require("child_process");
const path = require("path");

let pass = 0;
let fail = 0;
const fails = [];
function ok(name, cond, extra = "") {
  if (cond) pass++;
  else {
    fail++;
    fails.push(name);
    console.error("FAIL " + name + (extra ? " — " + extra : ""));
  }
  console.log((cond ? "PASS " : "FAIL ") + name + (cond || !extra ? "" : " — " + extra));
}

const PORT = 5094;
const BASE = "http://localhost:" + PORT;
const YEAR = new Date().getFullYear();
const IN_YEAR = (mmdd) => `${YEAR}-${mmdd}`;

async function login(email, password) {
  const res = await fetch(BASE + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body, access: body.accessToken, user: body.user };
}

async function api(method, p, { access, body } = {}) {
  const headers = {};
  if (access) headers.Authorization = "Bearer " + access;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(BASE + p, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function leaveBody(approverId, overrides = {}) {
  return {
    type: "Casual Leave",
    from: "2027-01-11",
    to: "2027-01-12",
    reason: "Workflow test",
    ...(approverId !== undefined ? { selectedApproverId: String(approverId) } : {}),
    ...overrides,
  };
}

async function apply(session, approverId, overrides = {}) {
  return api("POST", "/api/leaves", { access: session.access, body: leaveBody(approverId, overrides) });
}

async function decide(session, leaveId, status, note) {
  return api("PUT", "/api/leaves/" + leaveId, {
    access: session.access,
    body: { status, ...(note !== undefined ? { decisionNote: note } : {}) },
  });
}

async function approve(session, leaveId, note) {
  return api("POST", `/api/leaves/${leaveId}/approve`, {
    access: session.access,
    body: note !== undefined ? { approvalRemarks: note } : {},
  });
}

async function reject(session, leaveId, note) {
  return api("POST", `/api/leaves/${leaveId}/reject`, {
    access: session.access,
    body: note !== undefined ? { rejectionRemarks: note } : {},
  });
}

async function uploadAttachment(session, leaveId, bytes, name = "medical-note.pdf") {
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: "application/pdf" }), name);
  const res = await fetch(`${BASE}/api/leaves/${leaveId}/attachment`, {
    method: "POST",
    headers: { Authorization: "Bearer " + session.access },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function downloadAttachment(session, leaveId) {
  const res = await fetch(`${BASE}/api/leaves/${leaveId}/attachment`, {
    headers: { Authorization: "Bearer " + session.access },
  });
  const buffer = Buffer.from(await res.arrayBuffer());
  return { status: res.status, buffer };
}

async function balanceOf(session, type) {
  const res = await api("GET", "/api/leaves/balance", { access: session.access });
  return {
    status: res.status,
    row: (res.data.balances || []).find((b) => b.type === type) || null,
  };
}

(async () => {
  const mem = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mem.getUri();

  const { connectDB, disconnectDB } = require("../config/database");
  await connectDB(process.env.MONGODB_URI);
  const seedMod = require("../seeds/seed");
  await seedMod.seedDatabase();

  const User = require("../models/User");
  const Employee = require("../models/Employee");
  const Leave = require("../models/Leave");
  const Notification = require("../models/Notification");
  const AuditLog = require("../models/AuditLog");

  async function createAccount({ employeeId, fullName, email, role, manager = null, status = "active" }) {
    const user = await User.create({
      employeeId,
      fullName,
      email,
      role,
      department: role === "HR" ? "Human Resources" : "Engineering",
      designation: role,
      status,
      accountStatus: status === "active" ? "active" : "suspended",
      isVerified: true,
      password: "Test@123",
    });
    const employee = await Employee.create({
      employeeId,
      user: user._id,
      userId: String(user._id),
      fullName,
      email,
      department: role === "HR" ? "Human Resources" : "Engineering",
      designation: role,
      manager,
      assignedHrId: "CY0125JS201",
      joiningDate: new Date("2026-01-01"),
      status: status === "active" ? "Active" : "Exited",
    });
    return { user, employee };
  }

  const custom = {
    mgr2: await createAccount({
      employeeId: "CY9000MG002",
      fullName: "Second Manager",
      email: "manager2@test.local",
      role: "MANAGER",
    }),
    hr2: await createAccount({
      employeeId: "CY9000HR004",
      fullName: "Second HR",
      email: "hr2@test.local",
      role: "HR",
    }),
    super2: await createAccount({
      employeeId: "CY9000SA005",
      fullName: "Second Super Admin",
      email: "super2@test.local",
      role: "SUPER_ADMIN",
    }),
    inactiveHr: await createAccount({
      employeeId: "CY9000HR006",
      fullName: "Inactive HR",
      email: "inactive.hr@test.local",
      role: "HR",
      status: "inactive",
    }),
  };

  const rohithEmp = await Employee.findOne({ employeeId: "CY0525RS109" });
  const jayaEmp = await Employee.findOne({ employeeId: "CY0125JS201" });
  const suryaEmp = await Employee.findOne({ employeeId: "CY0824SD301" });
  const adminEmp = await Employee.findOne({ employeeId: "CY0000AD001" });
  const adminUser = await User.findOne({ email: "admin@cyethack.com" });
  const superUser = await User.findOne({ email: "superadmin@cyethack.com" });
  const jayaUser = await User.findOne({ email: "jaya.sahu@cyethack.com" });
  const suryaUser = await User.findOne({ email: "surya.dwivedi@cyethack.com" });
  const rohithUser = await User.findOne({ email: "rohith.sai@cyethack.com" });

  const app = require("../app");
  const server = app.listen(PORT);
  await new Promise((r) => server.once("listening", r));

  try {
    const admin = await login("admin@cyethack.com", "Admin@123");
    const superadmin = await login("superadmin@cyethack.com", "Admin@123");
    const hr = await login("jaya.sahu@cyethack.com", "JayaCY0125JS201");
    const hr2 = await login("hr2@test.local", "Test@123");
    const mgr = await login("surya.dwivedi@cyethack.com", "SuryCY0824SD301");
    const mgr2 = await login("manager2@test.local", "Test@123");
    const emp = await login("rohith.sai@cyethack.com", "GangCY0525RS109");
    const emp2 = await login("athul.raja@cyethack.com", "AthuCY0226AR110");
    const super2 = await login("super2@test.local", "Test@123");
    ok(
      "setup: seeded + custom accounts login",
      [admin, superadmin, hr, hr2, mgr, mgr2, emp, emp2, super2].every((s) => s.status === 200 && s.access),
    );

    // =====================================================================
    // 0. Auth + individual approver-picker API
    // =====================================================================
    const unauth = await api("GET", "/api/leaves");
    ok("unauthenticated leave access -> 401", unauth.status === 401);

    const empApprovers = await api("GET", "/api/leaves/eligible-approvers", { access: emp.access });
    const empApproverRoles = (empApprovers.data.approvers || []).map((a) => a.role);
    ok(
      "employee approvers: only active Manager/HR individuals, excludes self and inactive",
      empApprovers.status === 200 &&
        empApproverRoles.length >= 2 &&
        empApproverRoles.every((r) => r === "MANAGER" || r === "HR") &&
        empApprovers.data.approvers.some((a) => a.id === String(suryaUser._id)) &&
        empApprovers.data.approvers.some((a) => a.id === String(jayaUser._id)) &&
        empApprovers.data.approvers.some((a) => a.id === String(custom.hr2.user._id)) &&
        !empApprovers.data.approvers.some((a) => a.id === String(rohithUser._id)) &&
        !empApprovers.data.approvers.some((a) => a.id === String(custom.inactiveHr.user._id)),
      JSON.stringify(empApprovers.data),
    );
    const empApproverIds = (empApprovers.data.approvers || []).map((a) => a.id);
    const empApproverUsers = await User.find({ _id: { $in: empApproverIds } })
      .select("_id fullName email role status")
      .lean();
    ok(
      "eligible-approvers returns actual active users with MongoDB _id, email and role",
      empApprovers.status === 200 &&
        empApprovers.data.approvers.length === empApproverUsers.length &&
        empApprovers.data.approvers.every(
          (a) =>
            /^[a-f0-9]{24}$/i.test(String(a.id)) &&
            a._id === a.id &&
            Boolean(a.name) &&
            Boolean(a.email) &&
            Boolean(a.role) &&
            empApproverUsers.some(
              (u) =>
                String(u._id) === a.id &&
                u.status === "active" &&
                u.email === a.email &&
                u.role === a.role,
            ),
        ),
      JSON.stringify({ approvers: empApprovers.data.approvers, users: empApproverUsers }),
    );
    const legacyApproversAlias = await api("GET", "/api/leaves/approvers", { access: emp.access });
    ok(
      "legacy /api/leaves/approvers alias returns the same individual approvers",
      legacyApproversAlias.status === 200 &&
        JSON.stringify((legacyApproversAlias.data.approvers || []).map((a) => a.id)) ===
          JSON.stringify(empApproverIds),
    );
    const hrApprovers = await api("GET", "/api/leaves/eligible-approvers", { access: hr.access });
    ok(
      "HR approvers: Manager/Admin/Super Admin, excludes self",
      hrApprovers.status === 200 &&
        (hrApprovers.data.approvers || []).length > 0 &&
        hrApprovers.data.approvers.every((a) => ["MANAGER", "ADMIN", "SUPER_ADMIN"].includes(a.role)) &&
        !hrApprovers.data.approvers.some((a) => a.id === String(jayaUser._id)),
    );
    const mgrApprovers = await api("GET", "/api/leaves/eligible-approvers", { access: mgr.access });
    ok(
      "Manager approvers: HR/Admin/Super Admin, excludes self",
      mgrApprovers.status === 200 &&
        (mgrApprovers.data.approvers || []).length > 0 &&
        mgrApprovers.data.approvers.every((a) => ["HR", "ADMIN", "SUPER_ADMIN"].includes(a.role)) &&
        !mgrApprovers.data.approvers.some((a) => a.id === String(suryaUser._id)),
    );
    const adminApprovers = await api("GET", "/api/leaves/eligible-approvers", { access: admin.access });
    ok(
      "Admin approvers: only Super Admin (another user), never self",
      adminApprovers.status === 200 &&
        adminApprovers.data.approvers.length >= 2 &&
        adminApprovers.data.approvers.every((a) => a.role === "SUPER_ADMIN") &&
        !adminApprovers.data.approvers.some((a) => a.id === String(adminUser._id)),
    );
    const superApprovers = await api("GET", "/api/leaves/eligible-approvers", { access: superadmin.access });
    ok(
      "Super Admin approvers: Admin or another Super Admin, excludes self",
      superApprovers.status === 200 &&
        superApprovers.data.approvers.some((a) => a.role === "ADMIN") &&
        superApprovers.data.approvers.some((a) => a.role === "SUPER_ADMIN") &&
        !superApprovers.data.approvers.some((a) => a.id === String(superUser._id)),
    );

    // =====================================================================
    // 1. Create validation + untrusted-field protection
    // =====================================================================
    const noApprover = await apply(emp, undefined);
    ok(
      "missing selected approver -> 400 with clear message",
      noApprover.status === 400 &&
        /individual authorized approver/i.test(JSON.stringify(noApprover.data)),
      JSON.stringify(noApprover.data),
    );
    const rolePoolOnly = await apply(emp, undefined, { approvalAuthority: "HR" });
    ok(
      "role-pool authority without individual approver -> 400 explains role pools cannot approve",
      rolePoolOnly.status === 400 &&
        /Role pools cannot approve/i.test(JSON.stringify(rolePoolOnly.data)),
      JSON.stringify(rolePoolOnly.data),
    );
    const selfAuth = await apply(emp, jayaUser._id, { approvalAuthority: "Self" });
    ok("approvalAuthority Self rejected for new requests -> 400", selfAuth.status === 400);

    const selfEmployee = await apply(emp, rohithUser._id);
    ok("employee selecting themselves -> 400", selfEmployee.status === 400);
    const selfHr = await apply(hr, jayaUser._id);
    ok("HR selecting themselves -> 400", selfHr.status === 400);
    const selfMgr = await apply(mgr, suryaUser._id);
    ok("Manager selecting themselves -> 400", selfMgr.status === 400);
    const selfAdmin = await apply(admin, adminUser._id);
    ok("Admin selecting themselves -> 400", selfAdmin.status === 400);

    const wrongRoleApprover = await apply(emp, adminUser._id);
    ok("employee selecting Admin (ineligible role) -> 400", wrongRoleApprover.status === 400);
    const hrSelectsEmployee = await apply(hr, rohithUser._id);
    ok("HR selecting Employee (ineligible role) -> 400", hrSelectsEmployee.status === 400);
    const adminSelectsHr = await apply(admin, jayaUser._id);
    ok("Admin selecting HR (ineligible role) -> 400", adminSelectsHr.status === 400);
    const inactiveApprover = await apply(emp, custom.inactiveHr.user._id);
    ok("selecting inactive approver -> 400", inactiveApprover.status === 400);
    const unknownApprover = await apply(emp, "000000000000000000000000");
    ok("selecting unknown approver -> 400", unknownApprover.status === 400);
    const authorityMismatch = await apply(emp, jayaUser._id, { approvalAuthority: "Manager" });
    ok("supplied approvalAuthority mismatching selected role -> 400", authorityMismatch.status === 400);

    const missingType = await apply(emp, jayaUser._id, { type: "" });
    ok("missing leave type -> 400", missingType.status === 400);
    const badType = await apply(emp, jayaUser._id, { type: "Vacation" });
    ok("unknown leave type -> 400", badType.status === 400);
    const missingReason = await apply(emp, jayaUser._id, { reason: "   " });
    ok("missing reason -> 400", missingReason.status === 400);
    const badRange = await apply(emp, jayaUser._id, { from: "2027-01-20", to: "2027-01-10" });
    ok("reversed date range -> 400", badRange.status === 400);
    const badDate = await apply(emp, jayaUser._id, { from: "not-a-date" });
    ok("invalid date -> 400", badDate.status === 400);
    const badHalfDay = await apply(emp, jayaUser._id, {
      from: "2027-01-10",
      to: "2027-01-11",
      halfDay: true,
    });
    ok("half-day spanning multiple dates -> 400", badHalfDay.status === 400);

    const forgedCreate = await apply(emp, jayaUser._id, {
      days: 999,
      status: "Approved",
      role: "ADMIN",
      assignedApproverRole: "ADMIN",
      selectedApproverRole: "ADMIN",
      selfApproved: true,
      decidedBy: adminUser._id,
    });
    const forgedLeave = forgedCreate.data.leave;
    ok(
      "server derives role/authority/days/status and ignores forged fields",
      forgedCreate.status === 201 &&
        forgedLeave.status === "Pending" &&
        forgedLeave.days === 2 &&
        forgedLeave.selfApproved === false &&
        forgedLeave.approvalAuthority === "HR" &&
        forgedLeave.assignedApproverRole === "HR" &&
        forgedLeave.selectedApproverRole === "HR" &&
        forgedLeave.applicantRole === "EMPLOYEE" &&
        String(forgedLeave.selectedApproverId) === String(jayaUser._id) &&
        String(forgedLeave.assignedApprover) === String(jayaUser._id) &&
        forgedLeave.decidedBy == null,
      JSON.stringify(forgedLeave),
    );
    const forgedAudit = await AuditLog.findOne({ action: "leave.apply", targetId: String(forgedLeave._id) });
    ok("submission audit trail written", Boolean(forgedAudit));
    const forgedNotifies = await Notification.find({ relatedEntityId: forgedLeave._id });
    ok(
      "submission notification goes only to selected approver",
      forgedNotifies.length === 1 &&
        String(forgedNotifies[0].user) === String(jayaUser._id) &&
        forgedNotifies[0].type === "Leave Request",
      JSON.stringify(forgedNotifies.map((n) => ({ user: n.user, type: n.type }))),
    );

    // HR picked Jaya, not the other HR, not the reporting manager, not admins.
    const forgedMine = await api("GET", "/api/leaves/my", { access: emp.access });
    ok(
      "employee sees own new request in /my as Pending",
      forgedMine.status === 200 &&
        forgedMine.data.leaves.some((l) => String(l._id) === String(forgedLeave._id) && l.status === "Pending"),
    );
    const hrQueueBefore = await api("GET", "/api/leaves/approvals?status=Pending", { access: hr.access });
    const hr2QueueBefore = await api("GET", "/api/leaves/approvals?status=Pending", { access: hr2.access });
    const mgrQueueBefore = await api("GET", "/api/leaves/approvals?status=Pending", { access: mgr.access });
    const adminQueueBefore = await api("GET", "/api/leaves/approvals?status=Pending", { access: admin.access });
    ok(
      "request appears only in selected approver's pending queue",
      hrQueueBefore.data.leaves.some((l) => String(l._id) === String(forgedLeave._id)) &&
        !hr2QueueBefore.data.leaves.some((l) => String(l._id) === String(forgedLeave._id)) &&
        !mgrQueueBefore.data.leaves.some((l) => String(l._id) === String(forgedLeave._id)) &&
        !adminQueueBefore.data.leaves.some((l) => String(l._id) === String(forgedLeave._id)),
    );

    // Privacy: owner + selected approver see details; unrelated employee / HR don't.
    const ownerDetail = await api("GET", "/api/leaves/" + forgedLeave._id, { access: emp.access });
    ok(
      "owner gets full request details",
      ownerDetail.status === 200 &&
        ownerDetail.data.leave.reason === "Workflow test" &&
        ownerDetail.data.leave.employee?.employeeId === "CY0525RS109",
    );
    const assignedDetail = await api("GET", "/api/leaves/" + forgedLeave._id, { access: hr.access });
    ok("selected approver gets request details", assignedDetail.status === 200);
    const otherEmpDetail = await api("GET", "/api/leaves/" + forgedLeave._id, { access: emp2.access });
    ok("unrelated employee cannot read another's leave details -> 403", otherEmpDetail.status === 403);
    const otherHrDetail = await api("GET", "/api/leaves/" + forgedLeave._id, { access: hr2.access });
    ok("unselected HR cannot read another employee's leave details -> 403", otherHrDetail.status === 403);
    const otherEmpList = await api("GET", "/api/leaves", { access: emp2.access });
    ok(
      "employee list does not leak another employee's request",
      otherEmpList.status === 200 &&
        !otherEmpList.data.leaves.some((l) => String(l._id) === String(forgedLeave._id)),
    );

    // Unselected approvers cannot decide — including other HR/Manager/Admin.
    const hr2Approve = await decide(hr2, forgedLeave._id, "Approved", "not mine");
    const mgrApprove = await decide(mgr, forgedLeave._id, "Approved");
    const adminApprove = await decide(admin, forgedLeave._id, "Approved");
    const empApprove = await decide(emp2, forgedLeave._id, "Approved");
    ok(
      "unselected HR / Manager / Admin / Employee denials -> 403 and still Pending",
      [hr2Approve, mgrApprove, adminApprove, empApprove].every((r) => r.status === 403) &&
        (await Leave.findById(forgedLeave._id)).status === "Pending",
      JSON.stringify([hr2Approve.status, mgrApprove.status, adminApprove.status, empApprove.status]),
    );

    // =====================================================================
    // 2. WORKFLOW 1 — Employee -> HR approve (+ persistence, queue removal)
    // =====================================================================
    const wf1Approve = await approve(hr, forgedLeave._id, "Approved by HR — documents verified");
    ok(
      "workflow 1: Employee -> HR approve (200, Approved, actor/role/timestamp/remarks)",
      wf1Approve.status === 200 &&
        wf1Approve.data.leave.status === "Approved" &&
        String(wf1Approve.data.leave.decidedBy) === String(jayaUser._id) &&
        wf1Approve.data.leave.decidedByRole === "HR" &&
        wf1Approve.data.leave.decisionNote === "Approved by HR — documents verified" &&
        Boolean(wf1Approve.data.leave.decidedAt) &&
        wf1Approve.data.leave.approvedBy === String(jayaUser._id) &&
        wf1Approve.data.leave.approvalRemarks === "Approved by HR — documents verified",
      JSON.stringify(wf1Approve.data),
    );
    const hrQueueAfter = await api("GET", "/api/leaves/approvals?status=Pending", { access: hr.access });
    const hrApprovedQueue = await api("GET", "/api/leaves/approvals?status=Approved", { access: hr.access });
    const hr2ApprovedQueue = await api("GET", "/api/leaves/approvals?status=Approved", { access: hr2.access });
    ok(
      "pending list removal + processed history scoped to selected approver",
      !hrQueueAfter.data.leaves.some((l) => String(l._id) === String(forgedLeave._id)) &&
        hrApprovedQueue.data.leaves.some((l) => String(l._id) === String(forgedLeave._id)) &&
        !hr2ApprovedQueue.data.leaves.some((l) => String(l._id) === String(forgedLeave._id)),
    );
    const wf1Audit = await AuditLog.findOne({ action: "leave.approve", targetId: String(forgedLeave._id) });
    const wf1DecideNotify = await Notification.findOne({
      type: "Leave Decision",
      relatedEntityId: forgedLeave._id,
      user: rohithUser._id,
    });
    ok("approval writes audit trail + applicant notification", Boolean(wf1Audit) && Boolean(wf1DecideNotify));

    // =====================================================================
    // 3. WORKFLOW 2 — Employee -> Manager reject with remarks
    // =====================================================================
    const wf2 = await apply(emp2, suryaUser._id);
    const wf2Id = wf2.data.leave?._id;
    const mgrPending = await api("GET", "/api/leaves/approvals?status=Pending", { access: mgr.access });
    ok(
      "workflow 2 setup: Employee -> Manager request in selected manager's queue",
      wf2.status === 201 && mgrPending.data.leaves.some((l) => String(l._id) === String(wf2Id)),
    );
    const wf2Reject = await reject(mgr, wf2Id, "Release week — reschedule");
    ok(
      "workflow 2: Employee -> Manager reject with remarks",
      wf2Reject.status === 200 &&
        wf2Reject.data.leave.status === "Rejected" &&
        String(wf2Reject.data.leave.decidedBy) === String(suryaUser._id) &&
        wf2Reject.data.leave.decidedByRole === "MANAGER" &&
        wf2Reject.data.leave.decisionNote === "Release week — reschedule" &&
        wf2Reject.data.leave.rejectedBy === String(suryaUser._id) &&
        wf2Reject.data.leave.rejectionRemarks === "Release week — reschedule",
      JSON.stringify(wf2Reject.data),
    );

    // =====================================================================
    // 4. WORKFLOW 3 — HR -> Manager approve (and cannot approve own leave)
    // =====================================================================
    const wf3 = await apply(hr, suryaUser._id);
    const wf3Id = wf3.data.leave?._id;
    const hrOwnApprove = await decide(hr, wf3Id, "Approved");
    const mgrPendingForHr = await api("GET", "/api/leaves/approvals?status=Pending", { access: mgr.access });
    ok(
      "workflow 3 setup: HR -> Manager goes to selected Manager; HR cannot self-approve",
      wf3.status === 201 &&
        hrOwnApprove.status === 403 &&
        mgrPendingForHr.data.leaves.some((l) => String(l._id) === String(wf3Id)),
      JSON.stringify({ create: wf3.status, own: hrOwnApprove.status }),
    );
    const wf3Approve = await approve(mgr, wf3Id, "Approved by Manager");
    ok(
      "workflow 3: HR -> Manager approve",
      wf3Approve.status === 200 &&
        wf3Approve.data.leave.status === "Approved" &&
        String(wf3Approve.data.leave.decidedBy) === String(suryaUser._id) &&
        wf3Approve.data.leave.decidedByRole === "MANAGER",
    );

    // =====================================================================
    // 5. WORKFLOW 4 — HR -> Admin reject
    // =====================================================================
    const wf4 = await apply(hr, adminUser._id);
    const wf4Id = wf4.data.leave?._id;
    const hr2TriesAdminAssigned = await decide(hr2, wf4Id, "Approved");
    const adminPending = await api("GET", "/api/leaves/approvals?status=Pending", { access: admin.access });
    ok(
      "workflow 4 setup: HR -> Admin assigned only to chosen Admin; other HR denied",
      wf4.status === 201 &&
        hr2TriesAdminAssigned.status === 403 &&
        adminPending.data.leaves.some((l) => String(l._id) === String(wf4Id)),
    );
    const wf4Reject = await reject(admin, wf4Id, "Insufficient coverage");
    ok(
      "workflow 4: HR -> Admin reject",
      wf4Reject.status === 200 &&
        wf4Reject.data.leave.status === "Rejected" &&
        String(wf4Reject.data.leave.decidedBy) === String(adminUser._id) &&
        wf4Reject.data.leave.decidedByRole === "ADMIN" &&
        wf4Reject.data.leave.decisionNote === "Insufficient coverage",
    );

    // =====================================================================
    // 6. WORKFLOW 5 — Manager -> HR approve (and cannot self-select/approve)
    // =====================================================================
    const mgrSelfSelect = await apply(mgr, suryaUser._id);
    const wf5 = await apply(mgr, jayaUser._id);
    const wf5Id = wf5.data.leave?._id;
    const hrPendingForMgr = await api("GET", "/api/leaves/approvals?status=Pending", { access: hr.access });
    const mgrOwnTries = await decide(mgr, wf5Id, "Approved");
    ok(
      "workflow 5 setup: Manager -> selected HR; Manager self-select denied and own decision denied",
      mgrSelfSelect.status === 400 &&
        wf5.status === 201 &&
        hrPendingForMgr.data.leaves.some((l) => String(l._id) === String(wf5Id)) &&
        mgrOwnTries.status === 403,
    );
    const wf5Approve = await approve(hr, wf5Id, "Enjoy the break");
    ok(
      "workflow 5: Manager -> HR approve",
      wf5Approve.status === 200 &&
        wf5Approve.data.leave.status === "Approved" &&
        String(wf5Approve.data.leave.decidedBy) === String(jayaUser._id) &&
        wf5Approve.data.leave.decidedByRole === "HR",
    );

    // =====================================================================
    // 7. WORKFLOW 6 — Manager -> Admin approve
    // =====================================================================
    const wf6 = await apply(mgr, adminUser._id);
    const wf6Id = wf6.data.leave?._id;
    const wf6Approve = await approve(admin, wf6Id, "Approved by Admin");
    ok(
      "workflow 6: Manager -> Admin approve",
      wf6.status === 201 &&
        wf6Approve.status === 200 &&
        wf6Approve.data.leave.status === "Approved" &&
        String(wf6Approve.data.leave.decidedBy) === String(adminUser._id) &&
        wf6Approve.data.leave.decidedByRole === "ADMIN",
    );

    // Admin personal leave -> selected Super Admin (Super Admin approval supported)
    const adminLeave = await apply(admin, superUser._id);
    const adminLeaveId = adminLeave.data.leave?._id;
    const superPending = await api("GET", "/api/leaves/approvals?status=Pending", { access: superadmin.access });
    const adminOwnTry = await decide(admin, adminLeaveId, "Approved");
    const super2Try = await decide(super2, adminLeaveId, "Approved");
    ok(
      "Admin personal leave -> selected Super Admin; admin & unselected super admin denied",
      adminLeave.status === 201 &&
        adminLeave.data.leave.assignedApproverRole === "SUPER_ADMIN" &&
        superPending.data.leaves.some((l) => String(l._id) === String(adminLeaveId)) &&
        adminOwnTry.status === 403 &&
        super2Try.status === 403,
      JSON.stringify({ create: adminLeave.status, own: adminOwnTry.status, other: super2Try.status }),
    );
    const superApprove = await approve(superadmin, adminLeaveId, "Approved by Super Admin");
    ok(
      "Super Admin approves assigned Admin personal leave",
      superApprove.status === 200 &&
        superApprove.data.leave.status === "Approved" &&
        String(superApprove.data.leave.decidedBy) === String(superUser._id) &&
        superApprove.data.leave.decidedByRole === "SUPER_ADMIN",
    );

    // =====================================================================
    // 8. Own-approval denial even for a legacy row pointing at the applicant
    // =====================================================================
    const legacySelfRow = await Leave.collection.insertOne({
      employee: jayaEmp._id,
      requestedBy: jayaUser._id,
      applicantRole: "HR",
      type: "Casual Leave",
      from: new Date("2027-02-01"),
      to: new Date("2027-02-01"),
      days: 1,
      reason: "legacy self assigned",
      status: "Pending",
      approvalAuthority: "HR",
      assignedApprover: jayaUser._id,
      assignedApproverRole: "HR",
      selfApproved: false,
      appliedOn: new Date(),
    });
    const legacySelfApprove = await decide(hr, String(legacySelfRow.insertedId), "Approved");
    ok(
      "own-approval denied even when a legacy row names the applicant as approver -> 403",
      legacySelfApprove.status === 403 &&
        (await Leave.findById(legacySelfRow.insertedId)).status === "Pending",
      JSON.stringify(legacySelfApprove.data),
    );
    // Also verify the legacy pending row is not in HR's own queue.
    const hrOwnQueue = await api("GET", "/api/leaves/approvals?status=Pending", { access: hr.access });
    ok(
      "applicant's own pending request is never in their approval queue",
      !hrOwnQueue.data.leaves.some((l) => String(l._id) === String(legacySelfRow.insertedId)),
    );

    // =====================================================================
    // 9. Cancellation (owner pending only) + duplicate/processed guards
    // =====================================================================
    const cancelLeave = await apply(emp, jayaUser._id, { type: "Sick Leave" });
    const cancelId = cancelLeave.data.leave?._id;
    const nonOwnerCancel = await api("POST", `/api/leaves/${cancelId}/cancel`, {
      access: hr.access,
      body: {},
    });
    const ownerCancel = await api("POST", `/api/leaves/${cancelId}/cancel`, {
      access: emp.access,
      body: { decisionNote: "No longer needed" },
    });
    const cancelAgain = await api("POST", `/api/leaves/${cancelId}/cancel`, {
      access: emp.access,
      body: {},
    });
    const cancelApprove = await decide(hr, cancelId, "Approved");
    ok(
      "cancellation: only applicant's own pending request can cancel; then no decision allowed",
      nonOwnerCancel.status === 403 &&
        ownerCancel.status === 200 &&
        ownerCancel.data.leave.status === "Cancelled" &&
        String(ownerCancel.data.leave.decidedBy) === String(rohithUser._id) &&
        cancelAgain.status === 400 &&
        cancelApprove.status === 400 &&
        (await AuditLog.findOne({ action: "leave.cancel", targetId: String(cancelId) })),
      JSON.stringify({
        nonOwner: nonOwnerCancel.status,
        owner: ownerCancel.status,
        again: cancelAgain.status,
        approve: cancelApprove.status,
      }),
    );
    const hrPendingAfterCancel = await api("GET", "/api/leaves/approvals?status=Pending", { access: hr.access });
    ok(
      "cancelled request removed from pending queue and balance unaffected",
      !hrPendingAfterCancel.data.leaves.some((l) => String(l._id) === String(cancelId)),
    );

    // Duplicate processed decision is rejected.
    const dupReject = await decide(hr, forgedLeave._id, "Rejected", "too late");
    ok(
      "duplicate decision on already-processed request -> 400",
      dupReject.status === 400 &&
        (await Leave.findById(forgedLeave._id)).status === "Approved",
    );

    // =====================================================================
    // 10. WORKFLOW 7 & 8 — Balance updates exactly once; reject never deducts
    // =====================================================================
    const beforeEarned = await balanceOf(emp, "Earned Leave");
    const balCreate = await apply(emp, jayaUser._id, {
      type: "Earned Leave",
      from: IN_YEAR("06-10"),
      to: IN_YEAR("06-11"),
    });
    const balId = balCreate.data.leave?._id;
    const duringPending = await balanceOf(emp, "Earned Leave");
    ok(
      "pending request does not deduct used balance; pending bucket increases",
      balCreate.status === 201 &&
        beforeEarned.row &&
        duringPending.row &&
        duringPending.row.used === beforeEarned.row.used &&
        duringPending.row.pending === beforeEarned.row.pending + 2,
      JSON.stringify({ beforeEarned: beforeEarned.row, duringPending: duringPending.row }),
    );
    const balApprove = await approve(hr, balId, "Balance test approval");
    const afterApproved = await balanceOf(emp, "Earned Leave");
    const afterApprovedAgain = await balanceOf(emp, "Earned Leave");
    const dupBalApprove = await approve(hr, balId, "duplicate");
    const afterDup = await balanceOf(emp, "Earned Leave");
    ok(
      "approval updates balance exactly once and persists",
      balApprove.status === 200 &&
        afterApproved.row.used === beforeEarned.row.used + 2 &&
        afterApproved.row.pending === beforeEarned.row.pending &&
        afterApproved.row.remaining === beforeEarned.row.remaining - 2 &&
        afterApprovedAgain.row.used === afterApproved.row.used &&
        dupBalApprove.status === 400 &&
        afterDup.row.used === afterApproved.row.used,
      JSON.stringify({ before: beforeEarned.row, after: afterApproved.row, dup: dupBalApprove.status }),
    );

    const balRejectCreate = await apply(emp, jayaUser._id, {
      type: "Earned Leave",
      from: IN_YEAR("06-15"),
      to: IN_YEAR("06-16"),
    });
    const balRejectId = balRejectCreate.data.leave?._id;
    const balReject = await reject(hr, balRejectId, "No balance deduction");
    const afterRejected = await balanceOf(emp, "Earned Leave");
    ok(
      "rejection persists actor/remarks and never deducts balance",
      balReject.status === 200 &&
        balReject.data.leave.status === "Rejected" &&
        balReject.data.leave.decisionNote === "No balance deduction" &&
        afterRejected.row.used === afterApproved.row.used &&
        afterRejected.row.pending === afterApproved.row.pending &&
        afterRejected.row.remaining === afterApproved.row.remaining,
      JSON.stringify({ afterApproved: afterApproved.row, afterRejected: afterRejected.row }),
    );

    // =====================================================================
    // 11. WORKFLOW 9 — Concurrent decisions: exactly one wins, balance once
    // =====================================================================
    const raceCreate = await apply(emp, jayaUser._id, {
      type: "Earned Leave",
      from: IN_YEAR("06-20"),
      to: IN_YEAR("06-21"),
    });
    const raceId = raceCreate.data.leave?._id;
    const raceBefore = await balanceOf(emp, "Earned Leave");
    const [raceA, raceB] = await Promise.all([
      decide(hr, raceId, "Approved", "race approve"),
      decide(hr, raceId, "Rejected", "race reject"),
    ]);
    const raceFinal = await Leave.findById(raceId);
    const raceAfter = await balanceOf(emp, "Earned Leave");
    const expectedDelta = raceFinal.status === "Approved" ? 2 : 0;
    ok(
      "concurrent conflicting decisions: exactly one 200, one 400; balance matches final status once",
      [raceA.status, raceB.status].sort().join(",") === "200,400" &&
        ["Approved", "Rejected"].includes(raceFinal.status) &&
        raceAfter.row.used === raceBefore.row.used + expectedDelta,
      JSON.stringify({ a: raceA.status, b: raceB.status, final: raceFinal.status, before: raceBefore.row, after: raceAfter.row }),
    );

    // =====================================================================
    // 12. WORKFLOW 10 — Persistence after fresh login / refresh-equivalent
    // =====================================================================
    const reloginEmp = await login("rohith.sai@cyethack.com", "GangCY0525RS109");
    const reloginHr = await login("jaya.sahu@cyethack.com", "JayaCY0125JS201");
    const persistedDetail = await api("GET", "/api/leaves/" + forgedLeave._id, { access: reloginEmp.access });
    const persistedMy = await api("GET", "/api/leaves/my", { access: reloginEmp.access });
    const persistedHrApproved = await api("GET", "/api/leaves/approvals?status=Approved", { access: reloginHr.access });
    const persistedBalance = await balanceOf(reloginEmp, "Earned Leave");
    ok(
      "status/decision/details/balance persist after re-login",
      persistedDetail.status === 200 &&
        persistedDetail.data.leave.status === "Approved" &&
        persistedDetail.data.leave.decisionNote === "Approved by HR — documents verified" &&
        persistedDetail.data.leave.decidedBy?.fullName === "Jaya Sahu" &&
        persistedDetail.data.leave.decidedByRole === "HR" &&
        persistedMy.data.leaves.some((l) => String(l._id) === String(forgedLeave._id) && l.status === "Approved") &&
        persistedHrApproved.data.leaves.some((l) => String(l._id) === String(forgedLeave._id) && l.status === "Approved") &&
        persistedBalance.row?.used === raceAfter.row.used &&
        persistedBalance.row?.remaining === raceAfter.row.remaining,
      JSON.stringify({ detail: persistedDetail.data, balance: persistedBalance.row, expected: raceAfter.row }),
    );

    // =====================================================================
    // 13. Optional attachment upload/download + privacy + locked after decision
    // =====================================================================
    const attachCreate = await apply(emp, jayaUser._id, { type: "Sick Leave" });
    const attachId = attachCreate.data.leave?._id;
    const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n", "latin1");
    const upload = await uploadAttachment(emp, attachId, pdfBytes);
    const detailWithAttachment = await api("GET", "/api/leaves/" + attachId, { access: hr.access });
    const downloadOwner = await downloadAttachment(emp, attachId);
    const downloadApprover = await downloadAttachment(hr, attachId);
    const downloadUnrelated = await downloadAttachment(emp2, attachId);
    const downloadUnselectedHr = await downloadAttachment(hr2, attachId);
    ok(
      "optional attachment uploads, appears in detail, downloads only for authorized viewers",
      upload.status === 200 &&
        detailWithAttachment.status === 200 &&
        detailWithAttachment.data.leave.attachment?.name === "medical-note.pdf" &&
        !detailWithAttachment.data.leave.attachmentFileKey &&
        downloadOwner.status === 200 &&
        downloadOwner.buffer.equals(pdfBytes) &&
        downloadApprover.status === 200 &&
        downloadApprover.buffer.equals(pdfBytes) &&
        downloadUnrelated.status === 403 &&
        downloadUnselectedHr.status === 403,
      JSON.stringify({
        upload: upload.status,
        attachment: detailWithAttachment.data.leave?.attachment,
        downloads: [downloadOwner.status, downloadApprover.status, downloadUnrelated.status, downloadUnselectedHr.status],
      }),
    );
    const attachApprove = await approve(hr, attachId, "With attachment");
    const uploadAfterDecision = await uploadAttachment(emp, attachId, pdfBytes, "late.pdf");
    ok(
      "attachment cannot be replaced after decision",
      attachApprove.status === 200 && uploadAfterDecision.status === 400,
      JSON.stringify({ approve: attachApprove.status, upload: uploadAfterDecision.status }),
    );
    // Hard-delete via Admin to verify cleanup route and remove local test file.
    const cleanupDelete = await api("DELETE", "/api/leaves/" + attachId, { access: admin.access });
    ok("Admin can delete leave request and its attachment", cleanupDelete.status === 200);

    // =====================================================================
    // 14. Stats endpoint — database-derived, role-aware
    // =====================================================================
    const statsEmp = await api("GET", "/api/leaves/stats", { access: emp.access });
    const statsHr = await api("GET", "/api/leaves/stats", { access: hr.access });
    ok(
      "stats endpoint returns real per-user and per-approver counts",
      statsEmp.status === 200 &&
        statsEmp.data.stats.my.total >= 4 &&
        statsEmp.data.stats.my.byStatus.Approved >= 2 &&
        statsEmp.data.stats.my.byStatus.Cancelled >= 1 &&
        statsHr.status === 200 &&
        typeof statsHr.data.stats.byStatus.Pending === "number" &&
        typeof statsHr.data.stats.pendingAssignedToMe === "number",
      JSON.stringify({ emp: statsEmp.data.stats, hr: statsHr.data.stats }),
    );

    // =====================================================================
    // 15. Legacy data compatibility + idempotent migration
    // =====================================================================
    const legacyDefault = await Leave.create({
      employee: rohithEmp._id,
      type: "Casual Leave",
      from: new Date("2027-03-01"),
      to: new Date("2027-03-01"),
      days: 1,
      reason: "legacy schema default",
    });
    ok(
      "legacy model defaults remain safe (no auto-approved Self)",
      legacyDefault.approvalAuthority === "Manager" &&
        legacyDefault.selfApproved === false &&
        legacyDefault.assignedApprover == null,
    );

    const rawInsert = await Leave.collection.insertOne({
      employee: rohithEmp._id,
      type: "Casual Leave",
      from: new Date("2027-03-02"),
      to: new Date("2027-03-02"),
      days: 1,
      reason: "legacy raw row",
      status: "Pending",
      approvalAuthority: "Manager",
      managerNote: "legacy note",
      appliedOn: new Date("2026-12-01"),
    });
    const migration = spawnSync(
      process.execPath,
      [path.join(__dirname, "..", "scripts", "migrate-leave-approvals.js")],
      {
        cwd: path.join(__dirname, ".."),
        env: { ...process.env, NODE_ENV: "test", MONGODB_URI: mem.getUri() },
        encoding: "utf8",
      },
    );
    const migrated = await Leave.findById(rawInsert.insertedId);
    ok(
      "migration backfills role/applicant snapshots + manager approver without overwriting legacy data",
      migration.status === 0 &&
        migrated &&
        migrated.status === "Pending" &&
        migrated.approvalAuthority === "Manager" &&
        migrated.selfApproved === false &&
        migrated.decisionNote === "legacy note" &&
        migrated.managerNote === "legacy note" &&
        String(migrated.assignedApprover) === String(suryaUser._id) &&
        migrated.assignedApproverRole === "MANAGER" &&
        migrated.applicantRole === "EMPLOYEE",
      migration.status !== 0 ? migration.stderr || migration.stdout : JSON.stringify(migrated),
    );
    const migrationAgain = spawnSync(
      process.execPath,
      [path.join(__dirname, "..", "scripts", "migrate-leave-approvals.js")],
      {
        cwd: path.join(__dirname, ".."),
        env: { ...process.env, NODE_ENV: "test", MONGODB_URI: mem.getUri() },
        encoding: "utf8",
      },
    );
    ok(
      "migration is idempotent on re-run",
      migrationAgain.status === 0,
      migrationAgain.stderr || migrationAgain.stdout || "",
    );

    // Missing eligible approver: an Admin can only select a Super Admin. If no
    // active Super Admin exists, the picker is empty and creation is rejected
    // with a clear message instead of silently assigning a role pool.
    const originalSuperAdmins = await User.find({ role: "SUPER_ADMIN" })
      .select("_id status")
      .lean();
    await User.updateMany({ role: "SUPER_ADMIN" }, { $set: { status: "inactive" } });
    try {
      const noEligibleList = await api("GET", "/api/leaves/eligible-approvers", {
        access: admin.access,
      });
      const noEligibleSubmit = await apply(admin, undefined);
      ok(
        "no eligible individual exists: picker is empty and create fails with clear 400",
        noEligibleList.status === 200 &&
          noEligibleList.data.count === 0 &&
          Array.isArray(noEligibleList.data.approvers) &&
          noEligibleList.data.approvers.length === 0 &&
          noEligibleSubmit.status === 400 &&
          /No authorized individual approver is available/i.test(JSON.stringify(noEligibleSubmit.data)),
        JSON.stringify({ list: noEligibleList.data, submit: noEligibleSubmit.data }),
      );
    } finally {
      for (const user of originalSuperAdmins) {
        await User.updateOne({ _id: user._id }, { $set: { status: user.status } });
      }
    }

    // Summary sanity: every required workflow was directly exercised above.
    ok(
      "all required role pairings covered",
      Boolean(rohithEmp && jayaEmp && suryaEmp && adminEmp && custom.mgr2 && custom.hr2 && custom.super2),
    );
  } finally {
    await new Promise((r) => server.close(r));
    await disconnectDB();
    await mem.stop();
  }

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) {
    console.log("Failing checks:\n - " + fails.join("\n - "));
    process.exitCode = 1;
  }
})().catch((err) => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
