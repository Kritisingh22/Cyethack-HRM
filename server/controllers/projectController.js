/* Projects API — project delivery management with role-scoped access.
 *
 * Visibility:
 *   - Admin / Super Admin : all projects
 *   - HR / Manager        : projects they created or whose manager/members are
 *                           within their live team scope
 *   - Employee            : projects where they are manager or a member
 *
 * Mutations require projects:write + object-level manage access. Project
 * documents reuse the contextual Document pipeline and the configured storage
 * provider (local / Google Drive / Cloudflare R2).
 */
'use strict';

const mongoose = require('mongoose');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Employee = require('../models/Employee');
const Document = require('../models/Document');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { logAudit } = require('../utils/audit');
const { teamEmployeeIds, SEES_ALL } = require('../utils/teamScope');
const { userHasPermission, userHasAnyPermission } = require('../utils/permissions');
const {
  myEmployee,
  canViewProject,
  canManageProject,
  canAssignEmployee,
  canDeleteContextualDocument,
} = require('../utils/taskAccess');
const {
  uploadScopedDocument,
  listProjectDocuments,
  archiveScopedDocument,
  populateForClient,
  serializeDocument,
} = require('../services/scopedDocuments');
const docCtrl = require('./documentController');

const PRIORITIES = Project.PROJECT_PRIORITIES;
const STATUSES = Project.PROJECT_STATUSES;
const CATEGORIES = Project.PROJECT_CATEGORIES;

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 50));
  return { page, limit, skip: (page - 1) * limit };
}

async function findProject(id) {
  if (/^[0-9a-fA-F]{24}$/.test(String(id))) return Project.findOne({ _id: id, deletedAt: null });
  return Project.findOne({ projectId: id, deletedAt: null });
}

function serializeProject(project, stats) {
  const obj = project.toJSON ? project.toJSON() : { ...project };
  obj.version = project.__v != null ? project.__v : obj.__v;
  if (stats) obj.taskStats = stats;
  return obj;
}

async function projectScopeQuery(user) {
  if (!user) return { _id: null };
  if (SEES_ALL.includes(user.role)) return {};
  if (user.role === 'EMPLOYEE') {
    const me = await myEmployee(user);
    if (!me) return { _id: null };
    return { $or: [{ manager: me._id }, { members: me._id }, { createdBy: user._id }] };
  }
  const reach = await teamEmployeeIds(user);
  const or = [{ createdBy: user._id }];
  if (reach.length) {
    or.push({ manager: { $in: reach } }, { members: { $in: reach } });
  }
  return { $or: or };
}

async function taskStatsFor(projectIds) {
  if (!projectIds.length) return new Map();
  const now = new Date();
  const tasks = await Task.find({ project: { $in: projectIds }, deletedAt: null })
    .select('project status dueDate progress')
    .lean();
  const map = new Map();
  for (const id of projectIds) {
    map.set(String(id), { total: 0, completed: 0, inProgress: 0, pending: 0, overdue: 0 });
  }
  for (const t of tasks) {
    const key = String(t.project);
    const bucket = map.get(key);
    if (!bucket) continue;
    bucket.total += 1;
    const terminal = t.status === 'Completed' || t.status === 'Cancelled';
    if (t.status === 'Completed') bucket.completed += 1;
    else if (['In Progress', 'Review'].includes(t.status)) bucket.inProgress += 1;
    else if (!terminal) bucket.pending += 1;
    if (!terminal && t.dueDate && new Date(t.dueDate).getTime() < now.getTime()) bucket.overdue += 1;
  }
  return map;
}

function validateEnum(value, allowed, field) {
  if (value !== undefined && !allowed.includes(value)) {
    throw ApiError.badRequest(`Invalid ${field}. Allowed values: ${allowed.join(', ')}.`);
  }
}

