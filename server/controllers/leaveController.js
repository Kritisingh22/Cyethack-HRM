/* Leave API. Employees create/see their own requests; managers see & decide
 * their team's; HR/Admin see & manage everything. Approvals are role-gated
 * (leaves:approve) AND object-level scoped for managers. */
const Leave = require("../models/Leave");
const Employee = require("../models/Employee");
const User = require("../models/User");
const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const catchAsync = require("../utils/catchAsync");
const { logAudit } = require("../utils/audit");
const { userHasPermission } = require("../utils/permissions");
// Shared scoping (single source of truth — see utils/teamScope.js). Covers
// MANAGER's team, HR's assigned employees, PLUS any live approved access-request
// grant, and already includes the caller's own Employee record in every branch.
const { teamEmployeeIds } = require("../utils/teamScope");
const {
  APPROVAL_AUTHORITIES,
  isAdminRole,
  allowedAuthoritiesFor,
  defaultAuthorityFor,
  findLinkedUser,
  findEmployeeRecord,
  getReportingManager,
  activeUsersForAuthority,
  resolveApproverForCreate,
  decisionDenialReason,
  managedEmployeeIds,
} = require("../utils/leaveApproval");
const cfg = require("../config/env");

const SEES_ALL = ["ADMIN", "SUPER_ADMIN"];

async function myEmployee(user) {
  return Employee.findOne({
    $or: [{ user: user._id }, { employeeId: user.employeeId }],
  });
}

function leaveEmployeeId(leave) {
  return leave && leave.employee && leave.employee._id
    ? leave.employee._id
    : leave && leave.employee;
}

async function isOwnLeave(leave, user) {
  const applicant = await findLinkedUser(leave.employee);
  if (applicant && String(applicant._id) === String(user._id)) return true;
  if (
    user.employeeId &&
    leave.employee &&
    leave.employee.employeeId &&
    String(user.employeeId) === String(leave.employee.employeeId)
  ) {
    return true;
  }
  // Fallback for very old records whose employee has no linked user account.
  if (!applicant && leave.requestedBy && String(leave.requestedBy) === String(user._id)) {
    return true;
  }
  return false;
}

function fmtDate(value) {
  return new Date(value).toISOString().split("T")[0];
}

/* GET /api/leaves */
exports.list = catchAsync(async (req, res) => {
  // Check permission first
  if (
    !userHasPermission(req.user, "leaves:read") &&
    !userHasPermission(req.user, "leaves:read_own")
  ) {
    throw ApiError.forbidden(
      "You do not have permission to view leave records.",
    );
  }

  let filter = {};
  if (
    isAdminRole(req.user.role) &&
    userHasPermission(req.user, "leaves:read")
  ) {
    filter = {};
  } else if (req.user.role === "HR" || req.user.role === "MANAGER") {
    const ids = await teamEmployeeIds(req.user);
    const or = [{ employee: { $in: ids } }];
    if (req.user.role === "HR" && userHasPermission(req.user, "leaves:read")) {
      // HR users must see requests sent to the HR pool even when the employee
      // is not on their assigned roster, plus anything assigned/decided by them.
      or.push({ approvalAuthority: "HR" });
    }
    or.push({ assignedApprover: req.user._id }, { decidedBy: req.user._id });
    filter = { $or: or };
  } else {
    const me = await myEmployee(req.user);
    filter = { employee: me ? me._id : null };
  }
  if (req.query.status) filter.status = req.query.status;
  const leaves = await Leave.find(filter)
    .populate("employee", "employeeId fullName department")
    .populate("assignedApprover", "fullName role email")
    .populate("decidedBy", "fullName role email")
    .sort({ appliedOn: -1 })
    .limit(500);
  res.json({ count: leaves.length, leaves });
});

/* GET /api/leaves/approvals — requests assigned to the caller's role/person.
 * Pending (default): the actual approval queue. Admin/Super Admin get every
 * pending request because they can override any pending request.
 * Approved/Rejected: history scoped to requests assigned to the caller. */
