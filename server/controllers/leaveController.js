/* Leave API — database-backed, role-based and selected-approver-only.
 *
 * New requests always name ONE individual authorized approver. Only that
 * selected user may approve/reject; there is no self-approval and no Admin
 * override for requests assigned to somebody else. Legacy rows with a null
 * assignedApprover keep a safe role/reporting-manager fallback (see
 * utils/leaveApproval.js).
 */
const mongoose = require("mongoose");
const Leave = require("../models/Leave");
const Employee = require("../models/Employee");
const User = require("../models/User");
const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const catchAsync = require("../utils/catchAsync");
const { logAudit } = require("../utils/audit");
const { userHasPermission } = require("../utils/permissions");
const { teamEmployeeIds } = require("../utils/teamScope");
const {
  isAdminRole,
  roleLabel,
  findLinkedUser,
  findEmployeeRecord,
  getReportingManager,
  listEligibleApprovers,
  resolveApproverForCreate,
  decisionDenialReason,
  managedEmployeeIds,
} = require("../utils/leaveApproval");
const cfg = require("../config/env");
const { putObject, createObjectKey, getObjectStream, removeObject } = require("../services/storage");
const { resolveDocumentStream, sendDocumentStream } = require("../utils/documentStream");
const { bytesMatchDeclared } = require("../middleware/upload");
const redactSensitive = require("../utils/redactSensitive");

const LEAVE_TYPES = ["Casual Leave", "Sick Leave", "Earned Leave", "Unpaid Leave"];
const LEAVE_STATUSES = ["Pending", "Approved", "Rejected", "Cancelled"];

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

function idString(value) {
  if (!value) return null;
  if (typeof value === "object" && value._id) return String(value._id);
  return String(value);
}

