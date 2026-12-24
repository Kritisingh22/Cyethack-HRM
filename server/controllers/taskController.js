/* Project & Task Management API.
 *
 * Core guarantees:
 *   - every route authenticates and enforces RBAC + object-level scope;
 *   - every mutation persists to MongoDB and appends an immutable TaskActivity;
 *   - task saves use optimistic concurrency (__v); stale concurrent updates
 *     return HTTP 409 instead of overwriting newer data;
 *   - documents reuse the existing Document metadata + storage pipeline and
 *     are only streamed after contextual authorisation.
 */
'use strict';

const mongoose = require('mongoose');
const Task = require('../models/Task');
const TaskActivity = require('../models/TaskActivity');
const TaskComment = require('../models/TaskComment');
const Project = require('../models/Project');
const Document = require('../models/Document');
const Employee = require('../models/Employee');
const User = require('../models/User');
const Hiring = require('../models/Hiring');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { logAudit } = require('../utils/audit');
const { userHasPermission, userHasAnyPermission } = require('../utils/permissions');
const { teamEmployeeIds, SEES_ALL } = require('../utils/teamScope');
const {
  idOf,
  myEmployee,
  canViewProject,
  canViewTask,
  canEditTaskMetadata,
  canWorkOnTask,
  canManageAssignments,
  canDeleteTask,
  canUploadTaskDocument,
  canAssignEmployee,
  canViewRecruitmentTasks,
  canAccessContextualDocument,
  canDeleteContextualDocument,
  taskScopeFilter,
} = require('../utils/taskAccess');
const {
  uploadScopedDocument,
  listTaskDocuments,
  archiveScopedDocument,
  populateForClient,
  serializeDocument,
  normalizeCategoryForContext,
} = require('../services/scopedDocuments');
const docCtrl = require('./documentController');

const STATUSES = Task.TASK_STATUSES;
const PRIORITIES = Task.TASK_PRIORITIES;
const CATEGORIES = Task.TASK_CATEGORIES;
const RECRUITMENT_CATEGORIES = Task.RECRUITMENT_CATEGORIES;

/* ------------------------------ helpers ------------------------------ */

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

function parseSort(query) {
  const allowed = {
    createdAt: { createdAt: -1 },
    oldest: { createdAt: 1 },
    updatedAt: { updatedAt: -1 },
    dueDate: { dueDate: 1 },
    dueDateDesc: { dueDate: -1 },
    priority: { priority: 1 },
    title: { title: 1 },
  };
  return allowed[query.sort] || allowed.createdAt;
}

function parseOptionalDate(value, field, { endOfDay = false } = {}) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const raw = String(value);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw ApiError.badRequest(`Invalid ${field}.`);
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(raw)) d.setHours(23, 59, 59, 999);
  return d;
}

function parseNumber(value, field, { min, max, integer = false, allowNull = true } = {}) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return allowNull ? null : undefined;
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) throw ApiError.badRequest(`${field} must be a number.`);
  if (integer && !Number.isInteger(num)) throw ApiError.badRequest(`${field} must be an integer.`);
  if (min !== undefined && num < min) throw ApiError.badRequest(`${field} must be at least ${min}.`);
  if (max !== undefined && num > max) throw ApiError.badRequest(`${field} must be at most ${max}.`);
  return num;
}

function normalizeTags(tags) {
  if (tags === undefined) return undefined;
  if (!Array.isArray(tags)) throw ApiError.badRequest('tags must be an array of strings.');
  return [...new Set(tags.map((t) => String(t).trim()).filter(Boolean))].slice(0, 25);
}

function validateEnum(value, allowed, field) {
  if (value === undefined || value === null) return;
  if (!allowed.includes(value)) {
    throw ApiError.badRequest(`Invalid ${field}. Allowed values: ${allowed.join(', ')}.`);
  }
}

function assertVersion(task, body) {
  if (body && body.version !== undefined && body.version !== null) {
    const v = Number(body.version);
    if (!Number.isFinite(v)) throw ApiError.badRequest('Invalid task version.');
    if (v !== Number(task.__v)) {
      throw ApiError.conflict('This task was updated by someone else. Refresh and try again.');
    }
  }
}

function handleTaskWriteError(err) {
  if (err instanceof ApiError) throw err;
  if (err && err.name === 'VersionError') {
    throw ApiError.conflict('This task was updated by someone else. Refresh and try again.');
  }
  if (err && err.code === 11000) {
    throw ApiError.conflict('A duplicate task reference or assignment was detected.');
  }
  if (err && err.name === 'ValidationError') {
    const first = Object.values(err.errors || {})[0];
    throw ApiError.badRequest(first ? first.message : 'Task details are invalid.');
  }
  if (err && err.name === 'CastError') {
    throw ApiError.badRequest(`Invalid value for ${err.path || 'field'}.`);
  }
  throw err;
}

async function findTask(id, { includeDeleted = false } = {}) {
  const idStr = String(id || '');
  const query = mongoose.isValidObjectId(idStr) ? { _id: idStr } : { referenceId: idStr };
  if (!includeDeleted) query.deletedAt = null;
  return Task.findOne(query);
}

function taskPopulate(query) {
  return query
    .populate('project', 'projectId name description status priority manager members startDate endDate progress')
    .populate('createdBy', 'fullName email role employeeId')
    .populate('creatorEmployee', 'employeeId fullName email designation department')
    .populate('assignedTo', 'employeeId fullName email designation department user')
    .populate('assignedManager', 'employeeId fullName email designation department')
    .populate('assignedHr', 'employeeId fullName email designation department')
    .populate('assignedBy', 'fullName email role')
    .populate('recruitment', 'jobId title department status')
    .populate('proposedBy', 'fullName email role');
}

function serializeTask(task, user) {
  const obj = task.toJSON ? task.toJSON() : { ...task };
  obj.version = task.__v != null ? task.__v : obj.__v;
  const status = obj.status;
  const terminal = status === 'Completed' || status === 'Cancelled';
  obj.isOverdue = Boolean(
    obj.dueDate && !terminal && new Date(obj.dueDate).getTime() < startOfToday().getTime(),
  );
  obj.isCompleted = status === 'Completed';
  if (user && user.role === 'EMPLOYEE') {
    // Candidate details are recruitment-sensitive and hidden from ordinary
    // employee accounts even when they are assigned a recruitment task.
    delete obj.recruitmentCandidate;
  }
  return obj;
}

function activityPopulate(query) {
  return query
    .populate('updatedBy', 'fullName email role employeeId')
    .populate('attachedDocuments', 'title originalName category mimeType referenceId size fileExtension createdAt')
    .populate('commentId', 'comment authorName createdAt');
}

function serializeActivity(activity) {
  const obj = activity.toJSON ? activity.toJSON() : { ...activity };
  obj.id = String(activity._id);
  if (obj.updatedBy && typeof obj.updatedBy === 'object') {
    obj.updatedBy = {
      id: String(obj.updatedBy._id || obj.updatedBy.id),
      name: obj.updatedBy.fullName || obj.updatedBy.name || obj.actorName || 'Unknown',
      email: obj.updatedBy.email,
      role: obj.updatedBy.role,
      employeeId: obj.updatedBy.employeeId,
    };
  }
  return obj;
}

function commentPopulate(query) {
  return query
    .populate('author', 'fullName email role employeeId')
    .populate('attachedDocuments', 'title originalName category mimeType referenceId size fileExtension createdAt');
}

function serializeComment(comment) {
  const obj = comment.toJSON ? comment.toJSON() : { ...comment };
  obj.id = String(comment._id);
  if (obj.author && typeof obj.author === 'object') {
    obj.author = {
      id: String(obj.author._id || obj.author.id),
      name: obj.author.fullName || obj.author.name || 'Unknown',
      email: obj.author.email,
      role: obj.author.role,
      employeeId: obj.author.employeeId,
    };
  }
  return obj;
}

async function actorNameFor(user) {
  try {
    const u = await User.findById(user._id).select('fullName').lean();
    return (u && u.fullName) || user.fullName || undefined;
  } catch {
    return user.fullName || undefined;
  }
}

async function taskPermissions(user, task) {
  const [canEditMetadata, canWork, canAssign, canDelete, canView] = await Promise.all([
    canEditTaskMetadata(user, task),
    canWorkOnTask(user, task),
    canManageAssignments(user, task),
    canDeleteTask(user, task),
    canViewTask(user, task),
  ]);
  return {
    canView,
    canEditMetadata,
    canUpdateProgress: canWork,
    canChangeStatus: canWork,
    canComment: canWork,
    canProposeDeadline: canWork && !canEditMetadata,
    canManageAssignments: canAssign,
    canDelete,
    canUploadDocuments: canWork,
    canDecideDeadline: ['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER'].includes(user.role) && userHasPermission(user, 'tasks:write') && canWork,
  };
}

/* -------------------------- validation helpers -------------------------- */

async function validateAssigneeList(user, raw) {
  if (!Array.isArray(raw)) throw ApiError.badRequest('assignedTo must be an array of employee ids.');
  const unique = [...new Set(raw.filter(Boolean).map(String))];
  if (!unique.length) throw ApiError.badRequest('At least one employee must be assigned to a task.');
  for (const id of unique) {
    if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid assigned employee id.');
  }
  const employees = await Employee.find({ _id: { $in: unique } }).select('_id');
  if (employees.length !== unique.length) throw ApiError.badRequest('One or more assigned employees do not exist.');
  for (const id of unique) {
    if (!(await canAssignEmployee(user, id))) {
      throw ApiError.forbidden('You can only assign tasks to employees within your authorized team scope.');
    }
  }
  return unique;
}

async function resolveEmployeeRef(user, raw, field, { requireScope = true } = {}) {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return null;
  const id = String(raw);
  if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest(`Invalid ${field} employee id.`);
  const exists = await Employee.findById(id).select('_id');
  if (!exists) throw ApiError.badRequest(`${field} employee not found.`);
  if (requireScope && !(await canAssignEmployee(user, id))) {
    throw ApiError.forbidden(`${field} must be an employee within your authorized team scope.`);
  }
  return exists._id;
}

async function resolveProjectForTask(user, raw) {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return null;
  const idStr = String(raw);
  const project = mongoose.isValidObjectId(idStr)
    ? await Project.findOne({ _id: idStr, deletedAt: null })
    : await Project.findOne({ projectId: idStr, deletedAt: null });
  if (!project) throw ApiError.badRequest('Project not found.');
  if (!(await canViewProject(user, project))) {
    throw ApiError.forbidden('You do not have access to the selected project.');
  }
  return project;
}

async function resolveRecruitmentInput(user, body, currentJobId) {
  const hasInput =
    body.recruitment !== undefined ||
    body.recruitmentCandidate !== undefined ||
    body.candidateId !== undefined;
  if (!hasInput) return { touched: false };
  if (!['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER'].includes(user.role)) {
    throw ApiError.forbidden('Only HR, Managers and Administrators can link tasks to recruitment records.');
  }
  if (body.recruitment === null || body.recruitment === '') {
    return { touched: true, recruitment: null, recruitmentCandidate: null, candidateSupplied: true };
  }
  const jobInput = body.recruitment !== undefined ? body.recruitment : currentJobId;
  if (!jobInput) {
    throw ApiError.badRequest('A recruitment job is required when specifying a candidate.');
  }
  const jobKey = String(jobInput);
  const job = mongoose.isValidObjectId(jobKey)
    ? await Hiring.findById(jobKey)
    : await Hiring.findOne({ jobId: jobKey });
  if (!job) throw ApiError.badRequest('Recruitment job not found.');

  let candidateInput = body.recruitmentCandidate;
  let candidateId = body.candidateId;
  if (candidateInput && typeof candidateInput === 'object') {
    candidateId = candidateInput.candidateId || candidateInput._id || candidateInput.id || candidateId;
  }
  let snapshot;
  let candidateSupplied = false;
  if (candidateId) {
    candidateSupplied = true;
    const key = String(candidateId);
    if (!mongoose.isValidObjectId(key)) throw ApiError.badRequest('Invalid recruitment candidate id.');
    const candidate = (job.candidates || []).find((c) => String(c._id) === key);
    if (!candidate) throw ApiError.badRequest('Candidate does not belong to the selected recruitment job.');
    snapshot = {
      candidateId: candidate._id,
      name: candidate.name,
      email: candidate.email,
      stage: candidate.stage,
    };
  } else if (candidateInput && typeof candidateInput === 'object' && candidateInput.name) {
    candidateSupplied = true;
    snapshot = {
      name: String(candidateInput.name).trim().slice(0, 200),
      email: candidateInput.email ? String(candidateInput.email).trim().toLowerCase().slice(0, 200) : undefined,
      stage: candidateInput.stage ? String(candidateInput.stage).trim().slice(0, 60) : undefined,
    };
  } else if (candidateInput !== undefined && candidateInput !== null) {
    throw ApiError.badRequest('Invalid recruitmentCandidate payload.');
  }
  return {
    touched: true,
    job,
    recruitment: job._id,
    recruitmentCandidate: snapshot,
    candidateSupplied,
  };
}

