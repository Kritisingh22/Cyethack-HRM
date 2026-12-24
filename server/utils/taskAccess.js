/* Shared authorization + row-level scoping helpers for Projects, Tasks and
 * contextual documents.
 *
 * These helpers are deliberately database-backed and stateless: every request
 * resolves the caller's live employee record and team scope from MongoDB. The
 * verified JWT user is always the source of identity; client supplied ids are
 * only ever used to look up records and are never trusted for scope.
 */
'use strict';

const mongoose = require('mongoose');
const Employee = require('../models/Employee');
const Project = require('../models/Project');
const Task = require('../models/Task');
const { teamEmployeeIds, SEES_ALL } = require('./teamScope');
const { userHasPermission } = require('./permissions');

const ALL_ACCESS_ROLES = ['SUPER_ADMIN', 'ADMIN'];
const RECRUITMENT_PRIVILEGED = ['SUPER_ADMIN', 'ADMIN', 'HR'];
const RECRUITMENT_TASK_ROLES = ['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER'];
const CONTEXTUAL_SCOPES = ['project', 'task', 'recruitment'];

function idOf(value) {
  if (value == null) return null;
  if (value._id) return String(value._id);
  return String(value);
}

function isObjectId(value) {
  return typeof value === 'string' ? /^[0-9a-fA-F]{24}$/.test(value) : mongoose.isValidObjectId(value);
}

async function myEmployee(user) {
  if (!user) return null;
  return Employee.findOne({
    $or: [{ user: user._id }, ...(user.employeeId ? [{ employeeId: user.employeeId }] : [])],
  }).select('_id employeeId fullName email department designation manager assignedHrId user');
}

async function ownEmployeeId(user) {
  const me = await myEmployee(user);
  return me ? me._id : null;
}

async function reachEmployeeIds(user) {
  if (!user) return [];
  if (SEES_ALL.includes(user.role)) return null; // all employees
  return (await teamEmployeeIds(user)).map((id) => String(id));
}

/** Whether `user` may assign a task/project membership to `employeeId`. */
async function canAssignEmployee(user, employeeId) {
  if (!user || !employeeId) return false;
  if (SEES_ALL.includes(user.role)) return true;
  const reach = await reachEmployeeIds(user);
  return (reach || []).includes(String(idOf(employeeId)));
}

async function canViewProject(user, project) {
  if (!user || !project) return false;
  if (SEES_ALL.includes(user.role)) return true;
  if (idOf(project.createdBy) === String(user._id)) return true;

  const me = await myEmployee(user);
  if (!me) return false;

  if (user.role === 'EMPLOYEE') {
    return idOf(project.manager) === String(me._id) || (project.members || []).some((m) => idOf(m) === String(me._id));
  }

  const reach = await reachEmployeeIds(user);
  if (!reach) return true;
  if (idOf(project.manager) && reach.includes(idOf(project.manager))) return true;
  if ((project.members || []).some((m) => reach.includes(idOf(m)))) return true;
  return false;
}

async function canManageProject(user, project) {
  if (!user || !project) return false;
  if (SEES_ALL.includes(user.role)) return true;
  if (!userHasPermission(user, 'projects:write')) return false;
  if (user.role === 'HR') return canViewProject(user, project);
  if (user.role === 'MANAGER') {
    const me = await myEmployee(user);
    if (!me) return false;
    return idOf(project.manager) === String(me._id) || idOf(project.createdBy) === String(user._id);
  }
  return false;
}

async function canViewTask(user, task) {
  if (!user || !task || task.deletedAt) return false;
  if (SEES_ALL.includes(user.role)) return true;

  const me = await myEmployee(user);
  if (!me) {
    return idOf(task.createdBy) === String(user._id);
  }
  const meId = String(me._id);

  if (user.role === 'EMPLOYEE') {
    return (
      idOf(task.createdBy) === String(user._id) ||
      idOf(task.creatorEmployee) === meId ||
      (task.assignedTo || []).some((id) => idOf(id) === meId)
    );
  }

  if (idOf(task.createdBy) === String(user._id)) return true;

  const reach = await reachEmployeeIds(user);
  if (!reach) return true;
  if (idOf(task.creatorEmployee) && reach.includes(idOf(task.creatorEmployee))) return true;
  if ((task.assignedTo || []).some((id) => reach.includes(idOf(id)))) return true;
  if (idOf(task.assignedManager) && reach.includes(idOf(task.assignedManager))) return true;
  if (idOf(task.assignedHr) && reach.includes(idOf(task.assignedHr))) return true;

  if (task.project) {
    const project = task.project && task.project.manager !== undefined
      ? task.project
      : await Project.findById(idOf(task.project)).select('manager members createdBy deletedAt');
    if (project && !project.deletedAt && (await canViewProject(user, project))) return true;
  }
  return false;
}