async function isOwnLeave(leave, user) {
  if (!leave || !user) return false;
  const employee = leave.employee;
  if (employee && typeof employee === "object" && employee.user) {
    if (String(employee.user) === String(user._id)) return true;
  }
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

function leavePopulate(query) {
  return query
    .populate("employee", "employeeId fullName department designation email manager reportingManagerId user")
    .populate("assignedApprover", "fullName role email employeeId")
    .populate("decidedBy", "fullName role email");
}

function fmtDate(value) {
  return new Date(value).toISOString().split("T")[0];
}

function dateOnlyKey(date) {
  return date.toISOString().slice(0, 10);
}

async function visibleFilterForUser(user) {
  if (isAdminRole(user.role) && userHasPermission(user, "leaves:read")) {
    return {};
  }
  if (user.role === "HR" || user.role === "MANAGER") {
    const ids = await teamEmployeeIds(user);
    const or = [
      { employee: { $in: ids } },
      { assignedApprover: user._id },
      { decidedBy: user._id },
    ];
    return { $or: or };
  }
  const me = await myEmployee(user);
  return { employee: me ? me._id : null };
}

async function canViewLeave(user, leave) {
  if (!leave || !user) return false;
  if (await isOwnLeave(leave, user)) return true;
  if (isAdminRole(user.role) && userHasPermission(user, "leaves:read")) return true;
  const assignedId = idString(leave.assignedApprover);
  if (assignedId && assignedId === String(user._id)) return true;
  const decidedId = idString(leave.decidedBy);
  if (decidedId && decidedId === String(user._id)) return true;
  if (user.role === "HR" || user.role === "MANAGER") {
    const ids = await teamEmployeeIds(user);
    const empId = leaveEmployeeId(leave);
    if (empId && ids.some((id) => String(id) === String(empId))) return true;
  }
  return false;
}

function validateStatusQuery(status) {
  if (status === undefined || status === null || status === "") return null;
  const value = String(status);
  if (!LEAVE_STATUSES.includes(value)) {
    throw ApiError.badRequest("status must be Pending, Approved, Rejected or Cancelled.");
  }
  return value;
}

/* GET /api/leaves — scoped: own / team + assigned / all (Admin). */
exports.list = catchAsync(async (req, res) => {
  if (
    !userHasPermission(req.user, "leaves:read") &&
    !userHasPermission(req.user, "leaves:read_own")
  ) {
    throw ApiError.forbidden("You do not have permission to view leave records.");
  }
  const filter = await visibleFilterForUser(req.user);
  const status = validateStatusQuery(req.query.status);
  if (status) filter.status = status;

  const leaves = await leavePopulate(
    Leave.find(filter)
      .sort({ appliedOn: -1 })
      .limit(500),
  );
  res.json({ count: leaves.length, leaves });
});

/* GET /api/leaves/my — the caller's own requests (all statuses). */
exports.my = catchAsync(async (req, res) => {
  if (
    !userHasPermission(req.user, "leaves:read") &&
    !userHasPermission(req.user, "leaves:read_own")
  ) {
    throw ApiError.forbidden("You do not have permission to view leave records.");
  }
  const me = await myEmployee(req.user);
  const status = validateStatusQuery(req.query.status);
  const filter = { employee: me ? me._id : null };
  if (status) filter.status = status;
  const leaves = await leavePopulate(
    Leave.find(filter)
      .sort({ appliedOn: -1 })
      .limit(500),
  );
  res.json({ count: leaves.length, leaves });
});

/* GET /api/leaves/eligible-approvers (alias: /approvers) — individual
 * authorized approvers for the caller, derived from the applicant's role. */
exports.approvers = catchAsync(async (req, res) => {
  if (
    !userHasPermission(req.user, "leaves:read") &&
    !userHasPermission(req.user, "leaves:read_own") &&
    !userHasPermission(req.user, "leaves:write") &&
    !userHasPermission(req.user, "leaves:write_own")
  ) {
    throw ApiError.forbidden("You do not have permission to view leave approvers.");
  }
  const ownEmployee = await myEmployee(req.user);
  const approvers = await listEligibleApprovers({
    applicantRole: req.user.role,
    applicantUserId: req.user._id,
    employee: ownEmployee,
  });
  res.json({
    applicantRole: req.user.role,
    required: true,
    count: approvers.length,
    approvers,
  });
});

/* GET /api/leaves/approvals — strictly the selected approver's queue.
 * Pending: only requests whose assignedApprover is the caller.
 * Approved/Rejected: requests assigned to or decided by the caller. */
exports.approvals = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, "leaves:approve")) {
    throw ApiError.forbidden("You do not have permission to view leave approvals.");
  }
  const status = req.query.status ? String(req.query.status) : "Pending";
  if (!["Pending", "Approved", "Rejected"].includes(status)) {
    throw ApiError.badRequest("status must be Pending, Approved or Rejected.");
  }

  const ownEmployee = await myEmployee(req.user);
  const ownEmployeeId = ownEmployee ? ownEmployee._id : null;
  const conditions = [{ status }, { approvalAuthority: { $ne: "Self" } }, { selfApproved: { $ne: true } }];
  if (ownEmployeeId) conditions.push({ employee: { $ne: ownEmployeeId } });

  if (status === "Pending") {
    const or = [{ assignedApprover: req.user._id }];
    // Safe compatibility for legacy pending rows created before individual
    // assignment existed. New requests always have assignedApprover set.
    if (req.user.role === "MANAGER") {
      const managedIds = await managedEmployeeIds(req.user);
      if (managedIds.length) {
        or.push({
          assignedApprover: null,
          approvalAuthority: "Manager",
          employee: { $in: managedIds },
        });
      }
    } else if (req.user.role === "HR") {
      or.push({ assignedApprover: null, approvalAuthority: "HR" });
    } else if (isAdminRole(req.user.role)) {
      or.push({ assignedApprover: null, approvalAuthority: "Admin" });
    }
    conditions.push({ $or: or });
  } else {
    conditions.push({
      $or: [{ assignedApprover: req.user._id }, { decidedBy: req.user._id }],
    });
  }

  const leaves = await leavePopulate(
    Leave.find({ $and: conditions })
      .sort({ appliedOn: -1 })
      .limit(500),
  );
  res.json({ count: leaves.length, leaves });
});

