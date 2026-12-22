/* Safe, idempotent migration for the leave approval workflow.
 *
 * Run against an existing database:
 *   node scripts/migrate-leave-approvals.js   (or: npm run migrate:leaves)
 *
 * Only fills in new fields / repairs invalid new enum values. Existing leave
 * dates, days, status, approvalAuthority, managerNote, decidedBy and balances
 * are never overwritten.
 *   1. Invalid/missing approvalAuthority -> "Manager" (legacy default).
 *   2. Missing selfApproved -> true only for Self authority, otherwise false.
 *   3. Missing decisionNote -> mirror legacy managerNote when present.
 *   4. Pending Manager-authority requests without assignedApprover -> resolve
 *      the employee's reporting manager's linked User when available.
 */
"use strict";
const { connectDB, disconnectDB } = require("../config/database");
const Leave = require("../models/Leave");
const Employee = require("../models/Employee");
const {
  APPROVAL_AUTHORITIES,
  getReportingManager,
} = require("../utils/leaveApproval");

async function run() {
  const conn = await connectDB();
  const stats = {
    scanned: 0,
    authorityRepaired: 0,
    selfApprovedBackfilled: 0,
    decisionNoteBackfilled: 0,
    assignedApproverBackfilled: 0,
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

      if (
        leave.status === "Pending" &&
        authority === "Manager" &&
        !leave.assignedApprover
      ) {
        const employee = await Employee.findById(leave.employee).select(
          "employeeId manager reportingManagerId user",
        );
        if (employee) {
          const { managerUser } = await getReportingManager(employee);
          if (managerUser) {
            updates.assignedApprover = managerUser._id;
            stats.assignedApproverBackfilled += 1;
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