exports.approvals = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, "leaves:approve")) {
    throw ApiError.forbidden("You do not have permission to view leave approvals.");
  }
  const status = req.query.status ? String(req.query.status) : "Pending";
  if (!["Pending", "Approved", "Rejected"].includes(status)) {
    throw ApiError.badRequest("status must be Pending, Approved or Rejected.");
  }

  const ownEmployee = await myEmployee(req.user);
  const conditions = [{ status }];
  if (ownEmployee) conditions.push({ employee: { $ne: ownEmployee._id } });

  if (isAdminRole(req.user.role)) {
    if (status === "Pending") {
      // Admin/Super Admin may override any pending leave request.
    } else {
      conditions.push({
        $or: [{ approvalAuthority: "Admin" }, { decidedBy: req.user._id }],
      });
    }
  } else if (req.user.role === "HR") {
    // HR's role pool plus any Manager-authority request specifically assigned
    // to this HR user because they are the employee's reporting manager.
    conditions.push({
      $or: [{ approvalAuthority: "HR" }, { assignedApprover: req.user._id }],
    });
  } else if (req.user.role === "MANAGER") {
    const managedIds = await managedEmployeeIds(req.user);
    const or = [{ assignedApprover: req.user._id }];
    if (managedIds.length) or.push({ employee: { $in: managedIds } });
    conditions.push({ approvalAuthority: "Manager" }, { $or: or });
  } else {
    throw ApiError.forbidden("You do not have permission to view leave approvals.");
  }

  const leaves = await Leave.find({ $and: conditions })
    .populate("employee", "employeeId fullName department")
    .populate("assignedApprover", "fullName role email")
    .populate("decidedBy", "fullName role email")
    .sort({ appliedOn: -1 })
    .limit(500);
  res.json({ count: leaves.length, leaves });
});

/* POST /api/leaves — authenticated users apply for themselves. Admin/Super
 * Admin may file on behalf of another non-admin employee, but the target
 * employee's role determines the allowed approval authorities. */
exports.create = catchAsync(async (req, res) => {
  if (
    !userHasPermission(req.user, "leaves:write") &&
    !userHasPermission(req.user, "leaves:write_own")
  ) {
    throw ApiError.forbidden(
      "You do not have permission to create leave requests.",
    );
  }

  const ownEmployee = await myEmployee(req.user);
  let employee;
  if (req.body.employee && isAdminRole(req.user.role)) {
    employee = await findEmployeeRecord(req.body.employee);
    if (!employee) throw ApiError.badRequest("Selected employee was not found.");
  } else {
    employee = ownEmployee;
  }
  if (!employee) {
    throw ApiError.badRequest("No employee record linked to your account.");
  }

  const linkedUser = await findLinkedUser(employee);
  const isSelfRequest =
    (ownEmployee && String(ownEmployee._id) === String(employee._id)) ||
    Boolean(linkedUser && String(linkedUser._id) === String(req.user._id));
  const applicantUser = isSelfRequest ? req.user : linkedUser;
  if (!applicantUser) {
    throw ApiError.badRequest(
      "The employee record has no linked user account to act as applicant.",
    );
  }

  // Admin/Super Admin accounts may only file their own leave; filing on behalf
  // of another employee uses that target employee's role and authority rules.
  if (isAdminRole(applicantUser.role) && !isSelfRequest) {
    throw ApiError.badRequest("Admin leave can only be filed for your own account.");
  }

  // Server computes the duration — a client-supplied `days` is never trusted.
  const from = new Date(req.body.from);
  const to = new Date(req.body.to);
  if (isNaN(from.getTime()) || isNaN(to.getTime()))
    throw ApiError.badRequest("Valid from and to dates are required.");
  if (from > to)
    throw ApiError.badRequest(
      'Leave "from" date must be on or before the "to" date.',
    );
  const halfDay = !!req.body.halfDay;
  const days = halfDay ? 0.5 : Math.floor((to - from) / 86400000) + 1; // inclusive day count

  const allowed = allowedAuthoritiesFor(applicantUser.role, isSelfRequest);
  const requestedAuthority = req.body.approvalAuthority;
  const approvalAuthority =
    requestedAuthority === undefined ||
    requestedAuthority === null ||
    requestedAuthority === ""
      ? defaultAuthorityFor(applicantUser.role, isSelfRequest)
      : String(requestedAuthority);

  if (!APPROVAL_AUTHORITIES.includes(approvalAuthority) || !allowed.includes(approvalAuthority)) {
    throw ApiError.badRequest(
      `approvalAuthority "${approvalAuthority}" is not allowed for ${applicantUser.role} leave. Allowed: ${allowed.join(", ") || "none"}.`,
    );
  }

  const { assignedApprover } = await resolveApproverForCreate(
    employee,
    approvalAuthority,
    applicantUser,
  );
  const selfApproved = approvalAuthority === "Self";
  const now = new Date();

  const leave = await Leave.create({
    employee: employee._id,
    requestedBy: req.user._id,
    type: req.body.type,
    from,
    to,
    days, // server-calculated; any client-provided value is ignored
    halfDay,
    reason: req.body.reason,
    status: selfApproved ? "Approved" : "Pending",
    approvalAuthority,
    assignedApprover,
    selfApproved,
    ...(selfApproved
      ? {
          decidedBy: applicantUser._id,
          decidedAt: now,
          decisionNote: "Self-approved",
          managerNote: "Self-approved",
        }
      : {}),
  });

  const who = employee.fullName || employee.employeeId || String(employee._id);
  await logAudit(req, {
    action: "leave.apply",
    targetType: "Leave",
    targetId: leave._id,
    description: `${who} applied for ${leave.type} (${fmtDate(leave.from)} to ${fmtDate(leave.to)}), approval authority: ${approvalAuthority}`,
  });
  if (selfApproved) {
    await logAudit(req, {
      action: "leave.self_approve",
      targetType: "Leave",
      targetId: leave._id,
      description: `Self-approved ${leave.type} leave for ${who}`,
    });
  } else {
    await notifyApprovers(leave, approvalAuthority, assignedApprover, applicantUser._id);
  }

  res.status(201).json({ leave });
});