function recruitmentNeedsRole(body) {
  if (body.recruitment !== undefined || body.recruitmentCandidate !== undefined || body.candidateId !== undefined) return true;
  if (body.category && RECRUITMENT_CATEGORIES.includes(body.category)) return true;
  return false;
}

function defaultProgressUpdateActivity(mode, task) {
  if (mode === 'progress') return `Progress updated to ${task.progress}%`;
  if (mode === 'status') return `Status changed to ${task.status}`;
  return undefined;
}

/* ------------------------- activity / notification ------------------------- */

async function persistTaskWithActivity(task, activityPayload, req) {
  let activity;
  try {
    activity = await TaskActivity.create(activityPayload);
    await task.save();
  } catch (err) {
    if (activity) {
      await TaskActivity.deleteOne({ _id: activity._id }).catch((cleanupErr) => {
        console.error(JSON.stringify({
          level: 'error',
          event: 'task.activity.rollback_failed',
          taskId: String(task._id),
          activityId: String(activity._id),
          message: cleanupErr.message,
        }));
      });
    }
    handleTaskWriteError(err);
  }
  if (activity && Array.isArray(activityPayload.attachedDocuments) && activityPayload.attachedDocuments.length) {
    try {
      await Document.updateMany(
        { _id: { $in: activityPayload.attachedDocuments }, task: task._id },
        { $set: { taskUpdate: activity._id } },
      );
    } catch (err) {
      console.error(JSON.stringify({
        level: 'error',
        event: 'task.document.link_failed',
        taskId: String(task._id),
        activityId: String(activity._id),
        message: err.message,
      }));
    }
  }
  return activity;
}

async function resolveEmployeeUserIds(employeeIds) {
  const ids = (employeeIds || []).map(String).filter(Boolean);
  if (!ids.length) return [];
  const employees = await Employee.find({ _id: { $in: ids } }).select('user employeeId email').lean();
  const userIds = new Set();
  const codes = new Set();
  for (const emp of employees) {
    if (emp.user) userIds.add(String(emp.user));
    if (emp.employeeId) codes.add(emp.employeeId);
  }
  const unresolvedCodes = [...codes];
  if (unresolvedCodes.length) {
    const users = await User.find({ employeeId: { $in: unresolvedCodes } }).select('_id employeeId').lean();
    for (const u of users) userIds.add(String(u._id));
  }
  return [...userIds];
}

async function notifyTaskAudience(task, { title, message, priority = 'Normal', excludeUserIds = [], extraEmployeeIds = [] }) {
  try {
    const employeeIds = new Set([
      ...(task.assignedTo || []).map(idOf),
      ...(task.assignedManager ? [idOf(task.assignedManager)] : []),
      ...(task.assignedHr ? [idOf(task.assignedHr)] : []),
      ...extraEmployeeIds.map(idOf),
    ].filter(Boolean));
    const userIds = new Set(await resolveEmployeeUserIds([...employeeIds]));
    if (task.createdBy) userIds.add(idOf(task.createdBy));
    for (const ex of excludeUserIds) userIds.delete(String(ex));
    if (!userIds.size) return;
    const docs = [...userIds].map((userId) => ({
      user: userId,
      type: 'task_update',
      title: String(title).slice(0, 255),
      message: String(message),
      relatedEntityType: 'Task',
      relatedEntityId: task._id,
      channels: { inApp: true, email: false },
      priority: ['Low', 'Normal', 'High', 'Urgent'].includes(priority) ? priority : 'Normal',
    }));
    await Notification.insertMany(docs, { ordered: false });
  } catch (err) {
    console.error(JSON.stringify({
      level: 'error',
      event: 'task.notification_failed',
      taskId: String(task._id),
      message: err.message,
    }));
  }
}

function notificationPriority(priority) {
  if (priority === 'Critical') return 'Urgent';
  if (priority === 'High') return 'High';
  if (priority === 'Low') return 'Low';
  return 'Normal';
}

/* --------------------------- list query builder --------------------------- */

async function myTasksClause(user) {
  const me = await myEmployee(user);
  const or = [{ createdBy: user._id }, { assignedBy: user._id }];
  if (me) {
    or.push(
      { assignedTo: me._id },
      { creatorEmployee: me._id },
      { assignedManager: me._id },
      { assignedHr: me._id },
    );
  }
  return { $or: or };
}

async function createdByMeClause(user) {
  const me = await myEmployee(user);
  const or = [{ createdBy: user._id }];
  if (me) or.push({ creatorEmployee: me._id });
  return { $or: or };
}

async function assignedTasksClause(user) {
  const me = await myEmployee(user);
  if (user.role === 'EMPLOYEE') {
    if (!me) return { _id: null };
    return { assignedTo: me._id };
  }
  const or = [{ assignedBy: user._id }, { createdBy: user._id }];
  if (me) or.push({ assignedTo: me._id }, { assignedManager: me._id }, { assignedHr: me._id });
  return { $or: or };
}

function overdueClause() {
  return { status: { $nin: ['Completed', 'Cancelled'] }, dueDate: { $ne: null, $lt: startOfToday() } };
}

function pendingClause() {
  return { status: { $nin: ['Completed', 'Cancelled'] } };
}

function recruitmentClause() {
  return { $or: [{ recruitment: { $ne: null } }, { category: { $in: RECRUITMENT_CATEGORIES } }] };
}

async function resolveProjectFilter(value) {
  if (!value) return null;
  const key = String(value);
  const project = mongoose.isValidObjectId(key)
    ? await Project.findOne({ _id: key, deletedAt: null }).select('_id')
    : await Project.findOne({ projectId: key, deletedAt: null }).select('_id');
  if (!project) throw ApiError.badRequest('Project filter not found.');
  return project._id;
}

async function resolveEmployeeFilter(value, field) {
  if (!value) return null;
  const key = String(value);
  let employee;
  if (mongoose.isValidObjectId(key)) {
    employee = await Employee.findById(key).select('_id');
  } else {
    employee = await Employee.findOne({ employeeId: key }).select('_id');
  }
  if (!employee) throw ApiError.badRequest(`${field} filter not found.`);
  return employee._id;
}

async function resolveRecruitmentFilter(value) {
  if (!value) return null;
  const key = String(value);
  const job = mongoose.isValidObjectId(key)
    ? await Hiring.findById(key).select('_id')
    : await Hiring.findOne({ jobId: key }).select('_id');
  if (!job) throw ApiError.badRequest('Recruitment filter not found.');
  return job._id;
}

/**
 * Build the MongoDB filter for task lists/reports. `view` controls the tab.
 */
async function buildTaskFilter(user, query = {}, view = 'all', forcedProjectId = null) {
  const clauses = [{ deletedAt: null }];
  const scope = await taskScopeFilter(user);
  if (scope && Object.keys(scope).length) clauses.push(scope);

  if (view === 'my') clauses.push(await myTasksClause(user));
  else if (view === 'created') clauses.push(await createdByMeClause(user));
  else if (view === 'assigned') clauses.push(await assignedTasksClause(user));
  else if (view === 'recruitment') clauses.push(recruitmentClause());
  else if (view === 'overdue') clauses.push(overdueClause());
  else if (view === 'pending') clauses.push(pendingClause());

  if (forcedProjectId) clauses.push({ project: forcedProjectId });
  if (query.project) {
    const projectId = await resolveProjectFilter(query.project);
    if (projectId) clauses.push({ project: projectId });
  }
  if (query.recruitment) {
    const jobId = await resolveRecruitmentFilter(query.recruitment);
    if (jobId) clauses.push({ recruitment: jobId });
  }
  if (query.status) {
    const statuses = String(query.status).split(',').map((s) => s.trim()).filter(Boolean);
    for (const s of statuses) validateEnum(s, STATUSES, 'status');
    clauses.push(statuses.length === 1 ? { status: statuses[0] } : { status: { $in: statuses } });
  }
  if (query.priority) {
    const priorities = String(query.priority).split(',').map((s) => s.trim()).filter(Boolean);
    for (const p of priorities) validateEnum(p, PRIORITIES, 'priority');
    clauses.push(priorities.length === 1 ? { priority: priorities[0] } : { priority: { $in: priorities } });
  }
  if (query.category) {
    validateEnum(query.category, CATEGORIES, 'category');
    clauses.push({ category: query.category });
  }
  if (query.taskType) {
    validateEnum(query.taskType, ['self_declared', 'assigned'], 'taskType');
    clauses.push({ taskType: query.taskType });
  }
  if (query.assignee) {
    const empId = await resolveEmployeeFilter(query.assignee, 'assignee');
    if (empId) clauses.push({ assignedTo: empId });
  }
  if (query.createdBy) {
    const key = String(query.createdBy);
    if (!mongoose.isValidObjectId(key)) throw ApiError.badRequest('Invalid createdBy filter.');
    clauses.push({ createdBy: key });
  }
  if (query.dueFrom || query.dueTo) {
    const due = {};
    if (query.dueFrom) due.$gte = parseOptionalDate(query.dueFrom, 'dueFrom');
    if (query.dueTo) due.$lte = parseOptionalDate(query.dueTo, 'dueTo', { endOfDay: true });
    clauses.push({ dueDate: due });
  }
  if (query.startFrom || query.startTo) {
    const start = {};
    if (query.startFrom) start.$gte = parseOptionalDate(query.startFrom, 'startFrom');
    if (query.startTo) start.$lte = parseOptionalDate(query.startTo, 'startTo', { endOfDay: true });
    clauses.push({ startDate: start });
  }
  if (query.overdue === 'true' || query.overdue === '1') clauses.push(overdueClause());
  if (query.q) {
    const rx = new RegExp(escapeRegex(String(query.q).slice(0, 100)), 'i');
    clauses.push({ $or: [{ title: rx }, { description: rx }, { referenceId: rx }] });
  }
  return { $and: clauses };
}

