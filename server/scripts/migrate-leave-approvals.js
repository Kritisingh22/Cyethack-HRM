/* Safe, idempotent migration for the leave approval workflow.
 *
 * Run against an existing database:
 *   node scripts/migrate-leave-approvals.js   (or: npm run migrate:leaves)
 *
 * Only fills in new fields / repairs invalid enum values. Existing leave
 * dates, days, status, approvalAuthority, managerNote, decidedBy and balances
 * are never overwritten.
 *   1. Invalid/missing approvalAuthority -> "Manager" (legacy default).
 *   2. Missing selfApproved -> true only for Self authority, otherwise false.
 *   3. Missing decisionNote -> mirror legacy managerNote when present.
 *   4. Pending Manager-authority requests without assignedApprover -> resolve
 *      the employee's reporting manager's linked User when available.
 *   5. Missing assignedApproverRole / decidedByRole / applicantRole snapshots
 *      are backfilled from the referenced User documents.
 */
"use strict";
const { connectDB, disconnectDB } = require("../config/database");
const Leave = require("../models/Leave");
const Employee = require("../models/Employee");
const User = require("../models/User");
const {
  APPROVAL_AUTHORITIES,
  getReportingManager,
  findLinkedUser,
} = require("../utils/leaveApproval");

async function roleOfUser(userId) {
  if (!userId) return null;
  const user = await User.findById(userId).select("role").lean();
  return user ? user.role : null;
}

async function run() {
  const conn = await connectDB();
  const stats = {
    scanned: 0,
    authorityRepaired: 0,
    selfApprovedBackfilled: 0,
    decisionNoteBackfilled: 0,
    assignedApproverBackfilled: 0,
    assignedApproverRoleBackfilled: 0,
    decidedByRoleBackfilled: 0,
    applicantRoleBackfilled: 0,
  };

  try {
    console.log(`Connected to ${conn.host}/${conn.name}`);
    const cursor = Leave.collection.find({});

    for await (const leave of cursor) {
      stats.scanned += 1;
      const updates = {};

      const authority = APPROVAL_AUTHORITIES.includes(leave.approvalAuthority)
        ? leave.approvalAuthority
        : "Manager";
      if (authority !== leave.approvalAuthority) {
        updates.approvalAuthority = authority;
        stats.authorityRepaired += 1;
      }

      if (leave.selfApproved === undefined) {
        updates.selfApproved = authority === "Self";
        stats.selfApprovedBackfilled += 1;
      }

      if (
        (leave.decisionNote === undefined || leave.decisionNote === null) &&
        typeof leave.managerNote === "string" &&
        leave.managerNote.trim()
      ) {
        updates.decisionNote = leave.managerNote;
        stats.decisionNoteBackfilled += 1;
      }

      let assignedApproverId = leave.assignedApprover || null;
      if (
        leave.status === "Pending" &&
        authority === "Manager" &&
        !assignedApproverId
      ) {
        const employee = await Employee.findById(leave.employee).select(
          "employeeId manager reportingManagerId user",
        );
        if (employee) {
          const { managerUser } = await getReportingManager(employee);
          if (managerUser) {
            assignedApproverId = managerUser._id;
            updates.assignedApprover = managerUser._id;
            if (!leave.assignedApproverRole) {
              updates.assignedApproverRole = managerUser.role;
              stats.assignedApproverRoleBackfilled += 1;
            }
            stats.assignedApproverBackfilled += 1;
          }
        }
      }

      if (assignedApproverId && !leave.assignedApproverRole && !updates.assignedApproverRole) {
        const role = await roleOfUser(assignedApproverId);
        if (role) {
          updates.assignedApproverRole = role;
          stats.assignedApproverRoleBackfilled += 1;
        }
      }

      if (leave.decidedBy && !leave.decidedByRole) {
        const role = await roleOfUser(leave.decidedBy);
        if (role) {
          updates.decidedByRole = role;
          stats.decidedByRoleBackfilled += 1;
        }
      }

      if (!leave.applicantRole) {
        const employee = await Employee.findById(leave.employee).select("employeeId user");
        if (employee) {
          const linkedUser = await findLinkedUser(employee);
          if (linkedUser && linkedUser.role) {
            updates.applicantRole = linkedUser.role;
            stats.applicantRoleBackfilled += 1;
          }
        }
      }

      if (Object.keys(updates).length) {
        await Leave.collection.updateOne({ _id: leave._id }, { $set: updates });
      }
    }

    console.log("Leave approval migration complete:", stats);
  } finally {
    await disconnectDB();
  }
}

run().catch((err) => {
  console.error("Leave approval migration failed:", err);
  process.exitCode = 1;
});