/* PUT /api/leaves/:id — decide a pending request or cancel own pending request. */
exports.update = catchAsync(async (req, res) => {
  const leave = await Leave.findById(req.params.id).populate(
    "employee",
    "employeeId fullName manager reportingManagerId user",
  );
  if (!leave) throw ApiError.notFound("Leave request not found.");
  const action = req.body.status; // Approved | Rejected | Cancelled
  if (!["Approved", "Rejected", "Cancelled"].includes(action)) {
    throw ApiError.badRequest("status must be Approved, Rejected or Cancelled.");
  }

  const ownLeave = await isOwnLeave(leave, req.user);

  if (action === "Cancelled") {
    if (leave.status !== "Pending") {
      throw ApiError.badRequest("Only pending leave requests can be cancelled.");
    }
    if (!ownLeave) {
      throw ApiError.forbidden("You can only cancel your own pending leave request.");
    }
    leave.status = "Cancelled";
    leave.decidedBy = req.user._id;
    leave.decidedAt = new Date();
    const cancelNote =
      req.body.decisionNote !== undefined
        ? req.body.decisionNote
        : req.body.managerNote;
    if (cancelNote !== undefined) {
      leave.decisionNote = cancelNote == null ? "" : String(cancelNote).trim();
      leave.managerNote = leave.decisionNote;
    }
    await leave.save();

    await notifyEmployeeOfDecision(leave, action);
    await logAudit(req, {
      action: "leave.cancel",
      targetType: "Leave",
      targetId: leave._id,
      description: `Cancelled pending ${leave.type} leave for ${leave.employee?.employeeId || leave.employee}`,
    });
    return res.json({ leave });
  }

  // Approved / Rejected
  if (leave.status !== "Pending") {
    throw ApiError.badRequest(
      `Only pending leave requests can be approved or rejected. This request is already ${leave.status}.`,
    );
  }
  if (leave.approvalAuthority === "Self") {
    throw ApiError.badRequest("Self-approved leave requests cannot be decided.");
  }
  if (ownLeave) {
    throw ApiError.forbidden(
      "You cannot approve or reject your own leave request.",
    );
  }
  if (!userHasPermission(req.user, "leaves:approve")) {
    throw ApiError.forbidden(
      "You do not have permission to approve/reject leave requests.",
    );
  }

  const denial = await decisionDenialReason(leave, req.user, leave.employee);
  if (denial) throw ApiError.forbidden(denial);

  leave.status = action;
  leave.decidedBy = req.user._id;
  leave.decidedAt = new Date();
  leave.selfApproved = false;
  const note =
    req.body.decisionNote !== undefined
      ? req.body.decisionNote
      : req.body.managerNote;
  if (note !== undefined) {
    leave.decisionNote = note == null ? "" : String(note).trim();
    // Keep legacy managerNote mirrored for older clients/data.
    leave.managerNote = leave.decisionNote;
  }
  await leave.save();

  await notifyEmployeeOfDecision(leave, action);

  const who =
    (leave.employee && (leave.employee.fullName || leave.employee.employeeId)) ||
    leave.employee;
  await logAudit(req, {
    action: action === "Approved" ? "leave.approve" : "leave.reject",
    targetType: "Leave",
    targetId: leave._id,
    description: `${action} leave for ${who}${leave.decisionNote ? ` — ${leave.decisionNote}` : ""}`,
  });
  res.json({ leave });
});