async function listTasksInternal(req, res, { view = 'all', forcedProjectId = null } = {}) {
  if (!userHasAnyPermission(req.user, ['tasks:read', 'tasks:read_own', 'tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to view tasks.');
  }
  if (view === 'recruitment' && !(await canViewRecruitmentTasks(req.user))) {
    throw ApiError.forbidden('You do not have permission to view recruitment tasks.');
  }
  const filter = await buildTaskFilter(req.user, req.query, view, forcedProjectId);
  const { page, limit, skip } = parsePagination(req.query);
  const sort = parseSort(req.query);
  const [total, tasks] = await Promise.all([
    Task.countDocuments(filter),
    taskPopulate(Task.find(filter).sort(sort).skip(skip).limit(limit)),
  ]);
  const out = tasks.map((t) => serializeTask(t, req.user));
  res.json({
    count: out.length,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    limit,
    tasks: out,
  });
}

/* ------------------------------- read APIs ------------------------------- */

exports.list = catchAsync(async (req, res) => {
  const view = String(req.query.view || req.query.tab || 'all');
  if (view === 'project') {
    if (!req.query.project) throw ApiError.badRequest('project query parameter is required for project tasks.');
    const project = mongoose.isValidObjectId(String(req.query.project))
      ? await Project.findOne({ _id: req.query.project, deletedAt: null }).select('_id')
      : await Project.findOne({ projectId: String(req.query.project), deletedAt: null }).select('_id');
    if (!project) throw ApiError.notFound('Project not found.');
    if (!(await canViewProject(req.user, project))) throw ApiError.forbidden('You do not have access to this project.');
    return listTasksInternal(req, res, { view: 'all', forcedProjectId: project._id });
  }
  return listTasksInternal(req, res, { view });
});

exports.listMy = catchAsync((req, res) => listTasksInternal(req, res, { view: 'my' }));
exports.listCreated = catchAsync((req, res) => listTasksInternal(req, res, { view: 'created' }));
exports.listAssigned = catchAsync((req, res) => listTasksInternal(req, res, { view: 'assigned' }));
exports.listOverdue = catchAsync((req, res) => listTasksInternal(req, res, { view: 'overdue' }));
exports.listPending = catchAsync((req, res) => listTasksInternal(req, res, { view: 'pending' }));
exports.listRecruitment = catchAsync((req, res) => listTasksInternal(req, res, { view: 'recruitment' }));

exports.listProjectTasks = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['tasks:read', 'tasks:read_own', 'tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to view tasks.');
  }
  const key = String(req.params.projectId);
  const project = mongoose.isValidObjectId(key)
    ? await Project.findOne({ _id: key, deletedAt: null })
    : await Project.findOne({ projectId: key, deletedAt: null });
  if (!project) throw ApiError.notFound('Project not found.');
  if (!(await canViewProject(req.user, project))) throw ApiError.forbidden('You do not have access to this project.');
  return listTasksInternal(req, res, { view: 'all', forcedProjectId: project._id });
});

exports.getOne = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['tasks:read', 'tasks:read_own', 'tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to view tasks.');
  }
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');
  if (!(await canViewTask(req.user, task))) {
    throw ApiError.forbidden('You do not have access to this task.');
  }
  const populated = await taskPopulate(Task.findById(task._id));
  const permissions = await taskPermissions(req.user, task);
  res.json({ task: serializeTask(populated, req.user), permissions });
});

/* ------------------------------ create task ------------------------------ */

exports.create = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to create tasks.');
  }
  const user = req.user;
  const body = req.body || {};
  const privileged = ['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER'].includes(user.role) && userHasPermission(user, 'tasks:write');
  const me = await myEmployee(user);

  if (!body.title || !String(body.title).trim()) throw ApiError.badRequest('Task title is required.');
  if (String(body.title).trim().length > 200) throw ApiError.badRequest('Task title must be 200 characters or fewer.');

  let taskType = body.taskType;
  if (!privileged) {
    if (taskType && taskType !== 'self_declared') {
      throw ApiError.forbidden('Employees can only create self-declared tasks.');
    }
    taskType = 'self_declared';
  } else if (!taskType) {
    taskType = 'assigned';
  }
  validateEnum(taskType, ['self_declared', 'assigned'], 'taskType');

  validateEnum(body.priority, PRIORITIES, 'priority');
  validateEnum(body.status, STATUSES, 'status');
  validateEnum(body.category, CATEGORIES, 'category');

  if (recruitmentNeedsRole(body)) {
    if (!['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER'].includes(user.role)) {
      throw ApiError.forbidden('Only HR, Managers and Administrators can create recruitment tasks.');
    }
  }

  let assignedTo;
  let teamLead = null;
  if (!privileged) {
    if (!me) throw ApiError.badRequest('No employee record is linked to your account.');
    const rawAssigned = body.assignedTo !== undefined ? body.assignedTo : body.assignedEmployeeIds;
    if (rawAssigned !== undefined) {
      if (!Array.isArray(rawAssigned)) throw ApiError.badRequest('assignedTo must be an array of employee ids.');
      const unique = [...new Set(rawAssigned.filter(Boolean).map(String))];
      if (unique.some((id) => id !== String(me._id))) {
        throw ApiError.forbidden('Employees can only create self-declared tasks assigned to themselves.');
      }
    }
    assignedTo = [me._id];
  } else if (taskType === 'self_declared') {
    if (!me) throw ApiError.badRequest('No employee record is linked to your account.');
    assignedTo = [me._id];
  } else {
    const rawAssigned = body.assignedTo !== undefined ? body.assignedTo : body.assignedEmployeeIds;
    assignedTo = await validateAssigneeList(user, rawAssigned);
  }

  // NEW: HR/Manager creates task and chooses a team lead (instead of assignedTo)
  if (privileged && body.teamLead) {
    teamLead = await resolveEmployeeRef(user, body.teamLead, 'teamLead', { requireScope: true });
    // For privileged users creating assigned tasks with a team lead, we don't set assignedTo
    // The team lead will assign employees later via lead-assign endpoint
    assignedTo = [];
  }

  const project = await resolveProjectForTask(user, body.project);
  const recruitment = await resolveRecruitmentInput(user, body, null);
  if (recruitment.touched && !recruitment.job && body.recruitment !== null && body.recruitment !== '') {
    // resolveRecruitmentInput already throws when a candidate lacks a job.
  }

  let assignedManager = null;
  let assignedHr = null;
  if (privileged) {
    if (body.assignedManager !== undefined) {
      assignedManager = await resolveEmployeeRef(user, body.assignedManager, 'assignedManager');
    } else if (project && project.manager) {
      assignedManager = project.manager;
    } else if (user.role === 'MANAGER' && me) {
      assignedManager = me._id;
    }
    if (body.assignedHr !== undefined) {
      assignedHr = await resolveEmployeeRef(user, body.assignedHr, 'assignedHr');
    } else if (user.role === 'HR' && me) {
      assignedHr = me._id;
    }
  } else if (me) {
    // Self-declared tasks inherit the employee's manager / assigned HR if set.
    if (me.manager) {
      const mgr = await Employee.findOne({ employeeId: me.manager }).select('_id');
      if (mgr) assignedManager = mgr._id;
    }
    if (me.assignedHrId) {
      const hrEmp = await Employee.findOne({ employeeId: me.assignedHrId }).select('_id');
      if (hrEmp) assignedHr = hrEmp._id;
    }
  }

  const startDate = parseOptionalDate(body.startDate, 'startDate');
  const dueDate = parseOptionalDate(body.dueDate, 'dueDate');
  if (startDate && dueDate && dueDate < startDate) throw ApiError.badRequest('Due date cannot be earlier than the start date.');

  const rawProgress = parseNumber(body.progress, 'progress', { min: 0, max: 100 });
  let progress = rawProgress === undefined || rawProgress === null ? 0 : rawProgress;
  let status = body.status || 'To Do';
  let completedAt = null;
  if (status === 'Completed') {
    progress = 100;
    completedAt = body.completedAt !== undefined ? parseOptionalDate(body.completedAt, 'completedAt') || new Date() : new Date();
  }

  const estimatedHours = parseNumber(body.estimatedHours, 'estimatedHours', { min: 0, max: 10000 });
  const actualHours = parseNumber(body.actualHours, 'actualHours', { min: 0, max: 10000 });
  const tags = normalizeTags(body.tags);

  const task = new Task({
    title: String(body.title).trim(),
    description: String(body.description || '').trim().slice(0, 5000),
    project: project ? project._id : undefined,
    category: body.category || (recruitment.touched && recruitment.job ? 'Recruitment' : 'General'),
    taskType,
    createdBy: user._id,
    creatorRole: user.role,
    creatorEmployee: me ? me._id : undefined,
    assignedTo,
    assignedManager: assignedManager || undefined,
    assignedHr: assignedHr || undefined,
    assignedBy: user._id,
    assignedByRole: user.role,
    teamLead,
    assignmentMode: body.assignmentMode || 'shared',
    assignedByLead: user._id,
    leadAssignedAt: new Date(),
    priority: body.priority || 'Medium',
    status,
    startDate: startDate || undefined,
    dueDate: dueDate || undefined,
    completedAt: completedAt || undefined,
    progress,
    estimatedHours: estimatedHours === null ? undefined : estimatedHours,
    actualHours: actualHours === null ? undefined : actualHours,
    tags: tags || [],
    recruitment: recruitment.touched ? recruitment.recruitment || undefined : undefined,
    recruitmentCandidate: recruitment.touched ? recruitment.recruitmentCandidate || undefined : undefined,
  });

  try {
    await task.save();
  } catch (err) {
    handleTaskWriteError(err);
  }

  const actorName = await actorNameFor(user);
  let activity;
  try {
    activity = await TaskActivity.create({
      task: task._id,
      project: task.project,
      type: 'created',
      updatedBy: user._id,
      updatedByRole: user.role,
      actorName,
      previousStatus: null,
      newStatus: task.status,
      previousProgress: 0,
      progress: task.progress,
      updateDescription: body.updateDescription ? String(body.updateDescription).trim().slice(0, 5000) : 'Task created',
      comments: body.comment ? String(body.comment).trim().slice(0, 5000) : undefined,
    });
  } catch (err) {
    await Task.deleteOne({ _id: task._id }).catch(() => {});
    throw err;
  }

  await notifyTaskAudience(task, {
    title: `New task: ${task.title}`,
    message: `${task.referenceId || 'Task'} was assigned to you by ${actorName || user.role}.`,
    priority: notificationPriority(task.priority),
    excludeUserIds: [user._id],
  }).catch(() => {});

  logAudit(req, {
    action: 'task.create',
    targetType: 'Task',
    targetId: task._id,
    description: `Created ${task.taskType} task ${task.referenceId || task.title}`,
  });

  const populated = await taskPopulate(Task.findById(task._id));
  const permissions = await taskPermissions(user, task);
  res.status(201).json({
    task: serializeTask(populated, user),
    activity: serializeActivity(activity),
    permissions,
  });
});

/* ------------------------------ update task ------------------------------ */

function normalizeChangeValue(value) {
  if (value === undefined || value === null) return null;
  if (Array.isArray(value)) return value.map((v) => (v && v._id ? String(v._id) : String(v)));
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') return value._id ? String(value._id) : value;
  return value;
}

function sameIdArray(a, b) {
  const left = (a || []).map(idOf).filter(Boolean);
  const right = (b || []).map(idOf).filter(Boolean);
  return left.length === right.length && left.every((v, i) => v === right[i]);
}

/* Calculate parent task progress and status from assignees (shared mode).
   For split mode, the caller should check sub-task completion separately. */
function calculateParentProgressAndStatus(task) {
  let newProgress = task.progress;
  let newStatus = task.status;

  if (task.assignmentMode === 'shared') {
    // Calculate progress from assignees
    const assignees = task.assignees || [];
    if (assignees.length > 0) {
      const totalProgress = assignees.reduce((sum, a) => sum + (a.progress || 0), 0);
      newProgress = Math.round(totalProgress / assignees.length);
    }
    // If all assignees are Completed, move to Review
    const allCompleted = assignees.every((a) => a.status === 'Completed');
    if (allCompleted && newStatus !== 'Review' && newStatus !== 'Cancelled') {
      newStatus = 'Review';
    }
  } else if (task.assignmentMode === 'split') {
    // For split mode, keep current progress; sub-task completion
    // will trigger main task status change to Review independently.
    // The main task progress can be calculated from sub-tasks by querying
    // Task.find({ parentTask: task._id, deletedAt: null }). 
    newProgress = task.progress;
  }

  return { newProgress, newStatus };
}