/* GET /api/leaves/stats — database-derived leave statistics for the caller. */
exports.stats = catchAsync(async (req, res) => {
  if (
    !userHasPermission(req.user, "leaves:read") &&
    !userHasPermission(req.user, "leaves:read_own")
  ) {
    throw ApiError.forbidden("You do not have permission to view leave statistics.");
  }
  const visible = await Leave.find(await visibleFilterForUser(req.user))
    .select("employee status type days from to assignedApprover approvalAuthority selfApproved")
    .lean();
  const ownEmployee = await myEmployee(req.user);
  const ownId = ownEmployee ? String(ownEmployee._id) : null;
  const today = new Date().toISOString().slice(0, 10);

  const byStatus = { Pending: 0, Approved: 0, Rejected: 0, Cancelled: 0 };
  const byType = {};
  const myByStatus = { Pending: 0, Approved: 0, Rejected: 0, Cancelled: 0 };
  let myTotalDays = 0;
  let onLeaveToday = 0;
  for (const l of visible) {
    if (byStatus[l.status] !== undefined) byStatus[l.status] += 1;
    byType[l.type] = (byType[l.type] || 0) + 1;
    if (ownId && String(l.employee) === ownId) {
      if (myByStatus[l.status] !== undefined) myByStatus[l.status] += 1;
      if (l.status === "Approved") myTotalDays += Number(l.days || 0);
    }
    if (l.status === "Approved") {
      const from = new Date(l.from).toISOString().slice(0, 10);
      const to = new Date(l.to).toISOString().slice(0, 10);
      if (today >= from && today <= to) onLeaveToday += 1;
    }
  }
  const pendingAssignedToMe = await Leave.countDocuments({
    assignedApprover: req.user._id,
    status: "Pending",
    approvalAuthority: { $ne: "Self" },
    selfApproved: { $ne: true },
    ...(ownEmployee ? { employee: { $ne: ownEmployee._id } } : {}),
  });

  res.json({
    stats: {
      total: visible.length,
      byStatus,
      byType,
      pending: byStatus.Pending,
      approved: byStatus.Approved,
      rejected: byStatus.Rejected,
      cancelled: byStatus.Cancelled,
      pendingAssignedToMe,
      assignedToMe: { pending: pendingAssignedToMe },
      onLeaveToday,
      my: {
        total: Object.values(myByStatus).reduce((a, b) => a + b, 0),
        byStatus: myByStatus,
        approvedDays: myTotalDays,
      },
      year: new Date().getFullYear(),
    },
  });
});

/* GET /api/leaves/:id — full request details for authorized viewers. */
exports.getOne = catchAsync(async (req, res) => {
  if (
    !userHasPermission(req.user, "leaves:read") &&
    !userHasPermission(req.user, "leaves:read_own")
  ) {
    throw ApiError.forbidden("You do not have permission to view leave records.");
  }
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw ApiError.notFound("Leave request not found.");
  }
  const leave = await leavePopulate(Leave.findById(req.params.id));
  if (!leave) throw ApiError.notFound("Leave request not found.");
  if (!(await canViewLeave(req.user, leave))) {
    throw ApiError.forbidden("You do not have permission to view this leave request.");
  }
  res.json({ leave });
});

/* POST /api/leaves — employee files for self; Admin/Super Admin may file for
 * another non-admin employee using that employee's role rules. */
