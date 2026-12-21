/* Object-level access rules for the generic Files register.
 *
 * Existing roles drive visibility:
 *   - SUPER_ADMIN, ADMIN, HR : every file.
 *   - MANAGER                : own uploads + uploads by users linked to the
 *                              employees in their team scope (the same
 *                              Employee manager/assigned-HR relationship used
 *                              by teamScope.js).
 *   - EMPLOYEE               : own uploads only.
 *
 * Every authenticated user may upload, but list/open/download/delete are
 * always filtered through these rules on the server.
 */
'use strict';

const Employee = require('../models/Employee');
const User = require('../models/User');
const { scopeFilter } = require('./teamScope');

const SEES_ALL_FILES = ['SUPER_ADMIN', 'ADMIN', 'HR'];

/**
 * User ids whose uploads `user` may access, or `null` when the user may access
 * every uploader (HR/Admin/Super Admin).
 * @returns {Promise<string[]|null>}
 */
async function accessibleUploaderIds(user) {
  if (!user) return [];
  if (SEES_ALL_FILES.includes(user.role)) return null;

  if (user.role === 'EMPLOYEE') {
    return [String(user._id)];
  }

  if (user.role !== 'MANAGER') {
    return [String(user._id)];
  }

  const employees = await Employee.find(await scopeFilter(user))
    .select('user employeeId')
    .lean();
  const linkedEmployeeIds = employees.map((employee) => employee.user).filter(Boolean);
  const linkedEmployeeCodes = employees.map((employee) => employee.employeeId).filter(Boolean);

  const clauses = [];
  if (linkedEmployeeIds.length) clauses.push({ _id: { $in: linkedEmployeeIds } });
  if (linkedEmployeeCodes.length) clauses.push({ employeeId: { $in: linkedEmployeeCodes } });
  const linkedUsers = clauses.length
    ? await User.find({ $or: clauses }).select('_id').lean()
    : [];

  return [
    ...new Set([
      String(user._id),
      ...linkedUsers.map((linked) => String(linked._id)),
    ]),
  ];
}

/** Mongo filter for the files `user` may list/access. `{}` means all files. */
async function fileScopeFilter(user) {
  const uploaderIds = await accessibleUploaderIds(user);
  if (uploaderIds === null) return {};
  return { uploadedBy: { $in: uploaderIds } };
}

/** True when `user` may open, download or delete `file`. */
async function canAccessFile(user, file) {
  if (!user || !file) return false;
  const uploader = file.uploadedBy && file.uploadedBy._id
    ? file.uploadedBy._id
    : file.uploadedBy;
  if (!uploader) return false;

  const uploaderIds = await accessibleUploaderIds(user);
  if (uploaderIds === null) return true;
  return uploaderIds.includes(String(uploader));
}

/** Delete follows the same object-level scope as read in this register. */
async function canDeleteFile(user, file) {
  return canAccessFile(user, file);
}

module.exports = {
  SEES_ALL_FILES,
  accessibleUploaderIds,
  fileScopeFilter,
  canAccessFile,
  canDeleteFile,
};
