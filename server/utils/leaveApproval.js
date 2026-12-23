/* Leave approval policy — one place for who may choose whom and who may decide.
 *
 * Every new leave request must name ONE individual authorized approver. The
 * server derives the approver's role and authority from the selected User
 * document; client-supplied roles are never trusted.
 *
 * Allowed approver roles by applicant role:
 *   EMPLOYEE            -> MANAGER | HR
 *   HR                  -> MANAGER | ADMIN | SUPER_ADMIN
 *   MANAGER             -> HR | ADMIN | SUPER_ADMIN
 *   ADMIN               -> SUPER_ADMIN
 *   SUPER_ADMIN         -> ADMIN | SUPER_ADMIN (another user)
 *
 * Nobody may select themselves, nobody may approve their own leave, Admin /
 * Super Admin get no override for requests assigned to somebody else, and
 * self-approved ("Self") requests are not created for new submissions.
 */
const mongoose = require("mongoose");
const Employee = require("../models/Employee");
const User = require("../models/User");
const ApiError = require("./ApiError");
const { userHasPermission } = require("./permissions");

const APPROVAL_AUTHORITIES = ["Manager", "HR", "Admin", "Self"];
const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];

const ALLOWED_APPROVER_ROLES = {
  EMPLOYEE: ["MANAGER", "HR"],
  HR: ["MANAGER", "ADMIN", "SUPER_ADMIN"],
  MANAGER: ["HR", "ADMIN", "SUPER_ADMIN"],
  ADMIN: ["SUPER_ADMIN"],
  SUPER_ADMIN: ["ADMIN", "SUPER_ADMIN"],
};

/* Authority categories kept for compatibility with existing records/UI. */
const ALLOWED_AUTHORITIES = {
  EMPLOYEE: ["Manager", "HR"],
  HR: ["Manager", "Admin"],
  MANAGER: ["HR", "Admin"],
  ADMIN: ["Admin"],
  SUPER_ADMIN: ["Admin"],
};

const DEFAULT_AUTHORITY = {
  EMPLOYEE: "Manager",
  HR: "Manager",
  MANAGER: "HR",
  ADMIN: "Admin",
  SUPER_ADMIN: "Admin",
};

function isAdminRole(role) {
  return ADMIN_ROLES.includes(role);
}

function authorityForRole(role) {
  if (role === "MANAGER") return "Manager";
  if (role === "HR") return "HR";
  if (isAdminRole(role)) return "Admin";
  return null;
}

function roleLabel(role) {
  switch (role) {
    case "SUPER_ADMIN":
      return "Super Admin";
    case "ADMIN":
      return "Admin";
    case "HR":
      return "HR";
    case "MANAGER":
      return "Manager";
    case "EMPLOYEE":
      return "Employee";
    default:
      return role || "";
  }
}

function allowedRolesFor(role, isSelfRequest = true) {
  const roles = [...(ALLOWED_APPROVER_ROLES[role] || [])];
  // Admin/Super Admin leave may only be filed for the caller's own account.
  if (!isSelfRequest && isAdminRole(role)) return [];
  return roles;
}

function allowedAuthoritiesFor(role, isSelfRequest = true) {
  const roles = allowedRolesFor(role, isSelfRequest);
  const authorities = [];
  for (const r of roles) {
    const a = authorityForRole(r);
    if (a && !authorities.includes(a)) authorities.push(a);
  }
  return authorities;
}

function defaultAuthorityFor(role, isSelfRequest = true) {
  return allowedAuthoritiesFor(role, isSelfRequest)[0] || DEFAULT_AUTHORITY[role] || "";
}

function normalizeAuthority(value) {
  if (value === undefined || value === null || value === "") return null;
  const raw = String(value).trim();
  const lower = raw.toLowerCase();
  if (lower === "manager") return "Manager";
  if (lower === "hr") return "HR";
  if (lower === "admin" || lower === "super admin" || lower === "super_admin" || lower === "superadmin") {
    return "Admin";
  }
  if (lower === "self") return "Self";
  return raw;
}

function idOf(value) {
  if (!value) return null;
  if (typeof value === "object" && value._id) return String(value._id);
  if (typeof value === "object" && value.id) return String(value.id);
  return String(value);
}

async function findLinkedUser(employee) {
  if (!employee) return null;
  if (employee.user) {
    const linked = await User.findById(idOf(employee.user)).select(
      "_id employeeId fullName email role status permissions",
    );
    if (linked) return linked;
  }
  if (employee.employeeId) {
    return User.findOne({ employeeId: employee.employeeId }).select(
      "_id employeeId fullName email role status permissions",
    );
  }
  return null;
}

async function findEmployeeRecord(value) {
  if (value === undefined || value === null || value === "") return null;
  const raw = idOf(value);
  if (mongoose.isValidObjectId(raw)) {
    const byId = await Employee.findById(raw);
    if (byId) return byId;
  }
  return Employee.findOne({ employeeId: raw });
}