exports.create = catchAsync(async (req, res) => {
  if (!req.body || typeof req.body !== "object") req.body = {};
  if (
    !userHasPermission(req.user, "leaves:write") &&
    !userHasPermission(req.user, "leaves:write_own")
  ) {
    throw ApiError.forbidden("You do not have permission to create leave requests.");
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
  if (isAdminRole(applicantUser.role) && !isSelfRequest) {
    throw ApiError.badRequest("Admin leave can only be filed for your own account.");
  }

  // Required fields and server-side validation.
  const type = typeof req.body.type === "string" ? req.body.type.trim() : "";
  if (!LEAVE_TYPES.includes(type)) {
    throw ApiError.badRequest(`Leave type must be one of: ${LEAVE_TYPES.join(", ")}.`);
  }
  const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
  if (!reason) throw ApiError.badRequest("A reason for leave is required.");
  if (reason.length > 2000) throw ApiError.badRequest("Reason is too long (maximum 2000 characters).");

  const from = new Date(req.body.from);
  const to = new Date(req.body.to);
  if (isNaN(from.getTime()) || isNaN(to.getTime())) {
    throw ApiError.badRequest("Valid from and to dates are required.");
  }
  if (from > to) {
    throw ApiError.badRequest('Leave "from" date must be on or before the "to" date.');
  }
  const halfDay = req.body.halfDay === true || req.body.halfDay === "true";
  if (halfDay && dateOnlyKey(from) !== dateOnlyKey(to)) {
    throw ApiError.badRequest("Half-day leave must use the same start and end date.");
  }
  // Server computes duration — a client-supplied `days` is never trusted.
  const days = halfDay ? 0.5 : Math.floor((to - from) / 86400000) + 1;

  const rawApproverInput =
    req.body.selectedApproverId ??
    req.body.assignedApproverId ??
    req.body.approverId ??
    req.body.approverUserId ??
    req.body.assignedApprover ??
    req.body.selectedApprover ??
    req.body.approver;
  const rawAuthority = req.body.approvalAuthority;

  // Every new request must name one authorized individual approver. Legacy
  // role-pool/self fallbacks are reserved for pre-migration DB records only.
  const resolved = await resolveApproverForCreate({
    employee,
    applicantUser,
    approverUserId: rawApproverInput,
    approvalAuthority: rawAuthority,
    isSelfRequest,
    allowLegacyFallback: false,
  });

  const emergencyContact =
    typeof req.body.emergencyContact === "string"
      ? req.body.emergencyContact.trim().slice(0, 100)
      : undefined;

  let leave;
  try {
    leave = await Leave.create({
      employee: employee._id,
      requestedBy: req.user._id,
      applicantRole: applicantUser.role,
      type,
      from,
      to,
      days,
      halfDay,
      reason,
      ...(emergencyContact ? { emergencyContact } : {}),
      status: "Pending",
      approvalAuthority: resolved.approvalAuthority,
      assignedApprover: resolved.assignedApprover,
      assignedApproverRole: resolved.assignedApproverRole,
      selfApproved: false,
    });
  } catch (err) {
    if (err && err.name === "ValidationError") {
      const first = Object.values(err.errors || {})[0];
      throw ApiError.badRequest(first ? first.message : "Leave request details are invalid.");
    }
    if (err && err.name === "CastError") {
      throw ApiError.badRequest("Leave request details are invalid.");
    }
    throw err;
  }

  const who = employee.fullName || employee.employeeId || String(employee._id);
  const approverName = resolved.approverUser?.fullName || "Selected approver";
  await logAudit(req, {
    action: "leave.apply",
    targetType: "Leave",
    targetId: leave._id,
    description: `${who} applied for ${leave.type} (${fmtDate(leave.from)} to ${fmtDate(leave.to)}), sent to ${approverName} (${roleLabel(resolved.assignedApproverRole)})`,
    metadata: {
      selectedApproverId: String(resolved.assignedApprover),
      selectedApproverRole: resolved.assignedApproverRole,
      approvalAuthority: resolved.approvalAuthority,
    },
  });
  await notifyAssignedApprover(leave, resolved.approverUser, employee, applicantUser._id);

  res.status(201).json({ leave });
});

function extractDecisionNote(body) {
  for (const key of [
    "decisionNote",
    "approvalRemarks",
    "rejectionRemarks",
    "remarks",
    "comment",
    "cancelReason",
    "managerNote",
    "note",
  ]) {
    if (body[key] !== undefined) {
      return body[key] === null ? "" : String(body[key]).trim();
    }
  }
  return undefined;
}

/* PUT /api/leaves/:id — approve, reject, or cancel. Only the selected
 * approver may decide; only the applicant may cancel their own pending row. */
exports.update = catchAsync(async (req, res) => {
  if (!req.body || typeof req.body !== "object") req.body = {};
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw ApiError.notFound("Leave request not found.");
  }
  const leave = await leavePopulate(Leave.findById(req.params.id));
  if (!leave) throw ApiError.notFound("Leave request not found.");
  const action = req.body.status;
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
    const cancelNote = extractDecisionNote(req.body);
    const set = {
      status: "Cancelled",
      decidedBy: req.user._id,
      decidedByRole: req.user.role,
      decidedAt: new Date(),
      selfApproved: false,
    };
    if (cancelNote !== undefined) {
      set.decisionNote = cancelNote;
      set.managerNote = cancelNote;
    }
    const updated = await Leave.findOneAndUpdate(
      { _id: leave._id, status: "Pending" },
      { $set: set },
      { new: true },
    );
    if (!updated) {
      const latest = await Leave.findById(leave._id).select("status").lean();
      if (!latest) throw ApiError.notFound("Leave request not found.");
      throw ApiError.badRequest(`Only pending leave requests can be cancelled. This request is already ${latest.status}.`);
    }

    await notifyEmployeeOfDecision(updated, "Cancelled", req.user);
    const who = leave.employee?.fullName || leave.employee?.employeeId || String(leave.employee);
    await logAudit(req, {
      action: "leave.cancel",
      targetType: "Leave",
      targetId: updated._id,
      description: `${req.user.fullName || req.user.email} cancelled pending ${updated.type} leave for ${who}`,
      metadata: { actorId: String(req.user._id), actorRole: req.user.role },
    });
    return res.json({ leave: updated });
  }

  // Approved / Rejected
  if (leave.status !== "Pending") {
    throw ApiError.badRequest(
      `Only pending leave requests can be approved or rejected. This request is already ${leave.status}.`,
    );
  }
  if (leave.approvalAuthority === "Self" || leave.selfApproved) {
    throw ApiError.badRequest("Self-approved leave requests cannot be decided.");
  }
  if (ownLeave) {
    throw ApiError.forbidden("You cannot approve or reject your own leave request.");
  }
  if (!userHasPermission(req.user, "leaves:approve")) {
    throw ApiError.forbidden("You do not have permission to approve/reject leave requests.");
  }
  const denial = await decisionDenialReason(leave, req.user, leave.employee);
  if (denial) throw ApiError.forbidden(denial);

  const note = extractDecisionNote(req.body);
  const set = {
    status: action,
    decidedBy: req.user._id,
    decidedByRole: req.user.role,
    decidedAt: new Date(),
    selfApproved: false,
  };
  if (note !== undefined) {
    set.decisionNote = note;
    // Keep legacy managerNote mirrored for older clients/data.
    set.managerNote = note;
  }

  // Atomic pending-only transition prevents duplicate / conflicting decisions.
  const updated = await Leave.findOneAndUpdate(
    { _id: leave._id, status: "Pending" },
    { $set: set },
    { new: true },
  );
  if (!updated) {
    const latest = await Leave.findById(leave._id).select("status").lean();
    if (!latest) throw ApiError.notFound("Leave request not found.");
    throw ApiError.badRequest(
      `Only pending leave requests can be approved or rejected. This request is already ${latest.status}.`,
    );
  }

  await notifyEmployeeOfDecision(updated, action, req.user);
  const who = leave.employee?.fullName || leave.employee?.employeeId || String(leave.employee);
  await logAudit(req, {
    action: action === "Approved" ? "leave.approve" : "leave.reject",
    targetType: "Leave",
    targetId: updated._id,
    description: `${req.user.fullName || req.user.email} (${roleLabel(req.user.role)}) ${action.toLowerCase()} ${updated.type} leave for ${who}${note ? ` — ${note}` : ""}`,
    metadata: {
      actorId: String(req.user._id),
      actorRole: req.user.role,
      assignedApproverId: idString(leave.assignedApprover),
      assignedApproverRole: leave.assignedApproverRole || null,
    },
  });
  res.json({ leave: updated });
});