function sameValue(a, b) {
  if (a instanceof Date || b instanceof Date) {
    const av = a ? new Date(a).getTime() : null;
    const bv = b ? new Date(b).getTime() : null;
    return av === bv;
  }
  return String(a ?? '') === String(b ?? '');
}

async function updateTaskInternal(req, res, { mode = 'generic' } = {}) {
  if (!userHasAnyPermission(req.user, ['tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to update tasks.');
  }
  const user = req.user;
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');

  const [canMeta, canWork, canAssign] = await Promise.all([
    canEditTaskMetadata(user, task),
    canWorkOnTask(user, task),
    canManageAssignments(user, task),
  ]);
  if (!canWork && !canMeta) {
    throw ApiError.forbidden('You do not have permission to update this task.');
  }

  const body = req.body || {};
  assertVersion(task, body);
  if (mode === 'progress' && body.progress === undefined) {
    throw ApiError.badRequest('progress is required.');
  }
  if (mode === 'status' && !body.status) {
    throw ApiError.badRequest('status is required.');
  }

  if (mode === 'generic' && !canMeta) {
    const forbiddenFields = [
      'title', 'description', 'project', 'category', 'priority', 'startDate',
      'estimatedHours', 'tags', 'recruitment', 'recruitmentCandidate', 'candidateId',
    ];
    if (forbiddenFields.some((k) => body[k] !== undefined)) {
      throw ApiError.forbidden(
        'You can only update progress, status, comments, actual hours, documents or propose a deadline on this task.',
      );
    }
  }
  if (recruitmentNeedsRole(body) && !['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER'].includes(user.role)) {
    throw ApiError.forbidden('Only HR, Managers and Administrators can manage recruitment tasks.');
  }

  const previousStatus = task.status;
  const previousProgress = task.progress;
  const previousDueDate = task.dueDate;
  const previousProposedDueDate = task.proposedDueDate;
  const previousProposalStatus = task.deadlineProposalStatus;
  const changes = [];
  const record = (field, from, to) => {
    changes.push({ field, from: normalizeChangeValue(from), to: normalizeChangeValue(to) });
  };

  const metaAllowed = canMeta && mode === 'generic';

  if (metaAllowed) {
    if (body.priority !== undefined) {
      validateEnum(body.priority, PRIORITIES, 'priority');
      if (task.priority !== body.priority) {
        record('priority', task.priority, body.priority);
        task.priority = body.priority;
      }
    }
    if (body.category !== undefined) {
      validateEnum(body.category, CATEGORIES, 'category');
      if (RECRUITMENT_CATEGORIES.includes(body.category) && !['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER'].includes(user.role)) {
        throw ApiError.forbidden('Only HR, Managers and Administrators can assign recruitment categories.');
      }
      if (task.category !== body.category) {
        record('category', task.category, body.category);
        task.category = body.category;
      }
    }
    if (body.title !== undefined) {
      const title = String(body.title).trim();
      if (!title) throw ApiError.badRequest('Task title cannot be empty.');
      if (title.length > 200) throw ApiError.badRequest('Task title must be 200 characters or fewer.');
      if (task.title !== title) {
        record('title', task.title, title);
        task.title = title;
      }
    }
    if (body.description !== undefined) {
      const description = String(body.description).trim().slice(0, 5000);
      if (task.description !== description) {
        record('description', task.description, description);
        task.description = description;
      }
    }
    if (body.startDate !== undefined) {
      const parsed = parseOptionalDate(body.startDate, 'startDate');
      const next = parsed || undefined;
      if (!sameValue(task.startDate, next)) {
        record('startDate', task.startDate, next);
        task.startDate = next;
      }
    }
    if (body.dueDate !== undefined) {
      const parsed = parseOptionalDate(body.dueDate, 'dueDate');
      const next = parsed || undefined;
      if (!sameValue(task.dueDate, next)) {
        record('dueDate', task.dueDate, next);
        task.dueDate = next;
      }
    }
    if (body.estimatedHours !== undefined) {
      const parsed = parseNumber(body.estimatedHours, 'estimatedHours', { min: 0, max: 10000 });
      const next = parsed === null ? undefined : parsed;
      if (task.estimatedHours !== next) {
        record('estimatedHours', task.estimatedHours, next);
        task.estimatedHours = next;
      }
    }
    if (body.tags !== undefined) {
      const tags = normalizeTags(body.tags);
      if (!sameIdArray(task.tags || [], tags || [])) {
        record('tags', task.tags || [], tags || []);
        task.tags = tags || [];
      }
    }
    if (body.project !== undefined) {
      const project = await resolveProjectForTask(user, body.project);
      const nextProjectId = project ? project._id : undefined;
      if (!sameValue(idOf(task.project), idOf(nextProjectId))) {
        record('project', idOf(task.project), idOf(nextProjectId));
        task.project = nextProjectId;
      }
    }
    if (body.recruitment !== undefined || body.recruitmentCandidate !== undefined || body.candidateId !== undefined) {
      const rec = await resolveRecruitmentInput(user, body, task.recruitment);
      if (rec.touched) {
        const oldJob = idOf(task.recruitment);
        const newJob = idOf(rec.recruitment);
        if (oldJob !== newJob) record('recruitment', oldJob, newJob);
        task.recruitment = rec.recruitment || undefined;
        if (rec.recruitment === null) {
          if (task.recruitmentCandidate) record('recruitmentCandidate', task.recruitmentCandidate, null);
          task.recruitmentCandidate = undefined;
        } else if (rec.candidateSupplied) {
          if (!sameValue(task.recruitmentCandidate && task.recruitmentCandidate.candidateId, rec.recruitmentCandidate && rec.recruitmentCandidate.candidateId)) {
            record('recruitmentCandidate', task.recruitmentCandidate, rec.recruitmentCandidate);
          }
          task.recruitmentCandidate = rec.recruitmentCandidate || undefined;
        } else if (oldJob !== newJob) {
          task.recruitmentCandidate = undefined;
        }
      }
    }
  }

  /* ------------------------------ assignments ------------------------------ */
  const rawAssignees = body.assignedTo !== undefined ? body.assignedTo : body.assignedEmployeeIds;
  const hasAssignmentInput =
    rawAssignees !== undefined || body.assignedManager !== undefined || body.assignedHr !== undefined;
  if (hasAssignmentInput) {
    if (!canAssign) {
      throw ApiError.forbidden('You do not have permission to change task assignments.');
    }
    if (rawAssignees !== undefined) {
      const next = await validateAssigneeList(user, rawAssignees);
      if (!sameIdArray(task.assignedTo, next)) {
        record('assignedTo', task.assignedTo, next);
        task.assignedTo = next;
      }
    }
    if (body.assignedManager !== undefined) {
      const next = await resolveEmployeeRef(user, body.assignedManager, 'assignedManager');
      if (!sameValue(idOf(task.assignedManager), idOf(next))) {
        record('assignedManager', idOf(task.assignedManager), idOf(next));
        task.assignedManager = next || undefined;
      }
    }
    if (body.assignedHr !== undefined) {
      const next = await resolveEmployeeRef(user, body.assignedHr, 'assignedHr');
      if (!sameValue(idOf(task.assignedHr), idOf(next))) {
        record('assignedHr', idOf(task.assignedHr), idOf(next));
        task.assignedHr = next || undefined;
      }
    }
    if (changes.some((c) => ['assignedTo', 'assignedManager', 'assignedHr'].includes(c.field))) {
      task.assignedBy = user._id;
      task.assignedByRole = user.role;
    }
  }

  /* -------------------------- status and progress -------------------------- */
  let statusChanged = false;
  let progressChanged = false;
  let targetStatus = task.status;
  if (body.status !== undefined) {
    validateEnum(body.status, STATUSES, 'status');
    targetStatus = body.status;
  }
  let requestedProgress;
  if (body.progress !== undefined) {
    requestedProgress = parseNumber(body.progress, 'progress', { min: 0, max: 100 });
    if (targetStatus === 'Completed' && requestedProgress !== 100) {
      throw ApiError.badRequest('A completed task must have 100% progress.');
    }
  }

  if (body.status !== undefined && body.status !== task.status) {
    record('status', task.status, body.status);
    task.status = body.status;
    statusChanged = true;
    if (body.status === 'Completed') {
      if (!task.completedAt) {
        task.completedAt = body.completedAt !== undefined
          ? parseOptionalDate(body.completedAt, 'completedAt') || new Date()
          : new Date();
      }
    } else if (previousStatus === 'Completed' || body.status === 'Cancelled') {
      task.completedAt = undefined;
    }
  } else if (body.status === 'Completed' && body.status === task.status) {
    if (!task.completedAt) task.completedAt = new Date();
  }

  if (task.status === 'Completed') {
    if (task.progress !== 100) {
      record('progress', task.progress, 100);
      task.progress = 100;
      progressChanged = true;
    }
  } else if (requestedProgress !== undefined) {
    if (task.progress !== requestedProgress) {
      record('progress', task.progress, requestedProgress);
      task.progress = requestedProgress;
      progressChanged = true;
    }
  }
  if (previousProgress !== task.progress) progressChanged = true;

  if (body.actualHours !== undefined) {
    const parsed = parseNumber(body.actualHours, 'actualHours', { min: 0, max: 10000 });
    const next = parsed === null ? undefined : parsed;
    if (task.actualHours !== next) {
      record('actualHours', task.actualHours, next);
      task.actualHours = next;
    }
  }

/* ------------------------- deadline proposal workflow ------------------------- */
  let proposalActivityType = null;
  let deadlineProposed = false;
  let autoAccepted = false;
  const decision = body.deadlineProposalDecision !== undefined ? body.deadlineProposalDecision : body.deadlineDecision;
  const hasProposalInput = body.proposedDueDate !== undefined || (!canMeta && body.dueDate !== undefined);
  if (decision !== undefined) {
    if (!['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER'].includes(user.role) || !userHasPermission(user, 'tasks:write')) {
      throw ApiError.forbidden('You do not have permission to decide deadline proposals.');
    }
    if (!['accepted', 'rejected'].includes(decision)) {
      throw ApiError.badRequest('deadlineProposalDecision must be "accepted" or "rejected".');
    }
    if (hasProposalInput) {
      throw ApiError.badRequest('Cannot propose and decide a deadline in the same update.');
    }
    if (previousProposalStatus !== 'pending' || !previousProposedDueDate) {
      throw ApiError.badRequest('There is no pending deadline proposal on this task.');
    }
    if (decision === 'accepted') {
      const oldDue = task.dueDate;
      task.dueDate = previousProposedDueDate;
      record('dueDate', oldDue, task.dueDate);
      task.deadlineProposalStatus = 'accepted';
      task.proposedDueDate = undefined;
      task.proposedDueDateNote = undefined;
      task.proposedBy = undefined;
      task.proposedAt = undefined;
      proposalActivityType = 'deadline_approved';
    } else {
      task.deadlineProposalStatus = 'rejected';
      proposalActivityType = 'deadline_rejected';
    }
  } else if (metaAllowed && body.dueDate !== undefined && previousProposalStatus === 'pending' && previousProposedDueDate) {
    const dueChanged = !sameValue(previousDueDate, task.dueDate);
    if (dueChanged) {
      task.deadlineProposalStatus = 'accepted';
      task.proposedDueDate = undefined;
      task.proposedDueDateNote = undefined;
      task.proposedBy = undefined;
      task.proposedAt = undefined;
      proposalActivityType = 'deadline_approved';
      autoAccepted = true;
    }
  }

  if (hasProposalInput && decision === undefined) {
    const proposedVal = body.proposedDueDate !== undefined ? body.proposedDueDate : body.dueDate;
    if (proposedVal === null || proposedVal === '') {
      throw ApiError.badRequest('proposedDueDate must be a valid date.');
    }
    const proposedDate = parseOptionalDate(proposedVal, 'proposedDueDate');
    if (task.status === 'Completed' || task.status === 'Cancelled') {
      throw ApiError.badRequest('Deadline proposals are only allowed on active tasks.');
    }
    const startRef = task.startDate;
    if (startRef && proposedDate < startRef) {
      throw ApiError.badRequest('Proposed due date cannot be earlier than the task start date.');
    }
    const noteRaw = body.proposedDueDateNote !== undefined ? body.proposedDueDateNote : body.deadlineNote;
    const note = noteRaw !== undefined ? String(noteRaw).trim().slice(0, 1000) : task.proposedDueDateNote;
    const changed =
      !sameValue(previousProposedDueDate, proposedDate) ||
      previousProposalStatus !== 'pending' ||
      (note || '') !== (task.proposedDueDateNote || '');
    if (changed) {
      record('proposedDueDate', task.proposedDueDate, proposedDate);
      task.proposedDueDate = proposedDate;
      task.proposedDueDateNote = note || undefined;
      task.proposedBy = user._id;
      task.proposedAt = new Date();
      task.deadlineProposalStatus = 'pending';
      deadlineProposed = true;
    }
  }

  /* ------------------------------ date sanity ------------------------------ */
  if (task.startDate && task.dueDate && new Date(task.dueDate) < new Date(task.startDate)) {
    throw ApiError.badRequest('Due date cannot be earlier than the start date.');
  }
  if (task.startDate && task.proposedDueDate && new Date(task.proposedDueDate) < new Date(task.startDate)) {
    throw ApiError.badRequest('Proposed due date cannot be earlier than the start date.');
  }

  /* ------------------------------- attachments ------------------------------- */
  let activityDocs = [];
  const rawDocs = body.documentIds !== undefined ? body.documentIds : body.attachedDocuments;
  if (rawDocs !== undefined) {
    if (!Array.isArray(rawDocs)) throw ApiError.badRequest('documentIds must be an array of document ids.');
    const docIds = [...new Set(rawDocs.filter(Boolean).map(String))];
    for (const id of docIds) {
      if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid attached document id.');
    }
    if (docIds.length) {
      const found = await Document.find({
        _id: { $in: docIds },
        task: task._id,
        uploadStatus: { $ne: 'deleted' },
      }).select('_id');
      if (found.length !== docIds.length) {
        throw ApiError.badRequest('One or more attached documents do not belong to this task.');
      }
      activityDocs = docIds;
    }
  }

  /* ------------------------- description and comments ------------------------- */
  const rawDescription =
    body.updateDescription !== undefined
      ? body.updateDescription
      : body.updateNote !== undefined
        ? body.updateNote
        : body.notes !== undefined
          ? body.notes
          : mode !== 'generic' && body.description !== undefined
            ? body.description
            : undefined;
  let updateDescription = rawDescription !== undefined ? String(rawDescription).trim().slice(0, 5000) : undefined;
  if (updateDescription === '') updateDescription = undefined;

  const rawComments = body.comments !== undefined ? body.comments : body.comment;
  let commentsText;
  if (rawComments !== undefined && rawComments !== null) {
    commentsText = String(rawComments).trim().slice(0, 5000);
    if (rawComments !== undefined && rawComments !== null && String(rawComments).length > 5000) {
      throw ApiError.badRequest('Comments must be 5000 characters or fewer.');
    }
    if (!commentsText) commentsText = undefined;
  }

  let activityType = mode === 'progress' ? 'progress_updated' : mode === 'status' ? 'status_changed' : 'updated';
  if (proposalActivityType) activityType = proposalActivityType;
  else if (deadlineProposed && mode === 'generic') activityType = 'deadline_proposed';

  if (!updateDescription) {
    if (proposalActivityType === 'deadline_approved') updateDescription = 'Deadline proposal accepted';
    else if (proposalActivityType === 'deadline_rejected') updateDescription = 'Deadline proposal rejected';
    else if (deadlineProposed) updateDescription = `Deadline proposed: ${task.proposedDueDate.toISOString().slice(0, 10)}`;
    else if (statusChanged) updateDescription = `Status changed from "${previousStatus}" to "${task.status}"`;
    else if (mode === 'progress' && progressChanged) updateDescription = `Progress updated to ${task.progress}%`;
    else if (mode === 'progress') updateDescription = defaultProgressUpdateActivity('progress', task);
    else if (mode === 'status') updateDescription = defaultProgressUpdateActivity('status', task);
    else if (changes.length) updateDescription = `Updated ${[...new Set(changes.map((c) => c.field))].join(', ')}`;
  }

  const forcedActivity = mode === 'progress' || mode === 'status';
  const hasActivityContent =
    changes.length > 0 ||
    Boolean(updateDescription) ||
    Boolean(commentsText) ||
    activityDocs.length > 0 ||
    Boolean(proposalActivityType) ||
    deadlineProposed ||
    forcedActivity;
  if (!hasActivityContent) {
    throw ApiError.badRequest('No changes were provided.');
  }

  task.lastActivityAt = new Date();
  const actorName = await actorNameFor(user);
  const metadata = {};
  if (changes.length) metadata.changes = changes;
  if (deadlineProposed) {
    metadata.proposedDueDate = task.proposedDueDate;
    metadata.proposedDueDateNote = task.proposedDueDateNote;
  }
  if (proposalActivityType) {
    metadata.proposedDueDate = previousProposedDueDate;
    metadata.decision = decision || 'accepted';
    if (autoAccepted) metadata.autoAccepted = true;
  }
  metadata.mode = mode;

  /* ------------------------- calculate parent progress/status ------------------------- */
  /* Recalculate progress and status from assignees or sub-tasks after every change. */
  const { newProgress, newStatus } = calculateParentProgressAndStatus(task);
  if (task.progress !== newProgress) {
    record('progress', task.progress, newProgress);
    task.progress = newProgress;
    progressChanged = true;
  }
  if (task.status !== newStatus && newStatus) {
    record('status', task.status, newStatus);
    task.status = newStatus;
    statusChanged = true;
  }
  /* ------------------------------------------------------------------------------ */

  const activityPayload = {
    task: task._id,
    project: task.project || undefined,
    type: activityType,
    updatedBy: user._id,
    updatedByRole: user.role,
    actorName,
    previousStatus,
    newStatus: task.status,
    previousProgress,
    progress: task.progress,
    updateDescription,
    comments: commentsText,
    attachedDocuments: activityDocs,
    metadata,
  };

  const activity = await persistTaskWithActivity(task, activityPayload, req);
  const populatedActivity = await activityPopulate(TaskActivity.findById(activity._id));
  const populatedTask = await taskPopulate(Task.findById(task._id));

  if (statusChanged || changes.some((c) => ['assignedTo', 'assignedManager', 'assignedHr', 'dueDate'].includes(c.field))) {
    await notifyTaskAudience(task, {
      title: `Task updated: ${task.title}`,
      message: `${actorName || user.role} updated ${task.referenceId || task.title}${statusChanged ? ` — status is now ${task.status}` : ''}.`,
      priority: notificationPriority(task.priority),
      excludeUserIds: [user._id],
    });
  }

  /* Notify team lead and HR when task moves to Review (all sub-tasks completed) */
  if (newStatus === 'Review' && task.status !== 'Review') {
    await notifyTaskAudience(task, {
      title: `Task under review: ${task.title}`,
      message: `${actorName || user.role} moved ${task.referenceId || task.title} to Review. All assignees/sub-tasks are completed.`,
      priority: 'Normal',
      excludeUserIds: [user._id],
    });
  }

  /* Check if all sibling sub-tasks are Completed (for split mode main task → Review) */
  if (task.parentTask) {
    const siblingSubTasks = await Task.find({
      parentTask: task.parentTask,
      deletedAt: null,
    }).select('status');
    const allCompleted = siblingSubTasks.every((st) => st.status === 'Completed');
    if (allCompleted && task.assignmentMode === 'split') {
      const mainTask = await Task.findById(task.parentTask);
      if (mainTask && mainTask.status !== 'Review' && mainTask.status !== 'Cancelled') {
        mainTask.status = 'Review';
        mainTask.progress = 100;
        await mainTask.save();
        // Notify team lead and HR
        const mainUser = req.user;
        await notifyTaskAudience(mainTask, {
          title: `Task under review: ${mainTask.title}`,
          message: `All sub-tasks for ${mainTask.referenceId || mainTask.title} are completed. Task moved to Review.`,
          priority: 'Normal',
          excludeUserIds: [mainUser._id],
        });
        logAudit(req, {
          action: 'task.subtask_all_completed',
          targetType: 'Task',
          targetId: mainTask._id,
          description: `All sub-tasks completed for task ${mainTask.referenceId || mainTask.title}. Main task moved to Review.`,
        });
      }
    }
  }

  logAudit(req, {
    action: mode === 'progress' ? 'task.progress.update' : mode === 'status' ? 'task.status.update' : 'task.update',
    targetType: 'Task',
    targetId: task._id,
    description: `Updated task ${task.referenceId || task.title}${statusChanged ? ` (${previousStatus} → ${task.status})` : ''}`,
  });

  const permissions = await taskPermissions(user, task);
  res.json({
    task: serializeTask(populatedTask, user),
    activity: serializeActivity(populatedActivity),
    permissions,
  });
}

exports.update = catchAsync((req, res) => updateTaskInternal(req, res, { mode: 'generic' }));
exports.updateProgress = catchAsync(async (req, res) => {
  // Progress endpoint accepts progress + optional status update description.
  req.body = { ...(req.body || {}) };
  return updateTaskInternal(req, res, { mode: 'progress' });
});
exports.updateStatus = catchAsync((req, res) => updateTaskInternal(req, res, { mode: 'status' }));

/* POST /api/tasks/:id/assign */
exports.assign = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'tasks:assign')) {
    throw ApiError.forbidden('You do not have permission to assign tasks.');
  }
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');
  if (!(await canManageAssignments(req.user, task))) {
    throw ApiError.forbidden('You do not have permission to assign this task.');
  }
  const body = req.body || {};
  assertVersion(task, body);
  const rawAssignees = body.assignedTo !== undefined ? body.assignedTo : body.assignedEmployeeIds;
  if (rawAssignees === undefined) throw ApiError.badRequest('assignedTo is required.');
  const previousAssignees = [...(task.assignedTo || [])];
  const nextAssignees = await validateAssigneeList(req.user, rawAssignees);
  let assignedManager = task.assignedManager;
  let assignedHr = task.assignedHr;
  if (body.assignedManager !== undefined) {
    assignedManager = (await resolveEmployeeRef(req.user, body.assignedManager, 'assignedManager')) || undefined;
  }
  if (body.assignedHr !== undefined) {
    assignedHr = (await resolveEmployeeRef(req.user, body.assignedHr, 'assignedHr')) || undefined;
  }
  const previousStatus = task.status;
  const previousProgress = task.progress;
  task.assignedTo = nextAssignees;
  task.assignedManager = assignedManager;
  task.assignedHr = assignedHr;
  task.assignedBy = req.user._id;
  task.assignedByRole = req.user.role;
  task.lastActivityAt = new Date();
  const actorName = await actorNameFor(req.user);
  const added = nextAssignees.filter((id) => !previousAssignees.some((old) => String(old) === String(id)));
  const removed = previousAssignees.filter((id) => !nextAssignees.some((next) => String(next) === String(id)));

  const activity = await persistTaskWithActivity(task, {
    task: task._id,
    project: task.project || undefined,
    type: 'assigned',
    updatedBy: req.user._id,
    updatedByRole: req.user.role,
    actorName,
    previousStatus,
    newStatus: task.status,
    previousProgress,
    progress: task.progress,
    updateDescription: body.updateDescription ? String(body.updateDescription).trim().slice(0, 5000) : `Task assignments updated`,
    comments: body.comment ? String(body.comment).trim().slice(0, 5000) : undefined,
    metadata: {
      previousAssignees: previousAssignees.map(String),
      assignedTo: nextAssignees.map(String),
      added: added.map(String),
      removed: removed.map(String),
      assignedManager: idOf(assignedManager),
      assignedHr: idOf(assignedHr),
    },
  }, req);

  if (added.length) {
    await notifyTaskAudience(task, {
      title: `Task assigned: ${task.title}`,
      message: `${actorName || req.user.role} assigned ${task.referenceId || task.title} to you.`,
      priority: notificationPriority(task.priority),
      excludeUserIds: [req.user._id],
      extraEmployeeIds: added,
    });
  }
  logAudit(req, {
    action: 'task.assign',
    targetType: 'Task',
    targetId: task._id,
    description: `Updated assignments for task ${task.referenceId || task.title}`,
  });
  const populatedTask = await taskPopulate(Task.findById(task._id));
  const populatedActivity = await activityPopulate(TaskActivity.findById(activity._id));
  res.json({
    task: serializeTask(populatedTask, req.user),
    activity: serializeActivity(populatedActivity),
    permissions: await taskPermissions(req.user, task),
  });
});