/* GET /api/leaves/calendar — returns leave data aggregated by date for calendar view.
 * Scoped the same as list: Employee sees own, Manager sees team, HR/Admin sees all. */
exports.calendar = catchAsync(async (req, res) => {
  // Check permission first
  if (
    !userHasPermission(req.user, "leaves:read") &&
    !userHasPermission(req.user, "leaves:read_own")
  ) {
    throw ApiError.forbidden(
      "You do not have permission to view leave calendar.",
    );
  }

  let filter = {};
  if (
    SEES_ALL.includes(req.user.role) &&
    userHasPermission(req.user, "leaves:read")
  ) {
    filter = {};
  } else if (req.user.role === "HR" || req.user.role === "MANAGER") {
    const ids = await teamEmployeeIds(req.user);
    filter = { employee: { $in: ids } };
  } else {
    const me = await myEmployee(req.user);
    filter = { employee: me ? me._id : null };
  }
  if (req.query.status) filter.status = req.query.status;

  const leaves = await Leave.find(filter)
    .populate("employee", "employeeId fullName department")
    .sort({ from: 1 });

  // Transform into date-keyed map for calendar rendering
  const byDate = {};
  for (const l of leaves) {
    const from = new Date(l.from);
    const to = new Date(l.to);
    for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
      const key = d.toISOString().split("T")[0]; // YYYY-MM-DD
      if (!byDate[key]) byDate[key] = [];
      byDate[key].push({
        _id: l._id,
        type: l.type,
        status: l.status,
        employee: l.employee,
        halfDay: l.halfDay,
        days: l.days,
        from: l.from,
        to: l.to,
        reason: l.reason,
        approvalAuthority: l.approvalAuthority,
      });
    }
  }

  res.json({ byDate });
});

/* DELETE /api/leaves/:id — HR/Admin only (route-guarded) */
exports.remove = catchAsync(async (req, res) => {
  // Check permission
  if (!userHasPermission(req.user, "leaves:delete")) {
    throw ApiError.forbidden(
      "You do not have permission to delete leave requests.",
    );
  }
  const leave = await Leave.findByIdAndDelete(req.params.id);
  if (!leave) throw ApiError.notFound("Leave request not found.");
  res.json({ ok: true });
});