/* Explicit action aliases: POST /:id/approve | /reject | /cancel */
exports.approve = catchAsync(async (req, res, next) => {
  req.body = { ...(req.body || {}), status: "Approved" };
  return exports.update(req, res, next);
});
exports.reject = catchAsync(async (req, res, next) => {
  req.body = { ...(req.body || {}), status: "Rejected" };
  return exports.update(req, res, next);
});
exports.cancel = catchAsync(async (req, res, next) => {
  req.body = { ...(req.body || {}), status: "Cancelled" };
  return exports.update(req, res, next);
});

/* GET /api/leaves/calendar — leaves aggregated by date, scoped like list. */
exports.calendar = catchAsync(async (req, res) => {
  if (
    !userHasPermission(req.user, "leaves:read") &&
    !userHasPermission(req.user, "leaves:read_own")
  ) {
    throw ApiError.forbidden("You do not have permission to view leave calendar.");
  }
  const filter = await visibleFilterForUser(req.user);
  const status = validateStatusQuery(req.query.status);
  if (status) filter.status = status;

  const leaves = await Leave.find(filter)
    .populate("employee", "employeeId fullName department")
    .populate("assignedApprover", "fullName role email")
    .sort({ from: 1 });

  const byDate = {};
  for (const l of leaves) {
    const from = new Date(l.from);
    const to = new Date(l.to);
    for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
      const key = d.toISOString().split("T")[0];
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
        assignedApprover: l.assignedApprover,
        assignedApproverRole: l.assignedApproverRole,
      });
    }
  }
  res.json({ byDate });
});