/* POST /api/tasks/:id/deadline-decision */
exports.decideDeadline = catchAsync(async (req, res) => {
  req.body = {
    ...(req.body || {}),
    deadlineProposalDecision: req.body.decision || req.body.deadlineProposalDecision,
  };
  return updateTaskInternal(req, res, { mode: 'generic' });
});

/* ------------------------------ lead assign ------------------------------ */
exports.leadAssign = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'tasks:assign')) {
    throw ApiError.forbidden('You do not have permission to assign tasks.');
  }
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');

  // Check: only the team lead who created the task, HR, or Admin can proceed
  const user = req.user;
  const me = await myEmployee(user);
  const isLead = task.assignedByLead && String(task.assignedByLead) === String(user._id);
  const isHrOrAdmin = ['SUPER_ADMIN', 'ADMIN', 'HR'].includes(user.role);
  if (!isLead && !isHrOrAdmin) {
    throw ApiError.forbidden('Only the team lead who created this task, HR or Admin can assign employees.');
  }

  // Check: employees must be within the team lead's team scope
  const body = req.body || {};
  const mode = body.mode;
  if (!mode) throw ApiError.badRequest('Assignment mode is required (shared or split).');

  if (mode === 'shared') {
    const employeeIds = (body.employees || []).map(String).filter(Boolean);
    // Validate each employee is in the team lead's team
    for (const id of employeeIds) {
      if (!(await canAssignEmployee(user, id))) {
        throw ApiError.forbidden(`Employee ${id} is not within your team scope.`);
      }
    }
    // Update task with shared mode assignees
    const uniqueEmployeeIds = [...new Set(employeeIds)];
    task.assignmentMode = 'shared';
    task.assignedTo = uniqueEmployeeIds.map(String);
    // Initialize assignees with per-employee progress tracking
    const existingAssigneeIds = new Set((task.assignees || []).map((a) => String(a.employee)));
    for (const id of uniqueEmployeeIds) {
      if (!existingAssigneeIds.has(id)) {
        task.assignees.push({
          employee: id,
          status: 'To Do',
          progress: 0,
          updatedAt: new Date(),
        });
      }
    }
    // Remove assignees that are no longer in the list
    task.assignees = task.assignees.filter((a) => uniqueEmployeeIds.includes(String(a.employee)));
    // Set status based on mode - shared tasks start as In Progress when employees are assigned
    if (task.status === 'Awaiting Team Lead') {
      task.status = 'In Progress';
    }
  } else if (mode === 'split') {
    const items = body.items || [];
    if (!Array.isArray(items) || items.length === 0) {
      throw ApiError.badRequest('At least one employee item is required for split mode.');
    }
    // Create sub-tasks for split mode
    const subTasks = [];
    for (const item of items) {
      // Validate employee is in team lead's team
      if (!(await canAssignEmployee(user, String(item.employee)))) {
        throw ApiError.forbidden(`Employee ${item.employee} is not within your team scope.`);
      }

      const subTask = new Task({
        title: item.title || task.title,
        description: item.description || task.description,
        project: task.project,
        category: task.category,
        taskType: 'assigned',
        createdBy: user._id,
        creatorRole: user.role,
        creatorEmployee: me ? me._id : undefined,
        assignedTo: [String(item.employee)],
        assignedManager: task.assignedManager,
        assignedHr: task.assignedHr,
        assignedBy: user._id,
        assignedByRole: user.role,
        parentTask: task._id,
        assignmentMode: 'split',
        teamLead: task.teamLead,
        assignedByLead: user._id,
        leadAssignedAt: new Date(),
        priority: item.priority || task.priority,
        status: 'To Do',
        startDate: item.startDate || task.startDate,
        dueDate: item.dueDate || task.dueDate,
        progress: 0,
        estimatedHours: item.estimatedHours,
        actualHours: 0,
        tags: item.tags || task.tags,
        recruitment: task.recruitment,
        recruitmentCandidate: task.recruitmentCandidate,
      });
      await subTask.save();
      subTasks.push(subTask);
    }
    // Mark main task as split mode and clear assignedTo
    task.assignmentMode = 'split';
    task.assignedTo = [];
    // Clear assignees since split mode uses sub-tasks
    task.assignees = [];
    // Update task last activity
    task.lastActivityAt = new Date();
  } else {
    throw ApiError.badRequest('Invalid assignment mode. Must be "shared" or "split".');
  }

  await task.save();

  // Persist activity
  const actorName = await actorNameFor(user);
  let activityType = 'assigned';
  let activityDescription = '';
  if (mode === 'shared') {
    activityDescription = `Task assigned to ${employeeIds.length} employee(s) in shared mode.`;
  } else if (mode === 'split') {
    activityDescription = `${subTasks.length} sub-task(s) created in split mode.`;
    activityType = 'split_created';
  }

  const activity = await TaskActivity.create({
    task: task._id,
    project: task.project || undefined,
    type: activityType,
    updatedBy: user._id,
    updatedByRole: user.role,
    actorName,
    previousStatus: null,
    newStatus: task.status,
    previousProgress: 0,
    progress: task.progress,
    updateDescription: activityDescription,
  });

  // Notify assigned employees
  await notifyTaskAudience(task, {
    title: `Task assigned: ${task.title}`,
    message: `${actorName || user.role} assigned ${task.referenceId || task.title} to you.`,
    priority: notificationPriority(task.priority),
    excludeUserIds: [user._id],
    extraEmployeeIds: mode === 'shared' ? task.assignedTo || [] : subTasks.slice(0, 3).map((st) => st.assignedTo[0]),
  });

  logAudit(req, {
    action: mode === 'shared' ? 'task.lead_assign_shared' : 'task.lead_assign_split',
    targetType: 'Task',
    targetId: task._id,
    description: `Lead assigned employees to task ${task.referenceId || task.title} in ${mode} mode`,
  });

  const populated = await taskPopulate(Task.findById(task._id));
  const permissions = await taskPermissions(user, task);
  res.json({ task: serializeTask(populated, user), activity: serializeActivity(activity), permissions });
});