async function validatePeople(user, input, { existing } = {}) {
  const out = {};
  const me = await myEmployee(user);
  const actorRole = user.role;

  if (input.manager !== undefined) {
    if (input.manager === null || input.manager === '') {
      if (actorRole === 'MANAGER') throw ApiError.badRequest('A manager-owned project must have a project manager.');
      out.manager = null;
    } else {
      const managerId = String(input.manager);
      if (!mongoose.isValidObjectId(managerId)) throw ApiError.badRequest('Invalid project manager id.');
      const exists = await Employee.findById(managerId).select('_id employeeId');
      if (!exists) throw ApiError.badRequest('Project manager employee not found.');
      if (actorRole === 'MANAGER' && (!me || managerId !== String(me._id))) {
        throw ApiError.forbidden('Managers can only assign themselves as project manager.');
      }
      if (!(await canAssignEmployee(user, managerId))) {
        throw ApiError.forbidden('You can only assign a project manager within your authorized team scope.');
      }
      out.manager = exists._id;
    }
  } else if (!existing) {
    if (actorRole === 'MANAGER') {
      if (!me) throw ApiError.badRequest('No employee record is linked to your account.');
      out.manager = me._id;
    } else if (actorRole === 'HR' && me) {
      out.manager = me._id;
    }
  }

  if (input.members !== undefined) {
    if (!Array.isArray(input.members)) throw ApiError.badRequest('members must be an array of employee ids.');
    const unique = [...new Set(input.members.filter(Boolean).map(String))];
    for (const id of unique) {
      if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid project member id.');
    }
    const employees = await Employee.find({ _id: { $in: unique } }).select('_id');
    if (employees.length !== unique.length) throw ApiError.badRequest('One or more project members do not exist.');
    for (const id of unique) {
      if (!(await canAssignEmployee(user, id))) {
        throw ApiError.forbidden('You can only add project members within your authorized team scope.');
      }
    }
    out.members = unique;
  } else if (!existing) {
    out.members = me ? [me._id] : [];
  }

  return out;
}

function pickProjectFields(body) {
  const allowed = [
    'projectId', 'name', 'description', 'client', 'department', 'category', 'priority',
    'status', 'manager', 'members', 'startDate', 'endDate', 'progress', 'tags', 'tasks',
  ];
  const out = {};
  for (const key of allowed) {
    if (body[key] !== undefined) out[key] = body[key];
  }
  if (out.tags !== undefined) {
    if (!Array.isArray(out.tags)) throw ApiError.badRequest('tags must be an array of strings.');
    out.tags = out.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 20);
  }
  if (out.progress !== undefined && (typeof out.progress !== 'number' || out.progress < 0 || out.progress > 100)) {
    throw ApiError.badRequest('progress must be a number between 0 and 100.');
  }
  return out;
}

function handleProjectWriteError(err) {
  if (err && err.name === 'VersionError') {
    throw ApiError.conflict('This project was updated by someone else. Refresh and try again.');
  }
  if (err && err.code === 11000) {
    throw ApiError.conflict('A project with this project ID already exists.', 'projectId');
  }
  if (err && err.name === 'ValidationError') {
    const first = Object.values(err.errors || {})[0];
    throw ApiError.badRequest(first ? first.message : 'Project details are invalid.');
  }
  throw err;
}

/* GET /api/projects */
exports.list = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['projects:read', 'projects:read_own', 'projects:write'])) {
    throw ApiError.forbidden('You do not have permission to view projects.');
  }
  const scope = await projectScopeQuery(req.user);
  const clauses = [{ deletedAt: null }, scope];
  if (req.query.status) {
    validateEnum(req.query.status, STATUSES, 'status');
    clauses.push({ status: req.query.status });
  }
  if (req.query.priority) {
    validateEnum(req.query.priority, PRIORITIES, 'priority');
    clauses.push({ priority: req.query.priority });
  }
  if (req.query.category) clauses.push({ category: req.query.category });
  if (req.query.manager) {
    if (!mongoose.isValidObjectId(req.query.manager)) throw ApiError.badRequest('Invalid manager filter.');
    clauses.push({ manager: req.query.manager });
  }
  if (req.query.member) {
    if (!mongoose.isValidObjectId(req.query.member)) throw ApiError.badRequest('Invalid member filter.');
    clauses.push({ members: req.query.member });
  }
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q).slice(0, 100)), 'i');
    clauses.push({ $or: [{ name: rx }, { projectId: rx }, { client: rx }, { description: rx }] });
  }
  const filter = { $and: clauses };
  const { page, limit, skip } = parsePagination(req.query);
  const [total, projects] = await Promise.all([
    Project.countDocuments(filter),
    Project.find(filter)
      .populate('manager', 'employeeId fullName email designation department')
      .populate('members', 'employeeId fullName email designation department')
      .populate('createdBy', 'fullName email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
  ]);
  const stats = await taskStatsFor(projects.map((p) => p._id));
  const out = projects.map((p) => serializeProject(p, stats.get(String(p._id))));
  res.json({
    count: out.length,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    limit,
    projects: out,
  });
});