/** Can this user edit task metadata (title, priority, dates, project, …)? */
async function canEditTaskMetadata(user, task) {
  if (!user || !task) return false;
  if (SEES_ALL.includes(user.role)) return true;
  if (['HR', 'MANAGER'].includes(user.role)) {
    return userHasPermission(user, 'tasks:write') && (await canViewTask(user, task));
  }
  if (user.role === 'EMPLOYEE') {
    if (!userHasPermission(user, 'tasks:write_own')) return false;
    if (idOf(task.createdBy) === String(user._id)) return true;
    const me = await myEmployee(user);
    return !!me && task.taskType === 'self_declared' && idOf(task.creatorEmployee) === String(me._id);
  }
  return false;
}

/** Can this user update progress/status, comment, propose deadlines or upload? */
async function canWorkOnTask(user, task) {
  if (!user || !task) return false;
  if (SEES_ALL.includes(user.role)) return true;
  if (['HR', 'MANAGER'].includes(user.role)) {
    return userHasPermission(user, 'tasks:write') && (await canViewTask(user, task));
  }
  if (user.role === 'EMPLOYEE') {
    if (!userHasPermission(user, 'tasks:write_own')) return false;
    if (idOf(task.createdBy) === String(user._id)) return true;
    const me = await myEmployee(user);
    if (!me) return false;
    return idOf(task.creatorEmployee) === String(me._id) || (task.assignedTo || []).some((id) => idOf(id) === String(me._id));
  }
  return false;
}

async function canManageAssignments(user, task) {
  if (!user || !task) return false;
  if (SEES_ALL.includes(user.role)) return true;
  if (['HR', 'MANAGER'].includes(user.role)) {
    return userHasPermission(user, 'tasks:assign') && (await canViewTask(user, task));
  }
  return false;
}

async function canDeleteTask(user, task) {
  if (!user || !task) return false;
  if (SEES_ALL.includes(user.role)) return true;
  if (user.role === 'HR') {
    return userHasPermission(user, 'tasks:delete') && (await canViewTask(user, task));
  }
  if (user.role === 'MANAGER') {
    return userHasPermission(user, 'tasks:write') && idOf(task.createdBy) === String(user._id);
  }
  if (user.role === 'EMPLOYEE') {
    return (
      userHasPermission(user, 'tasks:write_own') &&
      task.taskType === 'self_declared' &&
      idOf(task.createdBy) === String(user._id)
    );
  }
  return false;
}

async function canUploadTaskDocument(user, task, category) {
  if (!(await canWorkOnTask(user, task))) return false;
  const recruitmentCategory = ['Candidate Document', 'Recruitment Document'].includes(category);
  if (recruitmentCategory || task.recruitment) {
    if (!RECRUITMENT_TASK_ROLES.includes(user.role)) return false;
    return userHasPermission(user, 'tasks:write') || SEES_ALL.includes(user.role);
  }
  return true;
}

async function canViewRecruitmentTasks(user) {
  if (!user) return false;
  return (
    RECRUITMENT_TASK_ROLES.includes(user.role) &&
    (userHasPermission(user, 'tasks:read') || userHasPermission(user, 'hiring:read') || userHasPermission(user, 'tasks:report'))
  );
}

/* ------------------------- document access ------------------------- */

function isContextualDocument(doc) {
  if (!doc) return false;
  if (CONTEXTUAL_SCOPES.includes(doc.scope)) return true;
  return Boolean((doc.project || doc.task || doc.recruitment) && !['personal', 'company', 'hr_only'].includes(doc.scope));
}

async function hasExplicitDocumentGrant(user, doc) {
  const perms = doc && doc.accessPermissions;
  if (!perms) return false;
  if (Array.isArray(perms.roles) && perms.roles.includes(user.role)) return true;
  if (Array.isArray(perms.users) && perms.users.some((id) => idOf(id) === String(user._id))) return true;
  if (Array.isArray(perms.employees) && perms.employees.length) {
    const me = await myEmployee(user);
    if (me && perms.employees.some((id) => idOf(id) === String(me._id))) return true;
  }
  return false;
}

async function loadProjectForDoc(doc) {
  if (!doc || !doc.project) return null;
  if (doc.project.manager !== undefined || doc.project.members !== undefined) return doc.project;
  return Project.findById(idOf(doc.project)).select('manager members createdBy deletedAt');
}