/* ------------------------------ update assignees ------------------------------ */
exports.updateAssignees = catchAsync(async (req, res) => {
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');

  const user = req.user;
  // Only team lead, HR, or Admin can update assignees
  const isLead = task.assignedByLead && String(task.assignedByLead) === String(user._id);
  const isHrOrAdmin = ['SUPER_ADMIN', 'ADMIN', 'HR'].includes(user.role);
  if (!isLead && !isHrOrAdmin) {
    throw ApiError.forbidden('Only the team lead, HR or Admin can update task assignees.');
  }

  // Cannot modify completed tasks
  if (task.status === 'Completed' || task.status === 'Cancelled') {
    throw ApiError.badRequest('Cannot update assignees on a Completed or Cancelled task.');
  }

  const body = req.body || {};
  const action = body.action; // 'add' or 'remove'
  const employeeIds = body.employeeIds || [];

  if (action === 'add') {
    // Validate employees are within team scope
    for (const id of employeeIds) {
      if (!(await canAssignEmployee(user, id))) {
        throw ApiError.forbidden(`Employee ${id} is not within your team scope.`);
      }
    }
    const uniqueIds = [...new Set([...(task.assignedTo || []), ...employeeIds].map(String))];
    task.assignedTo = uniqueIds;

    // Update assignees array for shared mode progress tracking
    if (task.assignmentMode === 'shared') {
      const existingEmployeeIds = new Set((task.assignees || []).map((a) => String(a.employee)));
      for (const id of uniqueIds) {
        if (!existingEmployeeIds.has(id)) {
          task.assignees.push({
            employee: id,
            status: task.status || 'To Do',
            progress: 0,
            updatedAt: new Date(),
          });
        }
      }
      // Remove assignees not in the new list
      task.assignees = task.assignees.filter((a) => uniqueIds.includes(String(a.employee)));
    }
  } else if (action === 'remove') {
    const removeIds = employeeIds.map(String);
    task.assignedTo = (task.assignedTo || []).filter((id) => !removeIds.includes(String(id)));

    // Update assignees array - remove removed employees
    if (task.assignmentMode === 'shared') {
      task.assignees = (task.assignees || []).filter((a) => !removeIds.includes(String(a.employee)));
    }
  } else {
    throw ApiError.badRequest('Invalid action. Must be "add" or "remove".');
  }

  await task.save();

  // Persist activity
  const actorName = await actorNameFor(user);
  const activity = await TaskActivity.create({
    task: task._id,
    project: task.project || undefined,
    type: 'assigned',
    updatedBy: user._id,
    updatedByRole: user.role,
    actorName,
    previousStatus: task.status,
    newStatus: task.status,
    previousProgress: task.progress,
    progress: task.progress,
    updateDescription: `Assignees ${action}ed: ${employeeIds.length} employee(s)`,
  });

  // Notify affected employees
  const affectedIds = mode === 'shared' ? task.assignedTo || [] : [];
  await notifyTaskAudience(task, {
    title: `Task assignments updated: ${task.title}`,
    message: `${actorName || user.role} updated assignments for ${task.referenceId || task.title}.`,
    priority: notificationPriority(task.priority),
    excludeUserIds: [user._id],
    extraEmployeeIds: affectedIds,
  });

  logAudit(req, {
    action: 'task.assignees_update',
    targetType: 'Task',
    targetId: task._id,
    description: `Updated assignees for task ${task.referenceId || task.title}`,
  });

  const populated = await taskPopulate(Task.findById(task._id));
  const permissions = await taskPermissions(user, task);
  res.json({ task: serializeTask(populated, user), activity: serializeActivity(activity), permissions });
});

/* ---------------------------- lead tasks ---------------------------- */
exports.leadTasks = catchAsync(async (req, res) => {
  const user = req.user;
  const me = await myEmployee(user);
  const reach = await teamEmployeeIds(user);

  // Build filter for tasks the team lead can see/manage
  const filter = { deletedAt: null };

  // Tasks created by this user (my tasks view)
  if (me) {
    filter.$or = filter.$or || [];
    filter.$or.push({ createdBy: user._id });
  }

  // Tasks where this user is the assigned team lead
  if (taskSchema.path('teamLead')) {
    filter.teamLead = me ? me._id : null;
  }

  // Tasks where this user is the assignedByLead (lead-assigned tasks)
  filter.assignedByLead = user._id;

  // For managers, also include their team's tasks
  if (user.role === 'MANAGER' && reach && reach.length) {
    filter.$or = filter.$or || [];
    filter.$or.push({ assignedManager: { $in: reach } });
    filter.$or.push({ assignedTo: { $in: reach } });
  }

  const tasks = await Task.find(filter)
    .populate('project', 'projectId name')
    .populate('teamLead', 'employeeId fullName')
    .sort({ createdAt: -1 });
  res.json({ tasks });
});

/* ------------------------------ comments -------------------------------- */