/* GET /api/projects/:id */
exports.getOne = catchAsync(async (req, res) => {
  if (!userHasAnyPermission(req.user, ['projects:read', 'projects:read_own', 'projects:write'])) {
    throw ApiError.forbidden('You do not have permission to view projects.');
  }
  const project = await findProject(req.params.id);
  if (!project) throw ApiError.notFound('Project not found.');
  if (!(await canViewProject(req.user, project))) {
    throw ApiError.forbidden('You do not have access to this project.');
  }
  await project.populate([
    { path: 'manager', select: 'employeeId fullName email designation department' },
    { path: 'members', select: 'employeeId fullName email designation department' },
    { path: 'createdBy', select: 'fullName email role' },
  ]);
  const stats = (await taskStatsFor([project._id])).get(String(project._id));
  const canManage = await canManageProject(req.user, project);
  res.json({
    project: serializeProject(project, stats),
    permissions: {
      canManage,
      canCreateTask: canManage || ['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER'].includes(req.user.role),
      canUploadDocuments: canManage || (userHasPermission(req.user, 'projects:write') && (await canViewProject(req.user, project))),
    },
  });
});

/* POST /api/projects */
exports.create = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'projects:write')) {
    throw ApiError.forbidden('You do not have permission to create projects.');
  }
  const body = pickProjectFields(req.body || {});
  if (!body.name || !String(body.name).trim()) throw ApiError.badRequest('Project name is required.');
  validateEnum(body.status, STATUSES, 'status');
  validateEnum(body.priority, PRIORITIES, 'priority');
  validateEnum(body.category, CATEGORIES, 'category');

  if (body.projectId) {
    const dup = await Project.findOne({ projectId: String(body.projectId).trim() }).select('_id');
    if (dup) throw ApiError.conflict('A project with this project ID already exists.', 'projectId');
  }

  const people = await validatePeople(req.user, body, { existing: false });
  const me = await myEmployee(req.user);

  const payload = {
    ...body,
    ...people,
    createdBy: req.user._id,
    createdByRole: req.user.role,
    createdByEmployee: undefined,
  };
  if (body.projectId) payload.projectId = String(body.projectId).trim();
  else delete payload.projectId;
  // Employees cannot set projectId / manager / members outside validation above.
  const project = new Project(payload);
  try {
    await project.save();
  } catch (err) {
    handleProjectWriteError(err);
  }
  await project.populate([
    { path: 'manager', select: 'employeeId fullName email designation department' },
    { path: 'members', select: 'employeeId fullName email designation department' },
    { path: 'createdBy', select: 'fullName email role' },
  ]);
  const stats = (await taskStatsFor([project._id])).get(String(project._id));
  logAudit(req, {
    action: 'project.create',
    targetType: 'Project',
    targetId: project._id,
    description: `Created project ${project.projectId} — ${project.name}`,
  });
  res.status(201).json({ project: serializeProject(project, stats) });
});

