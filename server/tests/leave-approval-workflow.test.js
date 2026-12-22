/* Leave approval workflow — REAL app + REAL MongoDB (mongodb-memory-server).
 *
 *   node tests/leave-approval-workflow.test.js
 *
 * Covers role-dependent authority rules, server-side validation, self-approval,
 * assigned-approver enforcement, pending-only decisions, approvals queue scoping,
 * notifications, audit logs, leave balance deduction and missing-manager errors.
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

async function login(email, password) {
  const res = await fetch(BASE + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body, access: body.accessToken, user: body.user };
}

async function api(method, path, { access, body } = {}) {
  const headers = {};
  if (access) headers.Authorization = "Bearer " + access;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function leaveBody(overrides = {}) {
  return {
    type: "Casual Leave",
    from: "2027-01-11",
    to: "2027-01-12",
    reason: "Workflow test",
    ...overrides,
  };
}

async function apply(session, overrides = {}) {
  return api("POST", "/api/leaves", { access: session.access, body: leaveBody(overrides) });
}

async function decide(session, leaveId, status, note) {
  return api("PUT", "/api/leaves/" + leaveId, {
    access: session.access,
    body: { status, ...(note !== undefined ? { decisionNote: note } : {}) },
  });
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

  async function createAccount({ employeeId, fullName, email, role, manager = null }) {
    const user = await User.create({
      employeeId,
      fullName,
      email,
      role,
      department: role === "HR" ? "Human Resources" : "Engineering",
      designation: role,
      status: "active",
      accountStatus: "active",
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
      status: "Active",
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
    nomgr: await createAccount({
      employeeId: "CY9000EM003",
      fullName: "No Manager Employee",
      email: "nomgr@test.local",
      role: "EMPLOYEE",
    }),
    hrmgr: await createAccount({
      employeeId: "CY9000HR004",
      fullName: "HR With Manager",
      email: "hr.mgr@test.local",
      role: "HR",
      manager: "CY0824SD301",
    }),
    super2: await createAccount({
      employeeId: "CY9000SA005",
      fullName: "Second Super Admin",
      email: "super2@test.local",
      role: "SUPER_ADMIN",
    }),
    otheremp: await createAccount({
      employeeId: "CY9000EM006",
      fullName: "Other Manager Employee",
      email: "otheremp@test.local",
      role: "EMPLOYEE",
      manager: "CY9000MG002",
    }),
  };
  const rohithEmp = await Employee.findOne({ employeeId: "CY0525RS109" });
  const adminUser = await User.findOne({ email: "admin@cyethack.com" });
  const jayaUser = await User.findOne({ email: "jaya.sahu@cyethack.com" });
  const suryaUser = await User.findOne({ email: "surya.dwivedi@cyethack.com" });
  const rohithUser = await User.findOne({ email: "rohith.sai@cyethack.com" });

  const app = require("../app");
  const server = app.listen(PORT);
  await new Promise((r) => server.once("listening", r));

  try {
    const admin = await login("admin@cyethack.com", "Admin@123");
    const hr = await login("jaya.sahu@cyethack.com", "JayaCY0125JS201");
    const mgr = await login("surya.dwivedi@cyethack.com", "SuryCY0824SD301");
    const emp = await login("rohith.sai@cyethack.com", "GangCY0525RS109");
    const athul = await login("athul.raja@cyethack.com", "AthuCY0226AR110");
    const mgr2 = await login("manager2@test.local", "Test@123");
    const nomgr = await login("nomgr@test.local", "Test@123");
    const hrmgr = await login("hr.mgr@test.local", "Test@123");
    const super2 = await login("super2@test.local", "Test@123");
    const otheremp = await login("otheremp@test.local", "Test@123");
    ok("setup: seeded + custom accounts login", [admin, hr, mgr, emp, athul, mgr2, nomgr, hrmgr, super2, otheremp].every((s) => s.status === 200 && s.access));

    // ---------- 1. Employee -> Manager (allowed) + server ignores client-supplied fields ----------
    const empManagerRes = await apply(emp, {
      approvalAuthority: "Manager",
      days: 999,
      status: "Approved",
      role: "ADMIN",
    });
    const empManagerLeave = empManagerRes.data.leave;
    ok("employee -> Manager allowed (201, Pending, server days/status)", empManagerRes.status === 201 && empManagerLeave?.status === "Pending" && empManagerLeave?.days === 2 && empManagerLeave?.approvalAuthority === "Manager", JSON.stringify(empManagerRes.data));
    ok("employee -> Manager resolves assignedApprover to reporting manager user", String(empManagerLeave?.assignedApprover) === String(suryaUser._id));
    const notifyMgr = await Notification.find({ relatedEntityType: "Leave", relatedEntityId: empManagerLeave._id, type: "Leave Request" });
    ok("chosen manager receives apply notification", notifyMgr.length === 1 && String(notifyMgr[0].user) === String(suryaUser._id));
    ok("HR/Admin are not notified for Manager-only request", (await Notification.countDocuments({ relatedEntityId: empManagerLeave._id, user: { $in: [jayaUser._id, adminUser._id] } })) === 0);
    ok("leave.apply audit written", Boolean(await AuditLog.findOne({ action: "leave.apply", targetId: String(empManagerLeave._id) })));

    // ---------- 2. Employee -> HR (allowed, role pool notification) ----------
    const empHrRes = await apply(emp, { approvalAuthority: "HR", from: "2027-01-13", to: "2027-01-14" });
    const empHrLeave = empHrRes.data.leave;
    ok("employee -> HR allowed (201, Pending, assignedApprover null)", empHrRes.status === 201 && empHrLeave?.status === "Pending" && empHrLeave?.approvalAuthority === "HR" && empHrLeave?.assignedApprover == null);
    const hrRecipients = await Notification.find({ relatedEntityType: "Leave", relatedEntityId: empHrLeave._id, type: "Leave Request" }).populate("user", "role");
    ok("employee -> HR notifies active HR users only", hrRecipients.length >= 1 && hrRecipients.every((n) => n.user?.role === "HR") && hrRecipients.some((n) => String(n.user?._id) === String(jayaUser._id)));

    // ---------- 3. Employee disallowed authorities ----------
    const empAdminBad = await apply(emp, { approvalAuthority: "Admin", from: "2027-01-15", to: "2027-01-15" });
    const empSelfBad = await apply(emp, { approvalAuthority: "Self", from: "2027-01-16", to: "2027-01-16" });
    const empInvalidBad = await apply(emp, { approvalAuthority: "Boss", from: "2027-01-17", to: "2027-01-17" });
    ok("employee -> Admin/Self/invalid rejected with 400", empAdminBad.status === 400 && empSelfBad.status === 400 && empInvalidBad.status === 400);

    // ---------- 4. HR -> Admin (allowed) + HR disallowed options ----------
    const hrAdminRes = await apply(hr, { approvalAuthority: "Admin", from: "2027-01-18", to: "2027-01-19" });
    const hrAdminLeave = hrAdminRes.data.leave;
    ok("HR -> Admin allowed (Pending, Admin pool)", hrAdminRes.status === 201 && hrAdminLeave?.status === "Pending" && hrAdminLeave?.approvalAuthority === "Admin" && hrAdminLeave?.assignedApprover == null);
    const adminNotifs = await Notification.find({ relatedEntityType: "Leave", relatedEntityId: hrAdminLeave._id, type: "Leave Request" }).populate("user", "role");
    ok("HR -> Admin notifies active Admin/Super Admin only", adminNotifs.length >= 1 && adminNotifs.every((n) => ["ADMIN", "SUPER_ADMIN"].includes(n.user?.role)) && adminNotifs.some((n) => String(n.user?._id) === String(adminUser._id)));
    const hrSelfBad = await apply(hr, { approvalAuthority: "Self", from: "2027-01-20", to: "2027-01-20" });
    const hrHrBad = await apply(hr, { approvalAuthority: "HR", from: "2027-01-21", to: "2027-01-21" });
    ok("HR -> Self/HR rejected with 400", hrSelfBad.status === 400 && hrHrBad.status === 400);

    // ---------- 5. HR -> Manager (allowed when reporting manager exists) + manager approve ----------
    const hrMgrRes = await apply(hrmgr, { approvalAuthority: "Manager", from: "2027-01-22", to: "2027-01-23" });
    const hrMgrLeave = hrMgrRes.data.leave;
    ok("HR -> Manager allowed and assigned to reporting manager", hrMgrRes.status === 201 && hrMgrLeave?.approvalAuthority === "Manager" && String(hrMgrLeave?.assignedApprover) === String(suryaUser._id));
    const approveHrMgr = await decide(mgr, hrMgrLeave._id, "Approved", "Approved HR leave");
    ok("assigned manager approves HR-initiated Manager request", approveHrMgr.status === 200 && approveHrMgr.data.leave.status === "Approved" && approveHrMgr.data.leave.decisionNote === "Approved HR leave" && approveHrMgr.data.leave.managerNote === "Approved HR leave");
    ok("decision notification sent to applicant", Boolean(await Notification.findOne({ user: custom.hrmgr.user._id, type: "Leave Decision", relatedEntityId: hrMgrLeave._id })));
    ok("leave.approve audit written", Boolean(await AuditLog.findOne({ action: "leave.approve", targetId: String(hrMgrLeave._id) })));

    // ---------- 6. Manager allowed options: Self, HR, Admin; Manager disallowed ----------
    const mgrSelfRes = await apply(mgr, { approvalAuthority: "Self", type: "Sick Leave", from: "2027-01-24", to: "2027-01-24" });
    const mgrSelfLeave = mgrSelfRes.data.leave;
    ok("manager -> Self auto-approved immediately", mgrSelfRes.status === 201 && mgrSelfLeave?.status === "Approved" && mgrSelfLeave?.selfApproved === true && mgrSelfLeave?.approvalAuthority === "Self" && /self-approved/i.test(mgrSelfLeave?.decisionNote || "") && mgrSelfLeave?.decidedAt);
    ok("manager self-approval logs apply + self_approve audits", Boolean(await AuditLog.findOne({ action: "leave.apply", targetId: String(mgrSelfLeave._id) })) && Boolean(await AuditLog.findOne({ action: "leave.self_approve", targetId: String(mgrSelfLeave._id) })));
    ok("self-approved leave skips approver notification", (await Notification.countDocuments({ relatedEntityId: mgrSelfLeave._id })) === 0);

    const suryaOwnHrRes = await apply(mgr, { approvalAuthority: "HR", from: "2027-01-25", to: "2027-01-26" });
    const suryaOwnHrLeave = suryaOwnHrRes.data.leave;
    ok("manager -> HR allowed (Pending, HR pool)", suryaOwnHrRes.status === 201 && suryaOwnHrLeave?.status === "Pending" && suryaOwnHrLeave?.approvalAuthority === "HR");
    const mgrOwnDecide = await decide(mgr, suryaOwnHrLeave._id, "Approved", "self attempt");
    ok("manager cannot approve own pending leave -> 403", mgrOwnDecide.status === 403 && /own leave/i.test(mgrOwnDecide.data.error || ""));

    const suryaAdminRes = await apply(mgr, { approvalAuthority: "Admin", from: "2027-01-27", to: "2027-01-27" });
    const suryaAdminLeave = suryaAdminRes.data.leave;
    ok("manager -> Admin allowed (Pending, Admin pool)", suryaAdminRes.status === 201 && suryaAdminLeave?.status === "Pending" && suryaAdminLeave?.approvalAuthority === "Admin");
    const mgrManagerBad = await apply(mgr, { approvalAuthority: "Manager", from: "2027-01-28", to: "2027-01-28" });
    ok("manager -> Manager rejected with 400", mgrManagerBad.status === 400);

    // ---------- 7. Admin / Super Admin own leave self-approved; other authorities disallowed ----------
    const adminSelfRes = await apply(admin, { approvalAuthority: "Self", from: "2027-01-29", to: "2027-01-29" });
    const adminSelfLeave = adminSelfRes.data.leave;
    ok("Admin -> Self auto-approved", adminSelfRes.status === 201 && adminSelfLeave?.status === "Approved" && adminSelfLeave?.selfApproved === true && adminSelfLeave?.approvalAuthority === "Self" && /self-approved/i.test(adminSelfLeave?.decisionNote || ""));
    const adminMgrBad = await apply(admin, { approvalAuthority: "Manager", from: "2027-01-30", to: "2027-01-30" });
    const adminHrBad = await apply(admin, { approvalAuthority: "HR", from: "2027-01-31", to: "2027-01-31" });
    const adminAdminBad = await apply(admin, { approvalAuthority: "Admin", from: "2027-02-01", to: "2027-02-01" });
    ok("Admin -> Manager/HR/Admin rejected with 400", adminMgrBad.status === 400 && adminHrBad.status === 400 && adminAdminBad.status === 400);
    const superSelfRes = await apply(super2, { approvalAuthority: "Self", from: "2027-02-02", to: "2027-02-02" });
    ok("Super Admin -> Self auto-approved", superSelfRes.status === 201 && superSelfRes.data.leave?.status === "Approved" && superSelfRes.data.leave?.selfApproved === true);

    // ---------- 8. Wrong approver 403 + Admin override ----------
    const hrOnManagerReq = await decide(hr, empManagerLeave._id, "Approved");
    const mgr2OnManagerReq = await decide(mgr2, empManagerLeave._id, "Approved");
    ok("HR cannot decide Manager-assigned request -> 403", hrOnManagerReq.status === 403);
    ok("non-reporting manager cannot decide Manager-assigned request -> 403", mgr2OnManagerReq.status === 403);
    const mgrOnHrReq = await decide(mgr, empHrLeave._id, "Approved");
    ok("manager cannot decide HR-assigned request -> 403", mgrOnHrReq.status === 403);
    const mgrOnAdminReq = await decide(mgr, hrAdminLeave._id, "Approved");
    ok("manager cannot decide Admin-assigned request -> 403", mgrOnAdminReq.status === 403);

    const hrmgrAdminRes = await apply(hrmgr, { approvalAuthority: "Admin", from: "2027-02-03", to: "2027-02-03" });
    const hrmgrAdminLeave = hrmgrAdminRes.data.leave;
    ok("HR -> Admin second request created", hrmgrAdminRes.status === 201 && hrmgrAdminLeave?.approvalAuthority === "Admin");
    const hrOnOtherAdminReq = await decide(hr, hrmgrAdminLeave._id, "Approved");
    ok("HR cannot decide another user's Admin-assigned request -> 403", hrOnOtherAdminReq.status === 403);
    const adminOnHrmgrAdminReq = await decide(admin, hrmgrAdminLeave._id, "Approved", "Admin approved");
    ok("Admin/Super Admin can decide Admin-assigned request", adminOnHrmgrAdminReq.status === 200 && adminOnHrmgrAdminReq.data.leave.status === "Approved");

    const overrideRes = await decide(admin, empManagerLeave._id, "Approved", "Admin override");
    ok("Admin can override any pending Manager-assigned request", overrideRes.status === 200 && overrideRes.data.leave.status === "Approved" && overrideRes.data.leave.decisionNote === "Admin override");
    ok("leave.approve audit written for admin decision", Boolean(await AuditLog.findOne({ action: "leave.approve", targetId: String(empManagerLeave._id), actorRole: "ADMIN" })));

    // HR approves manager's HR leave (allowed)
    const hrApproveManager = await decide(hr, suryaOwnHrLeave._id, "Approved", "HR approved");
    ok("HR approves manager's HR-assigned request", hrApproveManager.status === 200 && hrApproveManager.data.leave.status === "Approved");
    ok("manager notified of HR approval decision", Boolean(await Notification.findOne({ user: suryaUser._id, type: "Leave Decision", relatedEntityId: suryaOwnHrLeave._id })));

    // Admin rejects manager's Admin leave
    const adminRejectManager = await decide(admin, suryaAdminLeave._id, "Rejected", "Not approved");
    ok("Admin rejects Admin-assigned request", adminRejectManager.status === 200 && adminRejectManager.data.leave.status === "Rejected" && adminRejectManager.data.leave.decisionNote === "Not approved");
    ok("leave.reject audit written", Boolean(await AuditLog.findOne({ action: "leave.reject", targetId: String(suryaAdminLeave._id) })));
    const rejectNotif = await Notification.findOne({ user: suryaUser._id, type: "Leave Decision", relatedEntityId: suryaAdminLeave._id });
    ok("applicant notified of rejection", Boolean(rejectNotif) && rejectNotif.priority === "High");

    // ---------- 9. Non-pending decisions blocked ----------
    const approveAgain = await decide(admin, empManagerLeave._id, "Rejected");
    const rejectAgain = await decide(admin, suryaAdminLeave._id, "Approved");
    ok("decision on already Approved/Rejected request -> 400", approveAgain.status === 400 && rejectAgain.status === 400);
    const cancelApproved = await decide(emp, empManagerLeave._id, "Cancelled");
    ok("cancelling an already approved request -> 400", cancelApproved.status === 400);

    // ---------- 10. Applicant approving own leave (employee) + cancel permissions ----------
    const empOwnApprove = await decide(emp, empHrLeave._id, "Approved");
    ok("employee cannot approve own pending leave -> 403", empOwnApprove.status === 403 && /own leave/i.test(empOwnApprove.data.error || ""));

    const cancelRes = await apply(emp, { approvalAuthority: "HR", from: "2027-02-04", to: "2027-02-04" });
    const cancelLeave = cancelRes.data.leave;
    ok("employee creates pending request for cancellation test", cancelRes.status === 201);
    const otherCancel = await decide(athul, cancelLeave._id, "Cancelled");
    const adminCancel = await decide(admin, cancelLeave._id, "Cancelled");
    ok("other employee/admin cannot cancel someone else's request -> 403", otherCancel.status === 403 && adminCancel.status === 403);
    const ownCancel = await decide(emp, cancelLeave._id, "Cancelled");
    ok("applicant can cancel own pending request", ownCancel.status === 200 && ownCancel.data.leave.status === "Cancelled");
    const decideCancelled = await decide(hr, cancelLeave._id, "Approved");
    ok("cancelled request cannot be decided -> 400", decideCancelled.status === 400);

    // ---------- 11. Missing reporting manager ----------
    const missingMgr = await apply(nomgr, { approvalAuthority: "Manager", from: "2027-02-05", to: "2027-02-05" });
    ok("employee -> Manager without manager -> clear 400", missingMgr.status === 400 && /reporting manager/i.test(missingMgr.data.error || ""), JSON.stringify(missingMgr.data));
    const hrMissingMgr = await apply(hr, { approvalAuthority: "Manager", from: "2027-02-06", to: "2027-02-06" });
    ok("HR -> Manager without manager -> clear 400", hrMissingMgr.status === 400 && /reporting manager/i.test(hrMissingMgr.data.error || ""));

    // ---------- 12. Approvals endpoint scoping + tabs ----------
    const rohithQueueRes = await apply(emp, { approvalAuthority: "Manager", from: "2027-02-07", to: "2027-02-07" });
    const rohithQueue = rohithQueueRes.data.leave;
    const rohithPendingHrRes = await apply(emp, { approvalAuthority: "HR", from: "2027-02-08", to: "2027-02-08" });
    const rohithPendingHr = rohithPendingHrRes.data.leave;
    const jayaPendingAdminRes = await apply(hr, { approvalAuthority: "Admin", from: "2027-02-09", to: "2027-02-09" });
    const jayaPendingAdmin = jayaPendingAdminRes.data.leave;
    const otherMgrPendingRes = await apply(otheremp, { approvalAuthority: "Manager", from: "2027-02-10", to: "2027-02-10" });
    const otherMgrPending = otherMgrPendingRes.data.leave;
    ok("fresh pending requests created for approvals queue", [rohithQueueRes, rohithPendingHrRes, jayaPendingAdminRes, otherMgrPendingRes].every((r) => r.status === 201));

    const empApprovals = await api("GET", "/api/leaves/approvals", { access: emp.access });
    ok("employee cannot view approvals endpoint -> 403", empApprovals.status === 403);

    const mgrQueue = await api("GET", "/api/leaves/approvals", { access: mgr.access });
    const mgrQueueIds = (mgrQueue.data.leaves || []).map((l) => String(l._id));
    ok("manager approvals includes assigned reporting-line Manager request", mgrQueue.status === 200 && mgrQueueIds.includes(String(rohithQueue._id)));
    ok("manager approvals excludes HR/Admin/other-manager requests", !mgrQueueIds.includes(String(rohithPendingHr._id)) && !mgrQueueIds.includes(String(jayaPendingAdmin._id)) && !mgrQueueIds.includes(String(otherMgrPending._id)));
    ok("manager approvals excludes own requests", !mgrQueueIds.includes(String(suryaOwnHrLeave._id)));

    const mgr2Queue = await api("GET", "/api/leaves/approvals", { access: mgr2.access });
    const mgr2Ids = (mgr2Queue.data.leaves || []).map((l) => String(l._id));
    ok("second manager only sees own report's request", mgr2Queue.status === 200 && mgr2Ids.includes(String(otherMgrPending._id)) && !mgr2Ids.includes(String(rohithQueue._id)));

    const hrQueue = await api("GET", "/api/leaves/approvals", { access: hr.access });
    const hrQueueIds = (hrQueue.data.leaves || []).map((l) => String(l._id));
    ok("HR approvals includes HR-assigned pending only", hrQueue.status === 200 && hrQueueIds.includes(String(rohithPendingHr._id)) && !hrQueueIds.includes(String(rohithQueue._id)) && !hrQueueIds.includes(String(jayaPendingAdmin._id)) && !hrQueueIds.includes(String(otherMgrPending._id)));

    const adminQueue = await api("GET", "/api/leaves/approvals", { access: admin.access });
    const adminQueueIds = (adminQueue.data.leaves || []).map((l) => String(l._id));
    ok("Admin approvals sees every pending request for override", adminQueue.status === 200 && [rohithQueue, rohithPendingHr, jayaPendingAdmin, otherMgrPending].every((l) => adminQueueIds.includes(String(l._id))));
    ok("Admin pending queue excludes decided requests", !adminQueueIds.includes(String(suryaOwnHrLeave._id)) && !adminQueueIds.includes(String(empManagerLeave._id)));

    const mgrApproved = await api("GET", "/api/leaves/approvals?status=Approved", { access: mgr.access });
    const mgrApprovedIds = (mgrApproved.data.leaves || []).map((l) => String(l._id));
    ok("manager Approved tab shows assigned Manager-authority history", mgrApproved.status === 200 && mgrApprovedIds.includes(String(hrMgrLeave._id)) && mgrApprovedIds.includes(String(empManagerLeave._id)));
    const mgrRejected = await api("GET", "/api/leaves/approvals?status=Rejected", { access: mgr.access });
    const mgrRejectedIds = (mgrRejected.data.leaves || []).map((l) => String(l._id));
    ok("manager Rejected tab excludes Admin-assigned rejection", !mgrRejectedIds.includes(String(suryaAdminLeave._id)));
    const hrApproved = await api("GET", "/api/leaves/approvals?status=Approved", { access: hr.access });
    ok("HR Approved tab shows HR-assigned history", (hrApproved.data.leaves || []).some((l) => String(l._id) === String(suryaOwnHrLeave._id)));
    const adminRejected = await api("GET", "/api/leaves/approvals?status=Rejected", { access: admin.access });
    ok("Admin Rejected tab shows Admin-decided history", (adminRejected.data.leaves || []).some((l) => String(l._id) === String(suryaAdminLeave._id)));
    const badTab = await api("GET", "/api/leaves/approvals?status=Cancelled", { access: admin.access });
    ok("approvals invalid status tab -> 400", badTab.status === 400);

    // ---------- 13. Leave balance: deduct only on Approved; self-approved also counts ----------
    const year = new Date().getFullYear();
    const bal0 = await api("GET", "/api/leaves/balance", { access: nomgr.access });
    const casual0 = (bal0.data.balances || []).find((b) => b.type === "Casual Leave");
    const nomgrPendingRes = await apply(nomgr, {
      approvalAuthority: "HR",
      from: `${year}-12-01`,
      to: `${year}-12-02`,
      to2: undefined,
    });
    const nomgrLeave = nomgrPendingRes.data.leave;
    ok("no-manager employee can choose HR and gets pending request", nomgrPendingRes.status === 201 && nomgrLeave?.status === "Pending");
    const balPending = await api("GET", "/api/leaves/balance", { access: nomgr.access });
    const casualPending = (balPending.data.balances || []).find((b) => b.type === "Casual Leave");
    ok("pending leave does not increase used balance", casualPending.used === casual0.used && casualPending.pending === casual0.pending + 2 && casualPending.remaining === casual0.remaining - 2, JSON.stringify({ casual0, casualPending }));
    const approveNomgr = await decide(hr, nomgrLeave._id, "Approved", "Approved for balance");
    ok("HR approves nomgr leave", approveNomgr.status === 200 && approveNomgr.data.leave.status === "Approved");
    const balApproved = await api("GET", "/api/leaves/balance", { access: nomgr.access });
    const casualApproved = (balApproved.data.balances || []).find((b) => b.type === "Casual Leave");
    ok("Approved leave increases used and keeps remaining deducted", casualApproved.used === casual0.used + 2 && casualApproved.pending === casual0.pending && casualApproved.remaining === casual0.remaining - 2, JSON.stringify({ casual0, casualApproved }));

    const nomgrRejectRes = await apply(nomgr, {
      approvalAuthority: "HR",
      from: `${year}-12-04`,
      to: `${year}-12-04`,
    });
    const rejectNomgr = await decide(hr, nomgrRejectRes.data.leave._id, "Rejected", "Rejected for balance");
    const balRejected = await api("GET", "/api/leaves/balance", { access: nomgr.access });
    const casualRejected = (balRejected.data.balances || []).find((b) => b.type === "Casual Leave");
    ok("Rejected leave leaves used balance unchanged", rejectNomgr.status === 200 && casualRejected.used === casualApproved.used && casualRejected.pending === casualApproved.pending && casualRejected.remaining === casualApproved.remaining);

    const mgrBal0 = await api("GET", "/api/leaves/balance", { access: mgr.access });
    const sick0 = (mgrBal0.data.balances || []).find((b) => b.type === "Sick Leave");
    const mgrSelfBalance = await apply(mgr, {
      approvalAuthority: "Self",
      type: "Sick Leave",
      from: `${year}-12-05`,
      to: `${year}-12-05`,
    });
    const mgrBal1 = await api("GET", "/api/leaves/balance", { access: mgr.access });
    const sick1 = (mgrBal1.data.balances || []).find((b) => b.type === "Sick Leave");
    ok("self-approved leave deducts balance as Approved", mgrSelfBalance.status === 201 && mgrSelfBalance.data.leave.status === "Approved" && sick1.used === sick0.used + 1 && sick1.remaining === sick0.remaining - 1, JSON.stringify({ sick0, sick1 }));

    // ---------- 14. Legacy data compatibility / migration ----------
    const legacy = await Leave.create({
      employee: rohithEmp._id,
      type: "Casual Leave",
      from: new Date("2027-03-01"),
      to: new Date("2027-03-01"),
      days: 1,
      reason: "legacy row",
    });
    ok("legacy leave without new fields defaults safely", legacy.approvalAuthority === "Manager" && legacy.selfApproved === false && legacy.assignedApprover == null && legacy.decisionNote === undefined);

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
      "migration backfills safe defaults + assignedApprover without overwriting legacy data",
      migration.status === 0 &&
        migrated &&
        migrated.status === "Pending" &&
        migrated.approvalAuthority === "Manager" &&
        migrated.selfApproved === false &&
        migrated.decisionNote === "legacy note" &&
        migrated.managerNote === "legacy note" &&
        String(migrated.assignedApprover) === String(suryaUser._id),
      migration.status !== 0 ? migration.stderr || migration.stdout : "",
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
    ok("migration is idempotent on re-run", migrationAgain.status === 0, migrationAgain.stderr || migrationAgain.stdout || "");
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
  process.exitCode = 1;
});