// Helper: Notify the chosen approver (person or role pool) when leave is created.
async function notifyApprovers(leave, approvalAuthority, assignedApprover, applicantUserId) {
  try {
    const employee = await Employee.findById(leaveEmployeeId(leave))
      .populate("user", "_id email fullName")
      .lean();
    if (!employee) return;

    let recipients = [];
    if (approvalAuthority === "Manager") {
      if (assignedApprover) {
        const managerUser = await User.findById(assignedApprover)
          .select("_id status")
          .lean();
        if (managerUser && managerUser.status === "active") recipients = [managerUser];
      } else {
        const { managerUser } = await getReportingManager(employee);
        if (managerUser && managerUser.status === "active") recipients = [managerUser];
      }
    } else if (approvalAuthority === "HR" || approvalAuthority === "Admin") {
      recipients = await activeUsersForAuthority(approvalAuthority);
    }

    const applicantId = applicantUserId || employee.user?._id;
    recipients = recipients.filter(
      (u) => String(u._id) !== String(applicantId),
    );
    if (!recipients.length) return;

    const dateRange = `${fmtDate(leave.from)} to ${fmtDate(leave.to)}`;
    const notifications = recipients.map((recipient) => ({
      user: recipient._id,
      type: "Leave Request",
      title: `New Leave Request — ${employee.fullName || employee.employeeId}`,
      message: `${employee.fullName} (${employee.employeeId}) has requested ${leave.type} from ${dateRange}. Approval authority: ${approvalAuthority}.`,
      relatedEntityType: "Leave",
      relatedEntityId: leave._id,
      channels: { inApp: true, email: false },
      priority: "Normal",
      metadata: { leaveId: leave._id, approvalAuthority },
    }));
    await Notification.insertMany(notifications);
  } catch (err) {
    console.error("[Leave] Failed to notify approvers:", err.message);
  }
}

// Helper: Notify employee of leave decision (approve / reject / cancel).
async function notifyEmployeeOfDecision(leave, action) {
  try {
    const employee = await Employee.findById(leaveEmployeeId(leave))
      .populate("user", "_id email fullName")
      .lean();
    if (!employee) return;
    let recipientId = employee.user?._id;
    if (!recipientId && employee.employeeId) {
      const linked = await User.findOne({ employeeId: employee.employeeId })
        .select("_id")
        .lean();
      recipientId = linked?._id;
    }
    if (!recipientId) return;

    const note = leave.decisionNote ? ` Note: ${leave.decisionNote}` : "";
    await Notification.create({
      user: recipientId,
      type: "Leave Decision",
      title: `Leave Request ${action} — ${leave.type}`,
      message: `Your ${leave.type} request from ${fmtDate(leave.from)} to ${fmtDate(leave.to)} has been ${action.toLowerCase()}.${note}`,
      relatedEntityType: "Leave",
      relatedEntityId: leave._id,
      channels: { inApp: true, email: false },
      priority: action === "Approved" ? "Normal" : "High",
      metadata: { leaveId: leave._id, action },
    });
  } catch (err) {
    console.error("[Leave] Failed to notify employee:", err.message);
  }
}

/* GET /api/leaves/balance — the caller's OWN leave balance for the current year.
 * Entitlements are a company policy (override with LEAVE_ENTITLEMENT_JSON in .env,
 * e.g. {"Casual Leave":10,"Sick Leave":8,"Earned Leave":18}). Unpaid leave is uncapped. */
const DEFAULT_ENTITLEMENT = cfg.LEAVE_ENTITLEMENTS;
function entitlement() { return DEFAULT_ENTITLEMENT; }
exports.balance = catchAsync(async (req, res) => {
  const me = await myEmployee(req.user);
  if (!me) return res.json({ year: new Date().getFullYear(), balances: [] });
  const year = new Date().getFullYear();
  const rows = await Leave.aggregate([
    { $match: { employee: me._id, status: { $in: ["Approved", "Pending"] }, from: { $gte: new Date(year + "-01-01"), $lte: new Date(year + "-12-31T23:59:59Z") } } },
    { $group: { _id: { type: "$type", status: "$status" }, days: { $sum: "$days" } } },
  ]);
  const ent = entitlement();
  const types = ["Casual Leave", "Sick Leave", "Earned Leave", "Unpaid Leave"];
  const balances = types.map((type) => {
    const used = (rows.find((r) => r._id.type === type && r._id.status === "Approved") || {}).days || 0;
    const pending = (rows.find((r) => r._id.type === type && r._id.status === "Pending") || {}).days || 0;
    const total = ent[type] === undefined ? null : ent[type];
    return { type, total, used, pending, remaining: total === null ? null : Math.max(0, total - used - pending) };
  });
  res.json({ year, balances });
});