exports.addComment = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to comment on tasks.');
  }
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');
  if (!(await canWorkOnTask(req.user, task))) {
    throw ApiError.forbidden('You do not have access to comment on this task.');
  }
  const body = req.body || {};
  const text = typeof body.comment === 'string' ? body.comment.trim() : '';
  if (!text) throw ApiError.badRequest('Comment text is required.');
  if (text.length > 5000) throw ApiError.badRequest('Comment must be 5000 characters or fewer.');

  let attachedDocuments = [];
  if (body.documentIds !== undefined || body.attachedDocuments !== undefined) {
    const raw = body.documentIds !== undefined ? body.documentIds : body.attachedDocuments;
    if (!Array.isArray(raw)) throw ApiError.badRequest('documentIds must be an array of document ids.');
    const ids = [...new Set(raw.filter(Boolean).map(String))];
    for (const id of ids) {
      if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid attached document id.');
    }
    if (ids.length) {
      const docs = await Document.find({
        _id: { $in: ids },
        task: task._id,
        uploadStatus: { $ne: 'deleted' },
      }).select('_id');
      if (docs.length !== ids.length) throw ApiError.badRequest('One or more documents do not belong to this task.');
      attachedDocuments = ids;
    }
  }

  const actorName = await actorNameFor(req.user);
  const comment = await TaskComment.create({
    task: task._id,
    author: req.user._id,
    authorRole: req.user.role,
    authorName: actorName,
    comment: text,
    attachedDocuments,
  });

  let activity;
  try {
    activity = await TaskActivity.create({
      task: task._id,
      project: task.project || undefined,
      type: 'comment_added',
      updatedBy: req.user._id,
      updatedByRole: req.user.role,
      actorName,
      previousStatus: task.status,
      newStatus: task.status,
      previousProgress: task.progress,
      progress: task.progress,
      updateDescription: body.updateDescription ? String(body.updateDescription).trim().slice(0, 5000) : 'Comment added',
      comments: text,
      commentId: comment._id,
      attachedDocuments,
      metadata: { commentId: String(comment._id) },
    });
  } catch (err) {
    await TaskComment.deleteOne({ _id: comment._id }).catch(() => {});
    throw err;
  }
  await Task.updateOne({ _id: task._id }, { $set: { lastActivityAt: new Date() } });

  await notifyTaskAudience(task, {
    title: `New comment on ${task.title}`,
    message: `${actorName || req.user.role} commented on ${task.referenceId || task.title}: ${text.slice(0, 140)}`,
    priority: notificationPriority(task.priority),
    excludeUserIds: [req.user._id],
  });

  logAudit(req, {
    action: 'task.comment.add',
    targetType: 'Task',
    targetId: task._id,
    description: `Added comment to task ${task.referenceId || task.title}`,
  });

  const populatedComment = await commentPopulate(TaskComment.findById(comment._id));
  const populatedActivity = await activityPopulate(TaskActivity.findById(activity._id));
  res.status(201).json({
    comment: serializeComment(populatedComment),
    activity: serializeActivity(populatedActivity),
  });
});

exports.listComments = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['tasks:read', 'tasks:read_own', 'tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to view task comments.');
  }
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');
  if (!(await canViewTask(req.user, task))) {
    throw ApiError.forbidden('You do not have access to this task.');
  }
  const comments = await commentPopulate(TaskComment.find({ task: task._id }).sort({ createdAt: 1, _id: 1 }));
  res.json({ count: comments.length, comments: comments.map(serializeComment) });
});

exports.listActivity = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['tasks:read', 'tasks:read_own', 'tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to view task history.');
  }
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');
  if (!(await canViewTask(req.user, task))) {
    throw ApiError.forbidden('You do not have access to this task.');
  }
  const query = TaskActivity.find({ task: task._id }).sort({ createdAt: 1, _id: 1 });
  if (req.query.limit) {
    const lim = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 200));
    query.limit(lim);
  }
  const activities = await activityPopulate(query);
  const out = activities.map(serializeActivity);
  res.json({ count: out.length, activities: out, activity: out, updates: out });
});

/* --------------------------- task documents --------------------------- */

function canDeleteSerializedContextDoc(user, doc) {
  if (SEES_ALL.includes(user.role)) return true;
  if (user.role === 'HR' && userHasPermission(user, 'documents:delete')) return true;
  if (user.role === 'MANAGER' && userHasPermission(user, 'tasks:write')) return true;
  const uploader = doc.uploadedBy;
  const uploaderId = uploader && typeof uploader === 'object' ? uploader.id || uploader._id : uploader;
  return Boolean(uploaderId) && String(uploaderId) === String(user._id);
}

async function loadTaskDocForStream(req) {
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');
  if (!(await canViewTask(req.user, task))) {
    throw ApiError.forbidden('You do not have access to this task.');
  }
  const documentId = req.params.documentId;
  if (!mongoose.isValidObjectId(String(documentId))) {
    throw ApiError.notFound('Task document not found.');
  }
  const doc = await Document.findOne({
    _id: documentId,
    task: task._id,
    scope: { $in: ['task', 'recruitment'] },
    uploadStatus: { $ne: 'deleted' },
  });
  if (!doc) throw ApiError.notFound('Task document not found.');
  if (!(await canAccessContextualDocument(req.user, doc))) {
    throw ApiError.forbidden('You do not have access to this document.');
  }
  return { task, doc };
}

exports.listDocuments = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['tasks:read', 'tasks:read_own', 'tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to view task documents.');
  }
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');
  if (!(await canViewTask(req.user, task))) {
    throw ApiError.forbidden('You do not have access to this task.');
  }
  const documents = await listTaskDocuments(task, req.user);
  for (const doc of documents) {
    doc.canDelete = canDeleteSerializedContextDoc(req.user, doc);
  }
  const defaultCategory = normalizeCategoryForContext('task', undefined, task);
  const canUpload = await canUploadTaskDocument(req.user, task, defaultCategory);
  res.json({ count: documents.length, documents, canUpload });
});

exports.uploadDocument = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['tasks:read', 'tasks:read_own', 'tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to upload task documents.');
  }
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');
  if (!(await canViewTask(req.user, task))) {
    throw ApiError.forbidden('You do not have access to this task.');
  }
  const requestedCategory = req.body && req.body.category;
  const normalized = normalizeCategoryForContext('task', requestedCategory, task);
  if (!(await canUploadTaskDocument(req.user, task, normalized))) {
    throw ApiError.forbidden('You do not have permission to upload this type of task document.');
  }
  const recruitmentCategory = normalized === 'Candidate Document' || normalized === 'Recruitment Document';
  const scope = recruitmentCategory ? 'recruitment' : 'task';
  const candidateId = (req.body && req.body.recruitmentCandidateId) ||
    (task.recruitmentCandidate && task.recruitmentCandidate.candidateId) || undefined;
  const candidateName = (req.body && req.body.recruitmentCandidateName) ||
    (task.recruitmentCandidate && task.recruitmentCandidate.name) || undefined;
  const doc = await uploadScopedDocument(req, {
    scope,
    task,
    recruitment: task.recruitment || undefined,
    recruitmentCandidateId: candidateId,
    recruitmentCandidateName: candidateName,
    ownerContextId: task._id,
    category: normalized,
    defaultTitle: `${task.referenceId || task.title} document`,
  });

  const actorName = await actorNameFor(req.user);
  try {
    const activity = await TaskActivity.create({
      task: task._id,
      project: task.project || undefined,
      type: 'document_added',
      updatedBy: req.user._id,
      updatedByRole: req.user.role,
      actorName,
      previousStatus: task.status,
      newStatus: task.status,
      previousProgress: task.progress,
      progress: task.progress,
      updateDescription: `Uploaded document "${doc.title}"`,
      comments: req.body && req.body.comment ? String(req.body.comment).trim().slice(0, 5000) : undefined,
      attachedDocuments: [doc._id],
      metadata: { documentId: String(doc._id), category: doc.category, originalName: doc.originalName },
    });
    await Document.updateOne({ _id: doc._id }, { $set: { taskUpdate: activity._id } });
    await Task.updateOne({ _id: task._id }, { $set: { lastActivityAt: new Date() } });
  } catch (err) {
    console.error(JSON.stringify({
      level: 'error',
      event: 'task.document.activity_failed',
      taskId: String(task._id),
      documentId: String(doc._id),
      message: err.message,
    }));
  }

  const populated = await populateForClient(Document.findById(doc._id));
  const serialized = serializeDocument(populated);
  serialized.canDelete = true;
  res.status(201).json({ document: serialized });
});

exports.getDocument = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['tasks:read', 'tasks:read_own', 'tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to view task documents.');
  }
  const { doc } = await loadTaskDocForStream(req);
  const populated = await populateForClient(Document.findById(doc._id));
  const serialized = serializeDocument(populated);
  serialized.canDelete = canDeleteSerializedContextDoc(req.user, serialized);
  res.json({ document: serialized });
});

exports.deleteDocument = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['tasks:read', 'tasks:read_own', 'tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to delete task documents.');
  }
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');
  if (!(await canViewTask(req.user, task))) {
    throw ApiError.forbidden('You do not have access to this task.');
  }
  if (!mongoose.isValidObjectId(String(req.params.documentId))) {
    throw ApiError.notFound('Task document not found.');
  }
  const doc = await Document.findOne({
    _id: req.params.documentId,
    task: task._id,
    scope: { $in: ['task', 'recruitment'] },
    uploadStatus: { $ne: 'deleted' },
  });
  if (!doc) throw ApiError.notFound('Task document not found.');
  if (!(await canDeleteContextualDocument(req.user, doc))) {
    throw ApiError.forbidden('You do not have permission to delete this document.');
  }
  const storageAction = await archiveScopedDocument(req, doc);
  const actorName = await actorNameFor(req.user);
  try {
    await TaskActivity.create({
      task: task._id,
      project: task.project || undefined,
      type: 'document_removed',
      updatedBy: req.user._id,
      updatedByRole: req.user.role,
      actorName,
      previousStatus: task.status,
      newStatus: task.status,
      previousProgress: task.progress,
      progress: task.progress,
      updateDescription: `Removed document "${doc.title}"`,
      attachedDocuments: [doc._id],
      metadata: { documentId: String(doc._id), category: doc.category, originalName: doc.originalName, storageAction },
    });
    await Task.updateOne({ _id: task._id }, { $set: { lastActivityAt: new Date() } });
  } catch (err) {
    console.error(JSON.stringify({
      level: 'error',
      event: 'task.document.activity_failed',
      taskId: String(task._id),
      documentId: String(doc._id),
      message: err.message,
    }));
  }
  res.json({ ok: true, archived: true, storageAction });
});

exports.downloadDocument = catchAsync(async (req, res, next) => {
  const { doc } = await loadTaskDocForStream(req);
  req.params.id = String(doc._id);
  return docCtrl.download(req, res, next);
});

exports.viewDocument = catchAsync(async (req, res, next) => {
  const { doc } = await loadTaskDocForStream(req);
  req.params.id = String(doc._id);
  const provider = doc.storageProvider || 'cloudflare-r2';
  if (provider !== 'cloudflare-r2') {
    // Stream inline for local/Drive providers instead of relying on the
    // generic document controller's redirect path.
    return docCtrl.download(req, res, next);
  }
  return docCtrl.view(req, res, next);
});

/* ------------------------------ delete task ------------------------------ */