/* DELETE /api/leaves/:id — HR/Admin only (route-guarded). */
exports.remove = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, "leaves:write")) {
    throw ApiError.forbidden("You do not have permission to delete leave requests.");
  }
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw ApiError.notFound("Leave request not found.");
  }
  const leave = await Leave.findByIdAndDelete(req.params.id);
  if (!leave) throw ApiError.notFound("Leave request not found.");
  if (leave.attachmentFileKey) {
    try {
      await removeObject({
        provider: leave.attachmentStorageProvider || "local",
        key: leave.attachmentFileKey,
      });
    } catch (err) {
      console.error("[Leave] Failed to remove attachment for deleted leave:", redactSensitive(err && err.message));
    }
  }
  res.json({ ok: true });
});

/* POST /api/leaves/:id/attachment — applicant uploads/replaces an optional
 * supporting document while the request is still Pending. */
exports.uploadAttachment = catchAsync(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw ApiError.notFound("Leave request not found.");
  }
  const leave = await Leave.findById(req.params.id);
  if (!leave) throw ApiError.notFound("Leave request not found.");

  const ownLeave = await isOwnLeave(leave, req.user);
  const filedByCaller =
    leave.requestedBy && String(leave.requestedBy) === String(req.user._id);
  if (!ownLeave && !filedByCaller) {
    throw ApiError.forbidden("You can only attach a document to your own leave request.");
  }
  if (leave.status !== "Pending") {
    throw ApiError.badRequest("Attachments can only be changed while the request is pending.");
  }

  const file = req.file;
  if (!file) throw ApiError.badRequest("No file uploaded.");
  if (!bytesMatchDeclared(file.mimetype, file.buffer)) {
    throw ApiError.badRequest("The file content does not match its declared type.");
  }

  const empId = leaveEmployeeId(leave);
  const put = await putObject({
    key: createObjectKey(`hrm/leaves/${String(leave._id)}`),
    buffer: file.buffer,
    contentType: file.mimetype,
    originalName: file.originalname,
    appProperties: { leaveId: String(leave._id), employeeId: String(empId) },
  });

  const previousKey = leave.attachmentFileKey;
  const previousProvider = leave.attachmentStorageProvider;
  leave.attachmentFileKey = put.key;
  leave.attachmentStorageProvider = put.provider;
  leave.attachmentDriveFileId = put.driveFileId || undefined;
  leave.attachmentChecksum = put.checksum;
  leave.attachmentOriginalName = file.originalname;
  leave.attachmentMimeType = file.mimetype;
  leave.attachmentSize = put.size;

  try {
    await leave.save();
  } catch (err) {
    try {
      await removeObject({ provider: put.provider, key: put.key });
    } catch (cleanupErr) {
      console.error("[Leave] Attachment compensation failed:", redactSensitive(cleanupErr && cleanupErr.message));
    }
    if (err && err.name === "ValidationError") {
      throw ApiError.badRequest("Leave attachment details are invalid.");
    }
    throw ApiError.internal("The leave attachment could not be saved. Please try again.");
  }

  if (previousKey && !(previousProvider === put.provider && previousKey === put.key)) {
    try {
      await removeObject({ provider: previousProvider || "local", key: previousKey });
    } catch (err) {
      console.error("[Leave] Previous attachment cleanup failed:", redactSensitive(err && err.message));
    }
  }

  await logAudit(req, {
    action: "leave.attachment.upload",
    targetType: "Leave",
    targetId: leave._id,
    description: `Uploaded attachment "${file.originalname}" for leave request ${leave._id}`,
  });
  res.json({ leave });
});

/* GET /api/leaves/:id/attachment — authorized viewers download the file. */
exports.downloadAttachment = catchAsync(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw ApiError.notFound("Leave request not found.");
  }
  const leave = await leavePopulate(Leave.findById(req.params.id));
  if (!leave) throw ApiError.notFound("Leave request not found.");
  if (!(await canViewLeave(req.user, leave))) {
    throw ApiError.forbidden("You do not have permission to download this leave attachment.");
  }
  if (!leave.attachmentFileKey) {
    throw ApiError.notFound("No attachment available for this leave request.");
  }

  const provider = leave.attachmentStorageProvider || "local";
  const result = await resolveDocumentStream({
    getObjectStream,
    provider,
    key: leave.attachmentFileKey,
    doc: leave,
    req,
  });
  sendDocumentStream(
    req,
    res,
    {
      _id: leave._id,
      mimeType: leave.attachmentMimeType,
      originalName: leave.attachmentOriginalName || `leave-${String(leave._id)}-attachment`,
    },
    result,
    { attachment: req.query.inline !== "1" },
  );
});

