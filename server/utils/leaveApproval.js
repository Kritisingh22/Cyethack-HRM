/* Leave approval policy — one place for who may choose whom and who may decide.
 *
 * Rules:
 *   EMPLOYEE           -> Manager | HR
 *   HR                 -> Manager | Admin
 *   MANAGER            -> Self | HR | Admin
 *   ADMIN / SUPER_ADMIN -> Self (own leave is auto-approved)
 *
 * Manager requests resolve to the employee's reporting manager's User account.
 * HR/Admin are role pools: any active user with that role may decide, and the
 * request's assignedApprover stays null. Admin/Super Admin may override any
 * pending request.
 */
const mongoose = require("mongoose");
const Employee = require("../models/Employee");
const User = require("../models/User");
const ApiError = require("./ApiError");

const APPROVAL_AUTHORITIES = ["Manager", "HR", "Admin", "Self"];
const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];

const ALLOWED_AUTHORITIES = {
  EMPLOYEE: ["Manager", "HR"],
  HR: ["Manager", "Admin"],
  MANAGER: ["Self", "HR", "Admin"],
  ADMIN: ["Self"],
  SUPER_ADMIN: ["Self"],
};

const DEFAULT_AUTHORITY = {
  EMPLOYEE: "Manager",
  HR: "Manager",
  MANAGER: "HR",
  ADMIN: "Self",
  SUPER_ADMIN: "Self",
};

function isAdminRole(role) {
  return ADMIN_ROLES.includes(role);
}

function allowedAuthoritiesFor(role, isSelfRequest = true) {
  const allowed = [...(ALLOWED_AUTHORITIES[role] || [])];
  return isSelfRequest ? allowed : allowed.filter((a) => a !== "Self");
}

function defaultAuthorityFor(role, isSelfRequest = true) {
  if (isAdminRole(role)) return isSelfRequest ? "Self" : (allowedAuthoritiesFor(role, false)[0] || "");
  if (isSelfRequest && DEFAULT_AUTHORITY[role]) return DEFAULT_AUTHORITY[role];
  return allowedAuthoritiesFor(role, isSelfRequest)[0] || "Manager";
}

function idOf(value) {
  if (!value) return null;
  if (typeof value === "object" && value._id) return String(value._id);
  return String(value);
}

async function findLinkedUser(employee) {
  if (!employee) return null;
  if (employee.user) {
    const linked = await User.findById(idOf(employee.user)).select(
      "_id employeeId fullName email role status",
    );
    if (linked) return linked;
  }
  if (employee.employeeId) {
    return User.findOne({ employeeId: employee.employeeId }).select(
      "_id employeeId fullName email role status",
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

async function activeUsersForAuthority(authority) {
  if (authority === "HR") {
    return User.find({ role: "HR", status: "active" }).select("_id fullName role").lean();
  }
  if (authority === "Admin") {
    return User.find({ role: { $in: ADMIN_ROLES }, status: "active" }).select("_id fullName role").lean();
  }
  return [];
}

async function resolveApproverForCreate(employee, authority, applicantUser) {
  if (authority === "Self") {
    if (!applicantUser) {
      throw ApiError.badRequest("A linked user account is required for self-approval.");
    }
    return { assignedApprover: applicantUser._id };
  }

  if (authority === "Manager") {
    const { managerUser } = await getReportingManager(employee);
    if (!managerUser) {
      throw ApiError.badRequest(
        "No reporting manager is assigned to this employee. Choose HR or update the reporting manager first.",
      );
    }
    if (managerUser.status && managerUser.status !== "active") {
      throw ApiError.badRequest("The assigned reporting manager's account is not active.");
    }
    if (applicantUser && String(managerUser._id) === String(applicantUser._id)) {
      throw ApiError.badRequest("You cannot send your leave request to yourself as manager.");
    }
    return { assignedApprover: managerUser._id };
  }

  if (authority === "HR") {
    const hrUsers = await activeUsersForAuthority("HR");
    if (!hrUsers.length) {
      throw ApiError.badRequest("No active HR user is available to approve this request.");
    }
    return { assignedApprover: null };
  }

  if (authority === "Admin") {
    const adminUsers = await activeUsersForAuthority("Admin");
    if (!adminUsers.length) {
      throw ApiError.badRequest("No active Admin user is available to approve this request.");
    }
    return { assignedApprover: null };
  }

  throw ApiError.badRequest("approvalAuthority must be Manager, HR, Admin or Self.");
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

/* Returns null when the user is allowed to decide, otherwise the 403 message. */
async function decisionDenialReason(leave, user, employee) {
  if (!leave || !user) return "You do not have permission to decide this leave request.";

  if (leave.approvalAuthority === "Self") {
    return "Self-approved leave requests cannot be decided.";
  }

  if (isAdminRole(user.role)) {
    // Admin and Super Admin may decide Admin-assigned requests and override any pending request.
    return null;
  }

  if (leave.approvalAuthority === "Manager") {
    if (await isReportingManager(employee, user)) return null;
    return "Only the employee's reporting manager or an Admin can decide this leave request.";
  }

  if (leave.approvalAuthority === "HR") {
    if (user.role === "HR") return null;
    return "Only an HR user or an Admin can decide this leave request.";
  }

  if (leave.approvalAuthority === "Admin") {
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
  ALLOWED_AUTHORITIES,
  isAdminRole,
  allowedAuthoritiesFor,
  defaultAuthorityFor,
  idOf,
  findLinkedUser,
  findEmployeeRecord,
  getReportingManager,
  activeUsersForAuthority,
  resolveApproverForCreate,
  isReportingManager,
  decisionDenialReason,
  managedEmployeeIds,
};