async function getReportingManager(employee) {
  if (!employee) return { managerEmployee: null, managerUser: null };
  let managerEmployee = null;
  if (employee.reportingManagerId) {
    managerEmployee = await Employee.findById(idOf(employee.reportingManagerId)).select(
      "_id employeeId user fullName",
    );
  }
  if (!managerEmployee && employee.manager) {
    managerEmployee = await Employee.findOne({ employeeId: employee.manager }).select(
      "_id employeeId user fullName",
    );
  }
  if (!managerEmployee) return { managerEmployee: null, managerUser: null };

  const managerUser = await findLinkedUser(managerEmployee);
  return { managerEmployee, managerUser };
}

/* Eligible individual approvers for a role, excluding the applicant's own
 * account. Used both by the approver-picker API and by server validation. */
async function listEligibleApprovers({ applicantRole, applicantUserId, employee }) {
  const roles = allowedRolesFor(applicantRole, true);
  if (!roles.length) return [];
  const query = {
    role: { $in: roles },
    status: "active",
  };
  if (applicantUserId) query._id = { $ne: applicantUserId };
  const users = await User.find(query)
    .select("_id fullName email role status employeeId department designation")
    .sort({ fullName: 1 })
    .lean();

  let reportingManagerUserId = null;
  if (employee) {
    const { managerUser } = await getReportingManager(employee);
    reportingManagerUserId = managerUser ? String(managerUser._id) : null;
  }

  return users
    .filter((u) => String(u._id) !== String(applicantUserId))
    .map((u) => ({
      id: String(u._id),
      _id: String(u._id),
      name: u.fullName || u.email || "User",
      fullName: u.fullName || u.email || "User",
      email: u.email || "",
      role: u.role,
      roleLabel: roleLabel(u.role),
      authority: authorityForRole(u.role),
      employeeId: u.employeeId || null,
      department: u.department || "",
      designation: u.designation || "",
      isReportingManager: reportingManagerUserId
        ? String(u._id) === reportingManagerUserId
        : false,
    }))
    .sort((a, b) => {
      if (a.isReportingManager !== b.isReportingManager) return a.isReportingManager ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

/* Kept for legacy callers/tests: active users in an authority category. */
async function activeUsersForAuthority(authority) {
  const normalized = normalizeAuthority(authority);
  if (normalized === "HR") {
    return User.find({ role: "HR", status: "active" }).select("_id fullName role").lean();
  }
  if (normalized === "Admin") {
    return User.find({ role: { $in: ADMIN_ROLES }, status: "active" }).select("_id fullName role").lean();
  }
  return [];
}

/* Resolve and validate the selected individual approver for a new request.
 * Returns the normalized authority category, approver id, and role snapshot.
 * `allowLegacyFallback` is only used for old API clients that omit both the
 * selected approver and approvalAuthority: it resolves the reporting manager
 * when that manager is an allowed approver for the applicant's role. */
async function resolveApproverForCreate({
  employee,
  applicantUser,
  approverUserId,
  approvalAuthority,
  isSelfRequest = true,
  allowLegacyFallback = false,
}) {
  const normalizedAuthority = normalizeAuthority(approvalAuthority);
  if (normalizedAuthority === "Self") {
    throw ApiError.badRequest(
      "Self-approval is not permitted. Select another authorized approver.",
    );
  }
  if (normalizedAuthority && !APPROVAL_AUTHORITIES.includes(normalizedAuthority)) {
    throw ApiError.badRequest(
      "approvalAuthority must be Manager, HR or Admin (Self is not permitted).",
    );
  }

  const hasSelected = !(approverUserId === undefined || approverUserId === null || approverUserId === "");
  if (hasSelected) {
    const rawId = idOf(approverUserId);
    if (!mongoose.isValidObjectId(rawId)) {
      throw ApiError.badRequest("Selected approver is invalid.");
    }
    const selected = await User.findById(rawId).select(
      "_id fullName email role status permissions employeeId department designation",
    );
    if (!selected) {
      throw ApiError.badRequest("Selected approver was not found.");
    }
    if (applicantUser && String(selected._id) === String(applicantUser._id)) {
      throw ApiError.badRequest("You cannot select yourself as the approver.");
    }
    if (selected.status !== "active") {
      throw ApiError.badRequest("Selected approver's account is not active.");
    }
    const allowedRoles = allowedRolesFor(applicantUser.role, isSelfRequest);
    if (!allowedRoles.includes(selected.role)) {
      const allowedLabels = allowedRoles.map(roleLabel).join(", ") || "none";
      throw ApiError.badRequest(
        `A ${roleLabel(selected.role)} user cannot approve ${roleLabel(applicantUser.role)} leave. Allowed approver roles: ${allowedLabels}.`,
      );
    }
    if (!userHasPermission(selected, "leaves:approve")) {
      throw ApiError.badRequest("Selected approver is not authorized to approve leave requests.");
    }
    const derivedAuthority = authorityForRole(selected.role);
    if (normalizedAuthority && normalizedAuthority !== derivedAuthority) {
      throw ApiError.badRequest(
        `approvalAuthority "${approvalAuthority}" does not match the selected approver's role (${roleLabel(selected.role)}).`,
      );
    }
    return {
      assignedApprover: selected._id,
      assignedApproverRole: selected.role,
      approvalAuthority: derivedAuthority,
      approverUser: selected,
    };
  }

  if (normalizedAuthority) {
    throw ApiError.badRequest(
      "Select an individual authorized approver. Role pools cannot approve leave requests.",
    );
  }

  if (allowLegacyFallback && employee) {
    const { managerUser } = await getReportingManager(employee);
    if (managerUser) {
      const allowedRoles = allowedRolesFor(applicantUser.role, isSelfRequest);
      const isSelf = applicantUser && String(managerUser._id) === String(applicantUser._id);
      if (
        managerUser.status === "active" &&
        !isSelf &&
        allowedRoles.includes(managerUser.role) &&
        userHasPermission(managerUser, "leaves:approve")
      ) {
        return {
          assignedApprover: managerUser._id,
          assignedApproverRole: managerUser.role,
          approvalAuthority: authorityForRole(managerUser.role),
          approverUser: managerUser,
        };
      }
    }
  }

  const eligible = await listEligibleApprovers({
    applicantRole: applicantUser?.role,
    applicantUserId: applicantUser?._id,
    employee,
  });
  if (!eligible.length) {
    throw ApiError.badRequest(
      "No authorized individual approver is available for your leave request. Ask HR/Admin to activate an eligible approver.",
    );
  }
  throw ApiError.badRequest(
    "Select an individual authorized approver for this leave request.",
  );
}

async function isReportingManager(employee, user) {
  if (!employee || !user) return false;

  const managerUserId = await (async () => {
    if (employee.manager && user.employeeId && String(employee.manager) === String(user.employeeId)) {
      return String(user._id);
    }
    if (employee.reportingManagerId) {
      const managerEmployee = await Employee.findById(idOf(employee.reportingManagerId)).select(
        "_id employeeId user",
      );
      if (!managerEmployee) return null;
      if (managerEmployee.user && String(managerEmployee.user) === String(user._id)) {
        return String(user._id);
      }
      if (
        managerEmployee.employeeId &&
        user.employeeId &&
        String(managerEmployee.employeeId) === String(user.employeeId)
      ) {
        return String(user._id);
      }
    }
    return null;
  })();

  return managerUserId !== null;
}

/* Returns null when the user is allowed to decide, otherwise the 403 message.
 * Selected-approver records are strict: only that exact User may decide.
 * The fallback below applies ONLY to legacy records with no assignedApprover. */
async function decisionDenialReason(leave, user, employee) {
  if (!leave || !user) return "You do not have permission to decide this leave request.";

  if (leave.approvalAuthority === "Self" || leave.selfApproved) {
    return "Self-approved leave requests cannot be decided.";
  }

  const assignedId = leave.assignedApprover && leave.assignedApprover._id
    ? String(leave.assignedApprover._id)
    : leave.assignedApprover
      ? String(leave.assignedApprover)
      : null;

  if (assignedId) {
    if (assignedId !== String(user._id)) {
      return "Only the selected approver can decide this leave request.";
    }
    return null;
  }

  // Legacy compatibility for pre-migration records without assignedApprover.
  if (leave.approvalAuthority === "Manager") {
    if (await isReportingManager(employee, user)) return null;
    return "Only the selected reporting manager can decide this leave request.";
  }
  if (leave.approvalAuthority === "HR") {
    if (user.role === "HR") return null;
    return "Only an HR user or an Admin can decide this leave request.";
  }
  if (leave.approvalAuthority === "Admin") {
    if (isAdminRole(user.role)) return null;
    return "Only an Admin or Super Admin can decide this leave request.";
  }
  return "This leave request has an invalid approval authority.";
}

async function managedEmployeeIds(user) {
  if (!user) return [];
  let managerEmployee = null;
  if (user.employeeId) {
    managerEmployee = await Employee.findOne({ employeeId: user.employeeId }).select("_id employeeId");
  }
  if (!managerEmployee) {
    managerEmployee = await Employee.findOne({ user: user._id }).select("_id employeeId");
  }
  const or = [];
  const managerEmployeeId = managerEmployee?.employeeId || user.employeeId;
  if (managerEmployeeId) or.push({ manager: managerEmployeeId });
  if (managerEmployee?._id) or.push({ reportingManagerId: managerEmployee._id });
  if (!or.length) return [];
  const employees = await Employee.find({ $or: or }).select("_id").lean();
  return employees.map((e) => e._id);
}

module.exports = {
  APPROVAL_AUTHORITIES,
  ADMIN_ROLES,
  ALLOWED_APPROVER_ROLES,
  ALLOWED_AUTHORITIES,
  DEFAULT_AUTHORITY,
  isAdminRole,
  authorityForRole,
  roleLabel,
  allowedRolesFor,
  allowedAuthoritiesFor,
  defaultAuthorityFor,
  normalizeAuthority,
  idOf,
  findLinkedUser,
  findEmployeeRecord,
  getReportingManager,
  listEligibleApprovers,
  activeUsersForAuthority,
  resolveApproverForCreate,
  isReportingManager,
  decisionDenialReason,
  managedEmployeeIds,
};