/* Helper: notify ONLY the selected individual approver. */
async function notifyAssignedApprover(leave, approverUser, employee, applicantUserId) {
  try {
    if (!approverUser) return;
    const approvedUserId = approverUser._id || approverUser;
    if (String(approvedUserId) === String(applicantUserId)) return;
    const recipient = await User.findById(approvedUserId).select("_id status").lean();
    if (!recipient || recipient.status !== "active") return;

    const dateRange = `${fmtDate(leave.from)} to ${fmtDate(leave.to)}`;
    const employeeName = employee?.fullName || employee?.employeeId || "Employee";
    await Notification.create({
      user: recipient._id,
      type: "Leave Request",
      title: `New Leave Request — ${employeeName}`,
      message: `${employeeName}${employee?.employeeId ? ` (${employee.employeeId})` : ""} has requested ${leave.type} from ${dateRange}. You were selected as the approver.`,
      relatedEntityType: "Leave",
      relatedEntityId: leave._id,
      channels: { inApp: true, email: false },
      priority: "Normal",
      metadata: {
        leaveId: leave._id,
        selectedApproverId: String(recipient._id),
        selectedApproverRole: leave.assignedApproverRole,
        approvalAuthority: leave.approvalAuthority,
      },
    });
  } catch (err) {
    console.error("[Leave] Failed to notify approver:", err.message);
  }
}

/* Helper: notify the applicant employee of a decision (approve/reject/cancel). */
async function notifyEmployeeOfDecision(leave, action, actor) {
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
    const actorText = actor
      ? ` by ${actor.fullName || actor.email || "Approver"}${actor.role ? ` (${roleLabel(actor.role)})` : ""}`
      : "";
    await Notification.create({
      user: recipientId,
      type: "Leave Decision",
      title: `Leave Request ${action} — ${leave.type}`,
      message: `Your ${leave.type} request from ${fmtDate(leave.from)} to ${fmtDate(leave.to)} has been ${action.toLowerCase()}${action === "Cancelled" ? "" : actorText}.${note}`,
      relatedEntityType: "Leave",
      relatedEntityId: leave._id,
      channels: { inApp: true, email: false },
      priority: action === "Approved" ? "Normal" : "High",
      metadata: {
        leaveId: leave._id,
        action,
        decidedBy: actor ? String(actor._id) : null,
        decidedByRole: actor ? actor.role : null,
      },
    });
  } catch (err) {
    console.error("[Leave] Failed to notify employee:", err.message);
  }
}

/* GET /api/leaves/balance — the caller's OWN leave balance for the current year.
 * Entitlements are a company policy (override with LEAVE_ENTITLEMENT_JSON in .env).
 * Only Approved requests deduct from `used`; Pending is tracked separately; a
 * Rejected or Cancelled request never deducts anything. */
const DEFAULT_ENTITLEMENT = cfg.LEAVE_ENTITLEMENTS;
function entitlement() {
  return DEFAULT_ENTITLEMENT;
}
exports.balance = catchAsync(async (req, res) => {
  const me = await myEmployee(req.user);
  if (!me) return res.json({ year: new Date().getFullYear(), balances: [] });
  const year = new Date().getFullYear();
  const rows = await Leave.aggregate([
    {
      $match: {
        employee: me._id,
        status: { $in: ["Approved", "Pending"] },
        from: { $gte: new Date(year + "-01-01"), $lte: new Date(year + "-12-31T23:59:59Z") },
      },
    },
    { $group: { _id: { type: "$type", status: "$status" }, days: { $sum: "$days" } } },
  ]);
  const ent = entitlement();
  const types = LEAVE_TYPES;
  const balances = types.map((type) => {
    const used = (rows.find((r) => r._id.type === type && r._id.status === "Approved") || {}).days || 0;
    const pending = (rows.find((r) => r._id.type === type && r._id.status === "Pending") || {}).days || 0;
    const total = ent[type] === undefined ? null : ent[type];
    return {
      type,
      total,
      used,
      pending,
      remaining: total === null ? null : Math.max(0, total - used - pending),
    };
  });
  res.json({ year, balances });
});