async function loadTaskForDoc(doc) {
  if (!doc || !doc.task) return null;
  if (doc.task.assignedTo !== undefined || doc.task.createdBy !== undefined) return doc.task;
  return Task.findById(idOf(doc.task));
}

/**
 * Authoritative access check for project / task / recruitment documents.
 * Base access follows the linked entity's scope; `accessPermissions` can grant
 * additional roles/users/employees explicitly.
 * Candidate and recruitment documents are never implicitly exposed to
 * EMPLOYEE accounts (or managers outside the linked task/project scope).
 */
async function canAccessContextualDocument(user, doc) {
  if (!user || !doc) return false;
  if (SEES_ALL.includes(user.role)) return true;

  const explicit = await hasExplicitDocumentGrant(user, doc);
  const contextualTask = Boolean(doc.task);
  const isRecruitmentDoc = doc.scope === 'recruitment' || Boolean(doc.recruitment);
  const sensitiveRecruitment = isRecruitmentDoc || doc.category === 'Candidate Document' || doc.category === 'Recruitment Document';

  if (doc.project || doc.scope === 'project') {
    const project = await loadProjectForDoc(doc);
    if (project && (await canViewProject(user, project))) {
      if (!sensitiveRecruitment || RECRUITMENT_PRIVILEGED.includes(user.role) || explicit) return true;
    }
  }

  if (contextualTask || doc.scope === 'task') {
    const task = await loadTaskForDoc(doc);
    if (task && (await canViewTask(user, task))) {
      const taskIsRecruitment = Boolean(task.recruitment) || sensitiveRecruitment;
      if (!taskIsRecruitment) return true;
      if (RECRUITMENT_PRIVILEGED.includes(user.role)) return true;
      if (user.role === 'MANAGER' && userHasPermission(user, 'tasks:write')) return true;
      if (explicit) return true;
      return false;
    }
  }

  if (doc.scope === 'recruitment' || doc.recruitment) {
    if (RECRUITMENT_PRIVILEGED.includes(user.role)) return true;
    if (explicit) return true;
    return false;
  }

  return explicit;
}

async function canDeleteContextualDocument(user, doc) {
  if (!(await canAccessContextualDocument(user, doc))) return false;
  if (SEES_ALL.includes(user.role)) return true;
  if (user.role === 'HR' && userHasPermission(user, 'documents:delete')) return true;
  if (user.role === 'MANAGER' && userHasPermission(user, 'tasks:write')) return true;
  return idOf(doc.uploadedBy) === String(user._id);
}

/** Base mongoose filter for task lists (excludes deleted unless caller adds). */
async function taskScopeFilter(user) {
  if (!user) return { _id: null };
  if (SEES_ALL.includes(user.role)) return {};

  const me = await myEmployee(user);
  const or = [{ createdBy: user._id }];

  if (user.role === 'EMPLOYEE') {
    if (me) {
      or.push({ assignedTo: me._id }, { creatorEmployee: me._id });
    }
    return { $or: or };
  }

  // HR / MANAGER — team reach + projects visible to the reach.
  const reach = await teamEmployeeIds(user);
  if (reach.length) {
    or.push(
      { assignedTo: { $in: reach } },
      { assignedManager: { $in: reach } },
      { assignedHr: { $in: reach } },
      { creatorEmployee: { $in: reach } },
    );
  }
  const visibleProjects = await Project.find({
    deletedAt: null,
    $or: [
      ...(reach.length
        ? [{ manager: { $in: reach } }, { members: { $in: reach } }]
        : []),
      { createdBy: user._id },
    ],
  }).distinct('_id');
  if (visibleProjects.length) or.push({ project: { $in: visibleProjects } });

  return { $or: or };
}

module.exports = {
  ALL_ACCESS_ROLES,
  RECRUITMENT_PRIVILEGED,
  RECRUITMENT_TASK_ROLES,
  CONTEXTUAL_SCOPES,
  idOf,
  isObjectId,
  myEmployee,
  ownEmployeeId,
  reachEmployeeIds,
  canAssignEmployee,
  canViewProject,
  canManageProject,
  canViewTask,
  canEditTaskMetadata,
  canWorkOnTask,
  canManageAssignments,
  canDeleteTask,
  canUploadTaskDocument,
  canViewRecruitmentTasks,
  isContextualDocument,
  hasExplicitDocumentGrant,
  canAccessContextualDocument,
  canDeleteContextualDocument,
  taskScopeFilter,
};