exports.remove = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['tasks:write', 'tasks:write_own', 'tasks:delete'])) {
    throw ApiError.forbidden('You do not have permission to delete tasks.');
  }
  const task = await findTask(req.params.id);
  if (!task) throw ApiError.notFound('Task not found.');
  if (!(await canDeleteTask(req.user, task))) {
    throw ApiError.forbidden('You do not have permission to delete this task.');
  }
  const body = req.body || {};
  assertVersion(task, body);
  const actorName = await actorNameFor(req.user);
  const activityPayload = {
    task: task._id,
    project: task.project || undefined,
    type: 'deleted',
    updatedBy: req.user._id,
    updatedByRole: req.user.role,
    actorName,
    previousStatus: task.status,
    newStatus: task.status,
    previousProgress: task.progress,
    progress: task.progress,
    updateDescription: 'Task deleted',
    comments: body.reason ? String(body.reason).trim().slice(0, 5000) : undefined,
    metadata: { reason: body.reason ? String(body.reason).trim().slice(0, 1000) : undefined },
  };
  task.deletedAt = new Date();
  task.deletedBy = req.user._id;
  task.lastActivityAt = new Date();
  const activity = await persistTaskWithActivity(task, activityPayload, req);
  logAudit(req, {
    action: 'task.delete',
    targetType: 'Task',
    targetId: task._id,
    description: `Deleted task ${task.referenceId || task.title}`,
  });
  const populatedActivity = await activityPopulate(TaskActivity.findById(activity._id));
  res.json({
    ok: true,
    deleted: true,
    id: String(task._id),
    referenceId: task.referenceId,
    activity: serializeActivity(populatedActivity),
  });
});

/* -------------------------------- options -------------------------------- */

exports.options = catchAsync(async (req, res) => {
  const user = req.user;
  if (!userHasAnyPermission(user, ['tasks:read', 'tasks:read_own', 'tasks:write', 'tasks:write_own'])) {
    throw ApiError.forbidden('You do not have permission to access task options.');
  }
  const privileged = ['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER'].includes(user.role);
  const me = await myEmployee(user);

  const rawProjects = await Project.find({ deletedAt: null })
    .sort({ createdAt: -1 })
    .limit(500)
    .select('projectId name description status priority manager members createdBy startDate endDate progress')
    .populate('manager', 'employeeId fullName')
    .populate('members', 'employeeId fullName');
  const projects = [];
  for (const p of rawProjects) {
    if (await canViewProject(user, p)) projects.push(p);
  }

  let employeeQuery;
  if (SEES_ALL.includes(user.role)) {
    employeeQuery = Employee.find({});
  } else {
    const reach = await teamEmployeeIds(user);
    const ids = new Set(reach.map(String));
    if (me) ids.add(String(me._id));
    employeeQuery = Employee.find({ _id: { $in: [...ids] } });
  }
  const employees = await employeeQuery
    .select('employeeId fullName email designation department manager assignedHrId user')
    .sort({ fullName: 1 })
    .limit(1000);

  let recruitmentJobs = [];
  const canViewRecruitment = await canViewRecruitmentTasks(user);
  if (canViewRecruitment) {
    const jobs = await Hiring.find({})
      .sort({ createdAt: -1 })
      .limit(200)
      .select('jobId title department status candidates');
    recruitmentJobs = jobs.map((job) => ({
      id: String(job._id),
      jobId: job.jobId,
      title: job.title,
      department: job.department,
      status: job.status,
      candidates: (job.candidates || []).map((c) => ({
        id: String(c._id),
        candidateId: String(c._id),
        name: c.name,
        email: c.email,
        stage: c.stage,
      })),
    }));
  }

  res.json({
    statuses: STATUSES,
    priorities: PRIORITIES,
    categories: CATEGORIES,
    recruitmentCategories: RECRUITMENT_CATEGORIES,
    taskTypes: ['self_declared', 'assigned'],
    projects,
    employees,
    recruitmentJobs,
    me,
    capabilities: {
      canCreateAssigned: privileged && userHasPermission(user, 'tasks:write'),
      canCreateSelf: userHasPermission(user, 'tasks:write_own') || (privileged && userHasPermission(user, 'tasks:write')),
      canAssign: userHasPermission(user, 'tasks:assign'),
      canViewRecruitment,
      canViewReports: userHasPermission(user, 'tasks:report'),
      canManageAll: SEES_ALL.includes(user.role),
    },
  });
});

/* -------------------------------- reports -------------------------------- */

function assertReportAccess(user) {
  if (!userHasPermission(user, 'tasks:report')) {
    throw ApiError.forbidden('You do not have permission to view task reports.');
  }
}

function emptyStatusCounts() {
  return Object.fromEntries(STATUSES.map((s) => [s, 0]));
}

function emptyPriorityCounts() {
  return Object.fromEntries(PRIORITIES.map((p) => [p, 0]));
}

exports.reportSummary = catchAsync(async (req, res) => {
  assertReportAccess(req.user);
  const base = await buildTaskFilter(req.user, req.query, 'all');
  const [total, pending, overdue, completed, cancelled, dueSoon, statusAgg, priorityAgg, categoryAgg, averages] =
    await Promise.all([
      Task.countDocuments(base),
      Task.countDocuments({ $and: [base, pendingClause()] }),
      Task.countDocuments({ $and: [base, overdueClause()] }),
      Task.countDocuments({ $and: [base, { status: 'Completed' }] }),
      Task.countDocuments({ $and: [base, { status: 'Cancelled' }] }),
      Task.countDocuments({
        $and: [
          base,
          {
            status: { $nin: ['Completed', 'Cancelled'] },
            dueDate: { $gte: startOfToday(), $lte: new Date(startOfToday().getTime() + 7 * 24 * 60 * 60 * 1000) },
          },
        ],
      }),
      Task.aggregate([
        { $match: base },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: base },
        { $group: { _id: '$priority', count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: base },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Task.aggregate([
        { $match: base },
        {
          $group: {
            _id: null,
            avgProgress: { $avg: '$progress' },
            totalEstimatedHours: { $sum: { $ifNull: ['$estimatedHours', 0] } },
            totalActualHours: { $sum: { $ifNull: ['$actualHours', 0] } },
          },
        },
      ]),
    ]);

  const byStatus = emptyStatusCounts();
  for (const row of statusAgg) {
    if (row._id && Object.prototype.hasOwnProperty.call(byStatus, row._id)) byStatus[row._id] = row.count;
  }
  const byPriority = emptyPriorityCounts();
  for (const row of priorityAgg) {
    if (row._id && Object.prototype.hasOwnProperty.call(byPriority, row._id)) byPriority[row._id] = row.count;
  }
  const avg = averages[0] || { avgProgress: 0, totalEstimatedHours: 0, totalActualHours: 0 };
  const summary = {
    total,
    pending,
    overdue,
    completed,
    cancelled,
    dueSoon,
    avgProgress: Math.round((avg.avgProgress || 0) * 10) / 10,
    totalEstimatedHours: avg.totalEstimatedHours || 0,
    totalActualHours: avg.totalActualHours || 0,
    byStatus,
    byPriority,
    byCategory: categoryAgg.map((row) => ({ category: row._id || 'General', count: row.count })),
  };
  res.json({ summary, ...summary, generatedAt: new Date().toISOString() });
});

exports.reportProjects = catchAsync(async (req, res) => {
  assertReportAccess(req.user);
  const base = await buildTaskFilter(req.user, req.query, 'all');
  const today = startOfToday();
  const rows = await Task.aggregate([
    { $match: base },
    {
      $group: {
        _id: '$project',
        total: { $sum: 1 },
        completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
        cancelled: { $sum: { $cond: [{ $eq: ['$status', 'Cancelled'] }, 1, 0] } },
        pending: {
          $sum: {
            $cond: [
              { $and: [{ $ne: ['$status', 'Completed'] }, { $ne: ['$status', 'Cancelled'] }] },
              1,
              0,
            ],
          },
        },
        overdue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$status', 'Completed'] },
                  { $ne: ['$status', 'Cancelled'] },
                  { $ne: ['$dueDate', null] },
                  { $lt: ['$dueDate', today] },
                ],
              },
              1,
              0,
            ],
          },
        },
        avgProgress: { $avg: '$progress' },
        assignedCount: { $sum: { $size: { $ifNull: ['$assignedTo', []] } } },
      },
    },
    {
      $lookup: {
        from: 'projects',
        localField: '_id',
        foreignField: '_id',
        as: 'projectDoc',
      },
    },
    { $unwind: { path: '$projectDoc', preserveNullAndEmptyArrays: true } },
    { $sort: { total: -1, _id: 1 } },
  ]);
  const projects = rows.map((row) => ({
    projectId: row._id ? String(row._id) : null,
    projectCode: row.projectDoc ? row.projectDoc.projectId : null,
    name: row.projectDoc ? row.projectDoc.name : 'Unassigned / No Project',
    projectStatus: row.projectDoc ? row.projectDoc.status : null,
    total: row.total,
    pending: row.pending,
    completed: row.completed,
    cancelled: row.cancelled,
    overdue: row.overdue,
    avgProgress: Math.round((row.avgProgress || 0) * 10) / 10,
    assignedCount: row.assignedCount,
  }));
  res.json({ count: projects.length, totalProjects: projects.length, projects });
});

exports.reportEmployees = catchAsync(async (req, res) => {
  assertReportAccess(req.user);
  const base = await buildTaskFilter(req.user, req.query, 'all');
  const today = startOfToday();
  const rows = await Task.aggregate([
    { $match: base },
    { $unwind: { path: '$assignedTo', preserveNullAndEmptyArrays: false } },
    {
      $group: {
        _id: '$assignedTo',
        total: { $sum: 1 },
        completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
        cancelled: { $sum: { $cond: [{ $eq: ['$status', 'Cancelled'] }, 1, 0] } },
        pending: {
          $sum: {
            $cond: [
              { $and: [{ $ne: ['$status', 'Completed'] }, { $ne: ['$status', 'Cancelled'] }] },
              1,
              0,
            ],
          },
        },
        overdue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$status', 'Completed'] },
                  { $ne: ['$status', 'Cancelled'] },
                  { $ne: ['$dueDate', null] },
                  { $lt: ['$dueDate', today] },
                ],
              },
              1,
              0,
            ],
          },
        },
        avgProgress: { $avg: '$progress' },
      },
    },
    {
      $lookup: {
        from: 'employees',
        localField: '_id',
        foreignField: '_id',
        as: 'employeeDoc',
      },
    },
    { $unwind: { path: '$employeeDoc', preserveNullAndEmptyArrays: true } },
    { $sort: { total: -1, _id: 1 } },
    { $limit: 500 },
  ]);
  const employees = rows.map((row) => ({
    employeeId: row._id ? String(row._id) : null,
    employeeCode: row.employeeDoc ? row.employeeDoc.employeeId : null,
    name: row.employeeDoc ? row.employeeDoc.fullName : 'Unknown employee',
    email: row.employeeDoc ? row.employeeDoc.email : null,
    department: row.employeeDoc ? row.employeeDoc.department : null,
    designation: row.employeeDoc ? row.employeeDoc.designation : null,
    total: row.total,
    pending: row.pending,
    completed: row.completed,
    cancelled: row.cancelled,
    overdue: row.overdue,
    avgProgress: Math.round((row.avgProgress || 0) * 10) / 10,
  }));
  res.json({ count: employees.length, totalEmployees: employees.length, employees });
});

async function reportTaskList(req, res, view) {
  assertReportAccess(req.user);
  const filter = await buildTaskFilter(req.user, req.query, view);
  const { page, limit, skip } = parsePagination(req.query);
  const sort = parseSort(req.query);
  const [total, tasks] = await Promise.all([
    Task.countDocuments(filter),
    taskPopulate(Task.find(filter).sort(sort).skip(skip).limit(limit)),
  ]);
  const now = Date.now();
  const out = tasks.map((task) => {
    const item = serializeTask(task, req.user);
    if (item.dueDate && !item.isCompleted && item.status !== 'Cancelled') {
      item.daysOverdue = Math.max(0, Math.floor((now - new Date(item.dueDate).getTime()) / (24 * 60 * 60 * 1000)));
    } else {
      item.daysOverdue = 0;
    }
    return item;
  });
  res.json({
    count: out.length,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    limit,
    tasks: out,
  });
}

exports.reportOverdue = catchAsync((req, res) => reportTaskList(req, res, 'overdue'));
exports.reportPending = catchAsync((req, res) => reportTaskList(req, res, 'pending'));