/* PUT/PATCH /api/projects/:id */
exports.update = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'projects:write')) {
    throw ApiError.forbidden('You do not have permission to update projects.');
  }
  const project = await findProject(req.params.id);
  if (!project) throw ApiError.notFound('Project not found.');
  if (!(await canManageProject(req.user, project))) {
    throw ApiError.forbidden('You do not have permission to manage this project.');
  }
  if (req.body.version !== undefined && Number(req.body.version) !== Number(project.__v)) {
    throw ApiError.conflict('This project was updated by someone else. Refresh and try again.');
  }
  const body = pickProjectFields(req.body || {});
  validateEnum(body.status, STATUSES, 'status');
  validateEnum(body.priority, PRIORITIES, 'priority');
  validateEnum(body.category, CATEGORIES, 'category');

  if (body.projectId && body.projectId !== project.projectId) {
    if (req.user.role === 'MANAGER') throw ApiError.forbidden('Managers cannot change the project reference ID.');
    const dup = await Project.findOne({ projectId: body.projectId, _id: { $ne: project._id } }).select('_id');
    if (dup) throw ApiError.conflict('A project with this project ID already exists.', 'projectId');
    project.projectId = String(body.projectId).trim();
  } else {
    delete body.projectId;
  }

  const people = await validatePeople(req.user, body, { existing: true });
  const { projectId: _ignored, members: _m, manager: _mg, ...rest } = body;
  Object.assign(project, rest, people);
  if (req.body.members !== undefined) project.members = people.members;
  if (req.body.manager !== undefined) {
    if (people.manager === null) project.manager = undefined;
    else if (people.manager) project.manager = people.manager;
  }
  if (req.body.startDate !== undefined || req.body.endDate !== undefined) {
    const s = req.body.startDate !== undefined ? project.startDate : project.startDate;
    const e = req.body.endDate !== undefined ? project.endDate : project.endDate;
    if (s && e && new Date(e) < new Date(s)) throw ApiError.badRequest('End date cannot be earlier than the start date.');
  }
  try {
    await project.save();
  } catch (err) {
    handleProjectWriteError(err);
  }
  await project.populate([
    { path: 'manager', select: 'employeeId fullName email designation department' },
    { path: 'members', select: 'employeeId fullName email designation department' },
    { path: 'createdBy', select: 'fullName email role' },
  ]);
  const stats = (await taskStatsFor([project._id])).get(String(project._id));
  logAudit(req, {
    action: 'project.update',
    targetType: 'Project',
    targetId: project._id,
    description: `Updated project ${project.projectId}`,
  });
  res.json({ project: serializeProject(project, stats) });
});

/* DELETE /api/projects/:id — soft delete */
exports.remove = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'projects:write')) {
    throw ApiError.forbidden('You do not have permission to delete projects.');
  }
  const project = await findProject(req.params.id);
  if (!project) throw ApiError.notFound('Project not found.');
  if (!(await canManageProject(req.user, project))) {
    throw ApiError.forbidden('You do not have permission to manage this project.');
  }
  project.deletedAt = new Date();
  project.deletedBy = req.user._id;
  try {
    await project.save();
  } catch (err) {
    handleProjectWriteError(err);
  }
  logAudit(req, {
    action: 'project.delete',
    targetType: 'Project',
    targetId: project._id,
    description: `Archived project ${project.projectId} — ${project.name}`,
  });
  res.json({ ok: true, archived: true });
});

/* ------------------------- project documents ------------------------- */

exports.listDocuments = catchAsync(async (req, res) => {
  const project = await findProject(req.params.id);
  if (!project) throw ApiError.notFound('Project not found.');
  if (!(await canViewProject(req.user, project))) {
    throw ApiError.forbidden('You do not have access to this project.');
  }
  const documents = await listProjectDocuments(project, req.user);
  const elevated = ['SUPER_ADMIN', 'ADMIN', 'HR'].includes(req.user.role);
  for (const doc of documents) {
    doc.canDelete =
      elevated ||
      String(doc.uploadedBy && (doc.uploadedBy.id || doc.uploadedBy._id) || '') === String(req.user._id) ||
      (req.user.role === 'MANAGER' && userHasPermission(req.user, 'tasks:write'));
  }
  res.json({ count: documents.length, documents });
});

exports.uploadDocument = catchAsync(async (req, res) => {
  const project = await findProject(req.params.id);
  if (!project) throw ApiError.notFound('Project not found.');
  if (!(await canViewProject(req.user, project))) {
    throw ApiError.forbidden('You do not have access to this project.');
  }
  if (!userHasPermission(req.user, 'projects:write')) {
    throw ApiError.forbidden('You do not have permission to upload project documents.');
  }
  const doc = await uploadScopedDocument(req, {
    scope: 'project',
    project,
    ownerContextId: project._id,
    category: req.body.category,
    defaultTitle: `${project.name} document`,
  });
  const populated = await populateForClient(Document.findById(doc._id));
  const serialized = serializeDocument(populated);
  serialized.canDelete = true;
  res.status(201).json({ document: serialized });
});

exports.deleteDocument = catchAsync(async (req, res) => {
  const project = await findProject(req.params.id);
  if (!project) throw ApiError.notFound('Project not found.');
  const doc = await Document.findOne({
    _id: req.params.documentId,
    project: project._id,
    scope: 'project',
    uploadStatus: { $ne: 'deleted' },
  });
  if (!doc) throw ApiError.notFound('Project document not found.');
  if (!(await canDeleteContextualDocument(req.user, doc))) {
    throw ApiError.forbidden('You do not have permission to delete this document.');
  }
  const storageAction = await archiveScopedDocument(req, doc);
  res.json({ ok: true, archived: true, storageAction });
});

async function loadProjectDocForStream(req) {
  const project = await findProject(req.params.id);
  if (!project) throw ApiError.notFound('Project not found.');
  if (!(await canViewProject(req.user, project))) {
    throw ApiError.forbidden('You do not have access to this project.');
  }
  if (!mongoose.isValidObjectId(String(req.params.documentId))) {
    throw ApiError.notFound('Project document not found.');
  }
  const doc = await Document.findOne({
    _id: req.params.documentId,
    project: project._id,
    scope: 'project',
    uploadStatus: { $ne: 'deleted' },
  }).select('_id storageProvider');
  if (!doc) throw ApiError.notFound('Project document not found.');
  req.params.id = String(doc._id);
  return doc;
}

exports.downloadDocument = catchAsync(async (req, res, next) => {
  await loadProjectDocForStream(req);
  return docCtrl.download(req, res, next);
});

exports.viewDocument = catchAsync(async (req, res, next) => {
  const doc = await loadProjectDocForStream(req);
  const provider = doc.storageProvider || 'cloudflare-r2';
  if (provider !== 'cloudflare-r2') {
    // Stream inline for local/Drive providers instead of using the generic
    // document-controller redirect path (which assumes /api/documents/:id).
    return docCtrl.download(req, res, next);
  }
  return docCtrl.view(req, res, next);
});

/* Legacy: PUT /api/projects/:id/tasks/:taskId — embedded task compatibility. */
exports.updateTaskStatus = catchAsync(async (req, res) => {
  const p = await findProject(req.params.id);
  if (!p) throw ApiError.notFound('Project not found.');
  const task = p.tasks.id(req.params.taskId);
  if (!task) throw ApiError.notFound('Task not found.');
  const status = req.body.status;
  if (!['To Do', 'In Progress', 'Done'].includes(status)) throw ApiError.badRequest('Invalid task status.');
  const me = await myEmployee(req.user);
  const isAssignee = me && task.assignee && String(task.assignee) === String(me._id);
  let allowed = isAssignee || SEES_ALL.includes(req.user.role);
  if (!allowed && ['HR', 'MANAGER'].includes(req.user.role)) {
    const reach = (await teamEmployeeIds(req.user)).map(String);
    allowed = (p.manager && reach.includes(String(p.manager))) || (task.assignee && reach.includes(String(task.assignee)));
  }
  if (!allowed) throw ApiError.forbidden('You can only update tasks assigned to you.');
  task.status = status;
  if (p.tasks.length) p.progress = Math.round((p.tasks.filter((t) => t.status === 'Done').length / p.tasks.length) * 100);
  try {
    await p.save();
  } catch (err) {
    handleProjectWriteError(err);
  }
  res.json({ project: p });
});
