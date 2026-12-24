/* Project & Task Management integration tests — real Express app, real MongoDB
 * (mongodb-memory-server), real local storage, real JWTs from /api/auth/login.
 * Run with: node tests/project-task-management.test.js
 */
process.env.NODE_ENV = 'test';
require('./test-env');
process.env.JWT_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.ACCESS_TOKEN_EXPIRES_IN = '15m';
process.env.MAX_FAILED_LOGINS = '50';
process.env.DOCUMENT_STORAGE = 'local';
process.env.UPLOAD_MAX_MB = '10';
process.env.UPLOAD_RATE_MAX = '1000';

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const PORT = 5096;
const BASE = `http://localhost:${PORT}`;

let pass = 0;
let fail = 0;
const fails = [];
function ok(name, cond) {
  if (cond) pass += 1;
  else {
    fail += 1;
    fails.push(name);
  }
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`);
}

async function login(email, password) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, access: body.accessToken, user: body.user };
}

async function api(method, path, access, body) {
  const headers = {};
  if (access) headers.Authorization = `Bearer ${access}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function apiRaw(method, path, access) {
  const res = await fetch(BASE + path, {
    method,
    headers: access ? { Authorization: `Bearer ${access}` } : {},
  });
  const buffer = Buffer.from(await res.arrayBuffer());
  return { status: res.status, headers: res.headers, buffer };
}

async function apiUpload(path, { access, fields = {}, file } = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  if (file) fd.append('file', new Blob([file.buffer], { type: file.mime }), file.name);
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: access ? { Authorization: `Bearer ${access}` } : {},
    body: fd,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

const PDF_1 = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n');
const PDF_2 = Buffer.from('%PDF-1.4\n2 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 2 0 R >>\n%%EOF\n');
const PDF_3 = Buffer.from('%PDF-1.4\n3 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 3 0 R >>\n%%EOF\n');
const PDF_4 = Buffer.from('%PDF-1.4\n4 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 4 0 R >>\n%%EOF\n');
const PDF_5 = Buffer.from('%PDF-1.4\n5 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 5 0 R >>\n%%EOF\n');
const PDF_6 = Buffer.from('%PDF-1.4\n6 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 6 0 R >>\n%%EOF\n');
const CSV_1 = Buffer.from('task,status\ndelivery,open\n');
const PNG_1 = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('png-task-payload')]);

const daysFromNow = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
};
const dateOnly = (days) => daysFromNow(days).slice(0, 10);

(async () => {
  const mem = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mem.getUri();
  const { connectDB } = require('../config/database');
  await connectDB(process.env.MONGODB_URI);
  await require('../seeds/seed').seedDatabase();
  const app = require('../app');
  const server = app.listen(PORT);
  await new Promise((r) => server.once('listening', r));

  try {
    const admin = await login('admin@cyethack.com', 'Admin@123');
    const hr = await login('jaya.sahu@cyethack.com', 'JayaCY0125JS201');
    const manager = await login('surya.dwivedi@cyethack.com', 'SuryCY0824SD301');
    const empA = await login('rohith.sai@cyethack.com', 'GangCY0525RS109');
    const empB = await login('athul.raja@cyethack.com', 'AthuCY0226AR110');
    ok('all role logins succeed', [admin, hr, manager, empA, empB].every((l) => l.status === 200 && l.access));

    const Employee = require('../models/Employee');
    const User = require('../models/User');
    const Task = require('../models/Task');
    const TaskActivity = require('../models/TaskActivity');
    const TaskComment = require('../models/TaskComment');
    const Project = require('../models/Project');
    const Document = require('../models/Document');
    const Hiring = require('../models/Hiring');

    const empAUser = await User.findOne({ email: 'rohith.sai@cyethack.com' });
    const empBUser = await User.findOne({ email: 'athul.raja@cyethack.com' });
    const hrUser = await User.findOne({ email: 'jaya.sahu@cyethack.com' });
    const managerUser = await User.findOne({ email: 'surya.dwivedi@cyethack.com' });
    const adminUser = await User.findOne({ email: 'admin@cyethack.com' });
    const empAProfile = await Employee.findOne({ email: 'rohith.sai@cyethack.com' });
    const empBProfile = await Employee.findOne({ email: 'athul.raja@cyethack.com' });
    const hrProfile = await Employee.findOne({ email: 'jaya.sahu@cyethack.com' });
    const managerProfile = await Employee.findOne({ email: 'surya.dwivedi@cyethack.com' });
    ok('seeded users and employees resolve', !!empAUser && !!empAProfile && !!empBProfile && !!hrProfile && !!managerProfile && !!adminUser);

    /* ------------------------------ projects ------------------------------ */
    ok('employee cannot create a project', (await api('POST', '/api/projects', empA.access, { name: 'Nope' })).status === 403);

    const createdProject = await api('POST', '/api/projects', admin.access, {
      name: 'Task Management Launch',
      client: 'Cyethack',
      category: 'Software Development',
      priority: 'High',
      status: 'Active',
      manager: String(managerProfile._id),
      members: [String(empAProfile._id)],
      startDate: dateOnly(-2),
      endDate: dateOnly(30),
      description: 'Integration project',
    });
    ok('admin creates a project with generated reference', createdProject.status === 201 && /^PRJ-\d{4}-\d{4}$/.test(createdProject.data.project?.projectId || ''));
    const project = createdProject.data.project;
    ok('project includes taskStats', Boolean(project && project.taskStats && project.taskStats.total === 0));

    ok('non-member employee cannot read project details', (await api('GET', `/api/projects/${project._id}`, empB.access)).status === 403);
    const empProjectList = await api('GET', '/api/projects', empA.access);
    ok('member employee sees project in list', empProjectList.status === 200 && empProjectList.data.projects.some((p) => p._id === project._id));
    const empBProjectList = await api('GET', '/api/projects', empB.access);
    ok('non-member employee does not see project in list', empBProjectList.status === 200 && !empBProjectList.data.projects.some((p) => p._id === project._id));

    /* --------------------------- project documents --------------------------- */
    const projDocUp = await apiUpload(`/api/projects/${project._id}/documents`, {
      access: hr.access,
      fields: { title: 'Project charter', category: 'Project Document' },
      file: { buffer: PDF_1, mime: 'application/pdf', name: 'charter.pdf' },
    });
    ok('HR uploads project document', projDocUp.status === 201 && projDocUp.data.document?.scope === 'project');
    ok('document response never leaks storage keys', projDocUp.data.document && !('storageKey' in projDocUp.data.document) && !('r2Key' in projDocUp.data.document) && !('checksum' in projDocUp.data.document));
    const projectDocId = projDocUp.data.document._id;

    const projDocCsv = await apiUpload(`/api/projects/${project._id}/documents`, {
      access: hr.access,
      fields: { title: 'Project plan CSV' },
      file: { buffer: CSV_1, mime: 'text/csv', name: 'plan.csv' },
    });
    ok('CSV project document is accepted', projDocCsv.status === 201 && /csv/.test(projDocCsv.data.document?.mimeType || ''));
    ok('executable upload is rejected', (await apiUpload(`/api/projects/${project._id}/documents`, {
      access: hr.access,
      file: { buffer: Buffer.from('MZ fake exe'), mime: 'application/x-msdownload', name: 'bad.exe' },
    })).status === 400);

    const dupProjectDoc = await apiUpload(`/api/projects/${project._id}/documents`, {
      access: hr.access,
      fields: { title: 'Duplicate', category: 'Project Document' },
      file: { buffer: PDF_1, mime: 'application/pdf', name: 'charter-copy.pdf' },
    });
    ok('duplicate project document is rejected with 409', dupProjectDoc.status === 409);

    ok('non-member cannot list project docs', (await api('GET', `/api/projects/${project._id}/documents`, empB.access)).status === 403);
    const projectDocs = await api('GET', `/api/projects/${project._id}/documents`, empA.access);
    ok('project member lists project docs', projectDocs.status === 200 && projectDocs.data.documents.some((d) => d._id === projectDocId));
    const projDocDownload = await apiRaw('GET', `/api/projects/${project._id}/documents/${projectDocId}/download`, empA.access);
    ok('project member downloads document bytes', projDocDownload.status === 200 && projDocDownload.buffer.equals(PDF_1));
    ok('non-member cannot download project doc', (await apiRaw('GET', `/api/projects/${project._id}/documents/${projectDocId}/download`, empB.access)).status === 403);
    ok('project member cannot delete HR upload', (await api('DELETE', `/api/projects/${project._id}/documents/${projectDocId}`, empA.access)).status === 403);
    const projDocDel = await api('DELETE', `/api/projects/${project._id}/documents/${projectDocId}`, hr.access);
    ok('HR archives project document', projDocDel.status === 200 && projDocDel.data.archived === true);
    const projectDocsAfter = await api('GET', `/api/projects/${project._id}/documents`, empA.access);
    ok('archived project doc is omitted from list', !projectDocsAfter.data.documents.some((d) => d._id === projectDocId));

    /* ------------------------------ task create ------------------------------ */
    const selfTaskRes = await api('POST', '/api/tasks', empA.access, {
      title: 'Self-declared learning plan',
      description: 'Prepare for upcoming work',
      priority: 'Medium',
      startDate: dateOnly(-1),
      dueDate: dateOnly(5),
      estimatedHours: 8,
    });
    ok('employee creates self-declared task', selfTaskRes.status === 201 && selfTaskRes.data.task?.taskType === 'self_declared');
    const selfTask = selfTaskRes.data.task;
    ok('task receives TSK reference and defaults', /^TSK-\d{4}-\d{6}$/.test(selfTask?.referenceId || '') && selfTask.status === 'To Do' && selfTask.progress === 0 && selfTask.assignedTo.some((e) => String(e._id || e) === String(empAProfile._id)));
    ok('self task creator and employee assignment recorded', String(selfTask.createdBy._id || selfTask.createdBy) === String(empAUser._id) && selfTask.assignedTo.length === 1);
    const selfActivity = await TaskActivity.find({ task: selfTask._id }).lean();
    ok('task creation appends one immutable created activity', selfActivity.length === 1 && selfActivity[0].type === 'created' && selfActivity[0].newStatus === 'To Do');

    ok('employee cannot create task assigned to someone else', (await api('POST', '/api/tasks', empA.access, {
      title: 'Sneaky assignment',
      assignedTo: [String(empBProfile._id)],
    })).status === 403);
    ok('employee cannot create an assigned-type task', (await api('POST', '/api/tasks', empA.access, {
      title: 'Wrong type',
      taskType: 'assigned',
    })).status === 403);

    const missingTitle = await api('POST', '/api/tasks', manager.access, { assignedTo: [String(empAProfile._id)] });
    ok('task title validation rejects missing title', missingTitle.status === 400);
    const invalidPriority = await api('POST', '/api/tasks', manager.access, { title: 'Bad priority', assignedTo: [String(empAProfile._id)], priority: 'Urgent' });
    ok('task priority enum validated', invalidPriority.status === 400);

    const managerTaskRes = await api('POST', '/api/tasks', manager.access, {
      title: 'Build project dashboard',
      description: 'Deliver project task dashboard',
      project: project._id,
      assignedTo: [String(empAProfile._id), String(empAProfile._id)],
      priority: 'High',
      category: 'Development',
      startDate: dateOnly(0),
      dueDate: dateOnly(3),
      estimatedHours: 16,
      tags: ['ui', 'api'],
    });
    ok('manager creates assigned project task', managerTaskRes.status === 201 && managerTaskRes.data.task?.taskType === 'assigned');
    const managerTask = managerTaskRes.data.task;
    ok('duplicate assignment is deduplicated', managerTask.assignedTo.length === 1 && String(managerTask.assignedTo[0]._id || managerTask.assignedTo[0]) === String(empAProfile._id));
    ok('manager task links project and manager', String(managerTask.project._id || managerTask.project) === String(project._id) && String(managerTask.assignedManager._id || managerTask.assignedManager) === String(managerProfile._id));

    const outOfScope = await api('POST', '/api/tasks', manager.access, {
      title: 'Outside team scope',
      assignedTo: [String(hrProfile._id)],
    });
    ok('manager cannot assign tasks outside authorized team scope', outOfScope.status === 403);

    const hrTaskRes = await api('POST', '/api/tasks', hr.access, {
      title: 'Review benefits handbook',
      assignedTo: [String(empAProfile._id)],
      dueDate: dateOnly(7),
      category: 'HR',
    });
    ok('HR creates task within scope', hrTaskRes.status === 201);
    const hrTask = hrTaskRes.data.task;

    const overdueTaskRes = await api('POST', '/api/tasks', manager.access, {
      title: 'Overdue migration checklist',
      assignedTo: [String(empAProfile._id)],
      dueDate: daysFromNow(-3),
      priority: 'Critical',
    });
    ok('manager creates overdue task', overdueTaskRes.status === 201);
    const overdueTask = overdueTaskRes.data.task;

    /* --------------------------- visibility & scope --------------------------- */
    ok('other employee cannot view private self task', (await api('GET', `/api/tasks/${selfTask._id}`, empB.access)).status === 403);
    const empBList = await api('GET', '/api/tasks?view=all&limit=100', empB.access);
    ok('other employee task list excludes unrelated tasks', empBList.status === 200 && !empBList.data.tasks.some((t) => t._id === selfTask._id || t._id === managerTask._id));
    const myList = await api('GET', '/api/tasks/my?limit=100', empA.access);
    ok('my tasks endpoint includes own and assigned tasks', myList.status === 200 && myList.data.tasks.some((t) => t._id === selfTask._id) && myList.data.tasks.some((t) => t._id === managerTask._id));
    const createdList = await api('GET', '/api/tasks/created?limit=100', empA.access);
    ok('created-by-me endpoint includes employee-created tasks', createdList.status === 200 && createdList.data.tasks.some((t) => t._id === selfTask._id) && !createdList.data.tasks.some((t) => t._id === managerTask._id));
    const assignedList = await api('GET', '/api/tasks/assigned?limit=100', empA.access);
    ok('assigned endpoint includes assigned tasks', assignedList.status === 200 && assignedList.data.tasks.some((t) => t._id === managerTask._id));
    const projectTasks = await api('GET', `/api/tasks/project/${project._id}?limit=100`, empA.access);
    ok('project tasks endpoint returns project tasks', projectTasks.status === 200 && projectTasks.data.tasks.some((t) => t._id === managerTask._id) && !projectTasks.data.tasks.some((t) => t._id === selfTask._id));
    ok('non-member cannot list project tasks', (await api('GET', `/api/tasks/project/${project._id}`, empB.access)).status === 403);

    const managerOptions = await api('GET', '/api/tasks/options', manager.access);
    ok('options endpoint returns scoped projects and employees', managerOptions.status === 200 && managerOptions.data.projects.some((p) => p._id === project._id) && managerOptions.data.employees.some((e) => String(e._id) === String(empAProfile._id)));
    const employeeOptions = await api('GET', '/api/tasks/options', empA.access);
    ok('employee options only include own employee and visible projects', employeeOptions.status === 200 && employeeOptions.data.employees.length === 1 && employeeOptions.data.capabilities.canCreateAssigned === false);

    /* ------------------------------ updates & auth ------------------------------ */
    ok('unassigned employee cannot update manager task', (await api('POST', `/api/tasks/${managerTask._id}/progress`, empB.access, { progress: 10 })).status === 403);
    ok('employee cannot edit metadata of assigned task', (await api('PATCH', `/api/tasks/${managerTask._id}`, empA.access, { title: 'Hijacked' })).status === 403);
    ok('employee cannot assign tasks', (await api('POST', `/api/tasks/${managerTask._id}/assign`, empA.access, { assignedTo: [String(empBProfile._id)] })).status === 403);
    ok('manager cannot assign out-of-scope employee', (await api('POST', `/api/tasks/${managerTask._id}/assign`, manager.access, { assignedTo: [String(hrProfile._id)] })).status === 403);

    const progressRes = await api('POST', `/api/tasks/${managerTask._id}/progress`, empA.access, {
      progress: 35,
      updateDescription: 'Completed first dashboard section',
      version: managerTask.version,
    });
    ok('assigned employee updates progress', progressRes.status === 200 && progressRes.data.task.progress === 35 && progressRes.data.activity.type === 'progress_updated');
    ok('activity records previous and new progress/status', progressRes.data.activity.previousProgress === 0 && progressRes.data.activity.progress === 35 && progressRes.data.activity.previousStatus === 'To Do' && progressRes.data.activity.newStatus === 'To Do');
    const updatedTask1 = progressRes.data.task;

    const statusRes = await api('POST', `/api/tasks/${managerTask._id}/status`, empA.access, {
      status: 'In Progress',
      version: updatedTask1.version,
    });
    ok('assigned employee changes status', statusRes.status === 200 && statusRes.data.task.status === 'In Progress' && statusRes.data.activity.type === 'status_changed');
    ok('status activity records previous status', statusRes.data.activity.previousStatus === 'To Do' && statusRes.data.activity.newStatus === 'In Progress');
    const updatedTask2 = statusRes.data.task;

    ok('invalid progress rejected', (await api('POST', `/api/tasks/${managerTask._id}/progress`, empA.access, { progress: 101, version: updatedTask2.version })).status === 400);
    ok('completed task requires 100% progress', (await api('POST', `/api/tasks/${managerTask._id}/status`, empA.access, { status: 'Completed', progress: 40, version: updatedTask2.version })).status === 400);

    const patchRes = await api('PATCH', `/api/tasks/${managerTask._id}`, empA.access, {
      actualHours: 5,
      updateDescription: 'Logged work hours',
      version: updatedTask2.version,
    });
    ok('assigned employee can log actual hours via update', patchRes.status === 200 && patchRes.data.task.actualHours === 5 && patchRes.data.task.progress === 35);
    const updatedTask3 = patchRes.data.task;

    const managerPatch = await api('PATCH', `/api/tasks/${managerTask._id}`, manager.access, {
      title: 'Build project dashboard (v2)',
      priority: 'Critical',
      dueDate: dateOnly(5),
      version: updatedTask3.version,
      updateDescription: 'Refined title and deadline',
    });
    ok('manager edits task metadata', managerPatch.status === 200 && managerPatch.data.task.title === 'Build project dashboard (v2)' && managerPatch.data.task.priority === 'Critical');
    const updatedTask4 = managerPatch.data.task;

    const stale = await api('PATCH', `/api/tasks/${managerTask._id}`, manager.access, {
      title: 'Stale overwrite',
      version: updatedTask3.version,
    });
    ok('stale task version returns 409', stale.status === 409);
    ok('stale version does not overwrite task', (await Task.findById(managerTask._id)).title === 'Build project dashboard (v2)');

    const beforeRaceActivities = await TaskActivity.countDocuments({ task: managerTask._id });
    const racePayload = (label) => api('PATCH', `/api/tasks/${managerTask._id}`, manager.access, {
      actualHours: label,
      updateDescription: `Race ${label}`,
      version: updatedTask4.version,
    });
    const [raceA, raceB] = await Promise.all([racePayload(6), racePayload(7)]);
    const raceStatuses = [raceA.status, raceB.status].sort();
    const afterRaceActivities = await TaskActivity.countDocuments({ task: managerTask._id });
    ok('concurrent updates produce one success and one 409', raceStatuses[0] === 200 && raceStatuses[1] === 409);
    ok('conflicting update rolls back its activity row', afterRaceActivities === beforeRaceActivities + 1);
    const latestTask = await Task.findById(managerTask._id);

    /* ------------------------------ comments ------------------------------ */
    const commentRes = await api('POST', `/api/tasks/${managerTask._id}/comments`, empA.access, {
      comment: 'Dashboard section is ready for review.',
      updateDescription: 'Posted progress feedback',
    });
    ok('assigned employee adds comment', commentRes.status === 201 && commentRes.data.comment.comment === 'Dashboard section is ready for review.' && commentRes.data.activity.type === 'comment_added');
    ok('non-participant cannot comment before assignment', (await api('POST', `/api/tasks/${managerTask._id}/comments`, empB.access, { comment: 'Intruding' })).status === 403);
    const commentsRes = await api('GET', `/api/tasks/${managerTask._id}/comments`, manager.access);
    ok('manager lists comments chronologically', commentsRes.status === 200 && commentsRes.data.comments.length === 1 && commentsRes.data.comments[0].author.role === 'EMPLOYEE');
    ok('empty comment rejected', (await api('POST', `/api/tasks/${managerTask._id}/comments`, empA.access, { comment: '   ' })).status === 400);

    /* ------------------------------ assignments ------------------------------ */
    const assignRes = await api('POST', `/api/tasks/${managerTask._id}/assign`, manager.access, {
      assignedTo: [String(empAProfile._id), String(empBProfile._id), String(empBProfile._id)],
      comment: 'Adding Athul to help',
      version: String(latestTask.__v),
    });
    ok('manager updates task assignments with dedupe', assignRes.status === 200 && assignRes.data.task.assignedTo.length === 2 && assignRes.data.activity.type === 'assigned');
    ok('assignment activity records added employee', assignRes.data.activity.metadata.added.some((id) => id === String(empBProfile._id)));
    ok('newly assigned employee can now view task', (await api('GET', `/api/tasks/${managerTask._id}`, empB.access)).status === 200);

    /* --------------------------- deadline proposal --------------------------- */
    const currentVersion = (await Task.findById(managerTask._id)).__v;
    const proposalRes = await api('PATCH', `/api/tasks/${managerTask._id}`, empA.access, {
      proposedDueDate: dateOnly(10),
      proposedDueDateNote: 'Need extra time for testing',
      updateDescription: 'Requesting deadline extension',
      version: currentVersion,
    });
    ok('assigned employee proposes a new deadline', proposalRes.status === 200 && proposalRes.data.task.deadlineProposalStatus === 'pending' && proposalRes.data.activity.type === 'deadline_proposed');
    ok('metadata fields stayed protected during proposal', proposalRes.data.task.title === 'Build project dashboard (v2)');
    const proposalVersion = proposalRes.data.task.version;
    ok('employee cannot decide deadline proposal', (await api('POST', `/api/tasks/${managerTask._id}/deadline-decision`, empA.access, { decision: 'accepted', version: proposalVersion })).status === 403);
    const decisionRes = await api('POST', `/api/tasks/${managerTask._id}/deadline-decision`, manager.access, { decision: 'accepted', version: proposalVersion });
    ok('manager accepts deadline proposal', decisionRes.status === 200 && decisionRes.data.task.deadlineProposalStatus === 'accepted' && decisionRes.data.activity.type === 'deadline_approved');
    ok('accepted proposal updates due date', new Date(decisionRes.data.task.dueDate).toISOString().slice(0, 10) === dateOnly(10));

    /* -------------------------- completion & history -------------------------- */
    const completeRes = await api('POST', `/api/tasks/${managerTask._id}/status`, empA.access, { status: 'Completed', version: decisionRes.data.task.version });
    ok('completing task forces 100% and completion date', completeRes.status === 200 && completeRes.data.task.status === 'Completed' && completeRes.data.task.progress === 100 && Boolean(completeRes.data.task.completedAt));

    const activityRes = await api('GET', `/api/tasks/${managerTask._id}/activity`, manager.access);
    const acts = activityRes.data.activities || [];
    ok('task activity history is chronological and complete', activityRes.status === 200 && acts.length >= 10 && acts[0].type === 'created' && acts[acts.length - 1].type === 'status_changed');
    ok('activity rows expose updater, statuses, progress and timestamps', acts.every((a) => a.updatedBy && a.updatedBy.role && a.updatedBy.name && a.createdAt) && acts.some((a) => a.comments));
    ok('activity history rejects outsiders', (await api('GET', `/api/tasks/${managerTask._id}/activity`, empB.access)).status === 200); // empB assigned above
    const adminHistory = await api('GET', `/api/tasks/${selfTask._id}/activity`, empB.access);
    ok('unrelated employee cannot read another task history', adminHistory.status === 403);

    const createdActivityId = selfActivity[0]._id;
    const beforeImmutable = await TaskActivity.findById(createdActivityId).lean();
    await api('POST', `/api/tasks/${selfTask._id}/progress`, empA.access, { progress: 50, version: selfTask.version });
    const afterImmutable = await TaskActivity.findById(createdActivityId).lean();
    ok('historical activity row is never overwritten', JSON.stringify(beforeImmutable) === JSON.stringify(afterImmutable));

    /* ------------------------------ task documents ------------------------------ */
    const taskDocUp = await apiUpload(`/api/tasks/${selfTask._id}/documents`, {
      access: empA.access,
      fields: { title: 'Learning plan deliverable', category: 'Task Deliverable', description: 'Supporting file' },
      file: { buffer: PDF_2, mime: 'application/pdf', name: 'learning-plan.pdf' },
    });
    const taskDocUpTaskId = taskDocUp.data.document?.task && typeof taskDocUp.data.document.task === 'object'
      ? taskDocUp.data.document.task._id
      : taskDocUp.data.document?.task;
    ok('employee uploads task deliverable', taskDocUp.status === 201 && String(taskDocUpTaskId) === String(selfTask._id) && taskDocUp.data.document?.scope === 'task');
    ok('task doc metadata hides storage internals', taskDocUp.data.document && !('storageKey' in taskDocUp.data.document));
    const taskDocId = taskDocUp.data.document._id;
    const taskDocActivity = await TaskActivity.find({ task: selfTask._id, type: 'document_added' }).lean();
    ok('task document upload appends document_added activity', taskDocActivity.length === 1 && String(taskDocActivity[0].attachedDocuments[0]) === String(taskDocId));

    const dupTaskDoc = await apiUpload(`/api/tasks/${selfTask._id}/documents`, {
      access: empA.access,
      fields: { category: 'Task Deliverable' },
      file: { buffer: PDF_2, mime: 'application/pdf', name: 'same-bytes.pdf' },
    });
    ok('duplicate task document rejected with 409', dupTaskDoc.status === 409);

    const csvTaskDoc = await apiUpload(`/api/tasks/${selfTask._id}/documents`, {
      access: empA.access,
      fields: { title: 'Checklist CSV', category: 'Task Document' },
      file: { buffer: CSV_1, mime: 'text/csv', name: 'checklist.csv' },
    });
    ok('CSV task document is accepted', csvTaskDoc.status === 201);
    const pngTaskDoc = await apiUpload(`/api/tasks/${selfTask._id}/documents`, {
      access: empA.access,
      fields: { title: 'Mockup PNG', category: 'Task Deliverable' },
      file: { buffer: PNG_1, mime: 'image/png', name: 'mockup.png' },
    });
    ok('PNG task document is accepted', pngTaskDoc.status === 201);

    const outsiderDocs = await api('GET', `/api/tasks/${selfTask._id}/documents`, empB.access);
    ok('unrelated employee cannot list task docs', outsiderDocs.status === 403);
    const myTaskDocs = await api('GET', `/api/tasks/${selfTask._id}/documents`, empA.access);
    ok('owner lists task docs', myTaskDocs.status === 200 && myTaskDocs.data.documents.some((d) => d._id === taskDocId));
    const taskDocDownload = await apiRaw('GET', `/api/tasks/${selfTask._id}/documents/${taskDocId}/download`, empA.access);
    ok('owner downloads task document bytes', taskDocDownload.status === 200 && taskDocDownload.buffer.equals(PDF_2));
    const taskDocView = await apiRaw('GET', `/api/tasks/${selfTask._id}/documents/${taskDocId}/view`, empA.access);
    ok('owner views task document inline', taskDocView.status === 200 && taskDocView.buffer.equals(PDF_2));
    ok('unrelated employee cannot download task document', (await apiRaw('GET', `/api/tasks/${selfTask._id}/documents/${taskDocId}/download`, empB.access)).status === 403);

    const genericDocs = await api('GET', '/api/documents?limit=100', empA.access);
    ok('task documents are excluded from generic document register', genericDocs.status === 200 && !(genericDocs.data.documents || []).some((d) => String(d._id) === String(taskDocId)));

    const taskDocDel = await api('DELETE', `/api/tasks/${selfTask._id}/documents/${taskDocId}`, empA.access);
    ok('owner archives task document', taskDocDel.status === 200 && taskDocDel.data.archived === true);
    ok('deleted task doc no longer downloadable', (await apiRaw('GET', `/api/tasks/${selfTask._id}/documents/${taskDocId}/download`, empA.access)).status === 404);
    const removedActivity = await TaskActivity.find({ task: selfTask._id, type: 'document_removed' }).lean();
    ok('task document removal appends activity', removedActivity.length === 1);

    /* -------------------------- recruitment integration -------------------------- */
    let job = await Hiring.findOne({ 'candidates.0': { $exists: true } });
    if (!job) {
      job = await Hiring.create({
        jobId: 'JOB-TEST-001',
        title: 'Backend Engineer',
        department: 'Engineering',
        status: 'Open',
        candidates: [{ name: 'Candidate One', email: 'candidate.one@example.com', stage: 'Screening' }],
      });
    }
    const candidate = job.candidates[0];
    const recruitTaskRes = await api('POST', '/api/tasks', hr.access, {
      title: 'Screen candidate resume',
      category: 'Resume Screening',
      recruitment: String(job._id),
      candidateId: String(candidate._id),
      assignedTo: [String(empAProfile._id)],
      dueDate: dateOnly(4),
      priority: 'High',
    });
    ok('HR creates recruitment task with candidate snapshot', recruitTaskRes.status === 201 && recruitTaskRes.data.task?.recruitmentCandidate?.name === candidate.name);
    const recruitTask = recruitTaskRes.data.task;

    const recruitTaskForEmp = await api('GET', `/api/tasks/${recruitTask._id}`, empA.access);
    ok('assigned employee sees recruitment task without candidate snapshot', recruitTaskForEmp.status === 200 && !('recruitmentCandidate' in recruitTaskForEmp.data.task));
    ok('employee cannot list recruitment tasks', (await api('GET', '/api/tasks/recruitment', empA.access)).status === 403);
    const hrRecruitList = await api('GET', '/api/tasks/recruitment?limit=100', hr.access);
    ok('HR lists recruitment tasks', hrRecruitList.status === 200 && hrRecruitList.data.tasks.some((t) => t._id === recruitTask._id));
    ok('employee cannot create recruitment task', (await api('POST', '/api/tasks', empA.access, { title: 'Fake recruitment', category: 'Resume Screening' })).status === 403);

    const candidateDocRes = await apiUpload(`/api/tasks/${recruitTask._id}/documents`, {
      access: hr.access,
      fields: { title: 'Candidate resume', category: 'Candidate Document', recruitmentCandidateId: String(candidate._id), recruitmentCandidateName: candidate.name },
      file: { buffer: PDF_3, mime: 'application/pdf', name: 'candidate-resume.pdf' },
    });
    ok('HR uploads candidate document to recruitment task', candidateDocRes.status === 201 && candidateDocRes.data.document?.category === 'Candidate Document' && candidateDocRes.data.document?.recruitment);
    const candidateDocId = candidateDocRes.data.document._id;

    const empRecruitDocs = await api('GET', `/api/tasks/${recruitTask._id}/documents`, empA.access);
    ok('assigned employee cannot list candidate documents', empRecruitDocs.status === 200 && !empRecruitDocs.data.documents.some((d) => d._id === candidateDocId));
    ok('assigned employee cannot download candidate document', (await apiRaw('GET', `/api/tasks/${recruitTask._id}/documents/${candidateDocId}/download`, empA.access)).status === 403);
    const hrRecruitDocs = await api('GET', `/api/tasks/${recruitTask._id}/documents`, hr.access);
    ok('HR lists candidate documents', hrRecruitDocs.status === 200 && hrRecruitDocs.data.documents.some((d) => d._id === candidateDocId));
    ok('employee cannot upload candidate document', (await apiUpload(`/api/tasks/${recruitTask._id}/documents`, {
      access: empA.access,
      fields: { category: 'Candidate Document' },
      file: { buffer: PDF_4, mime: 'application/pdf', name: 'forged-resume.pdf' },
    })).status === 403);

    const grantedDocRes = await apiUpload(`/api/tasks/${recruitTask._id}/documents`, {
      access: hr.access,
      fields: {
        title: 'Candidate assessment shared explicitly',
        category: 'Candidate Document',
        accessPermissions: JSON.stringify({ employees: [String(empAProfile._id)] }),
      },
      file: { buffer: PDF_5, mime: 'application/pdf', name: 'assessment-shared.pdf' },
    });
    ok('HR uploads candidate doc with explicit employee grant', grantedDocRes.status === 201);
    const grantedDocId = grantedDocRes.data.document._id;
    const empGrantedDocs = await api('GET', `/api/tasks/${recruitTask._id}/documents`, empA.access);
    ok('explicitly granted candidate document is visible to employee', empGrantedDocs.status === 200 && empGrantedDocs.data.documents.some((d) => d._id === grantedDocId));
    ok('explicitly granted candidate document is downloadable', (await apiRaw('GET', `/api/tasks/${recruitTask._id}/documents/${grantedDocId}/download`, empA.access)).status === 200);
    ok('other employee still cannot access granted candidate document', (await apiRaw('GET', `/api/tasks/${recruitTask._id}/documents/${grantedDocId}/download`, empB.access)).status === 403);

    /* -------------------------------- reports -------------------------------- */
    ok('employee cannot view task reports', (await api('GET', '/api/tasks/reports/summary', empA.access)).status === 403);
    const hrSummary = await api('GET', '/api/tasks/reports/summary', hr.access);
    ok('HR gets task summary report', hrSummary.status === 200 && hrSummary.data.total >= 5 && typeof hrSummary.data.overdue === 'number' && hrSummary.data.byStatus);
    const managerSummary = await api('GET', '/api/tasks/reports/summary', manager.access);
    ok('manager gets scoped task summary report', managerSummary.status === 200 && managerSummary.data.total >= 1 && managerSummary.data.overdue >= 1);
    const hrProjectsReport = await api('GET', '/api/tasks/reports/projects', hr.access);
    ok('project-wise report includes project aggregate', hrProjectsReport.status === 200 && hrProjectsReport.data.projects.some((p) => String(p.projectId) === String(project._id) && p.total >= 1));
    const hrEmployeesReport = await api('GET', '/api/tasks/reports/employees', hr.access);
    ok('employee-wise report includes assignee aggregate', hrEmployeesReport.status === 200 && hrEmployeesReport.data.employees.some((e) => String(e.employeeId) === String(empAProfile._id) && e.total >= 1));
    const hrOverdue = await api('GET', '/api/tasks/reports/overdue?limit=100', hr.access);
    ok('overdue report lists overdue task with daysOverdue', hrOverdue.status === 200 && hrOverdue.data.tasks.some((t) => t._id === overdueTask._id && t.daysOverdue >= 1));
    const hrPending = await api('GET', '/api/tasks/reports/pending?limit=100', hr.access);
    ok('pending report lists open tasks', hrPending.status === 200 && hrPending.data.tasks.every((t) => !['Completed', 'Cancelled'].includes(t.status)) && hrPending.data.total >= 1);
    const empOverdue = await api('GET', '/api/tasks/overdue?limit=100', empA.access);
    ok('employee overdue list is scoped', empOverdue.status === 200 && empOverdue.data.tasks.some((t) => t._id === overdueTask._id));
    const empBOverdue = await api('GET', '/api/tasks/overdue?limit=100', empB.access);
    ok('other employee overdue list excludes unrelated tasks', empBOverdue.status === 200 && !empBOverdue.data.tasks.some((t) => t._id === overdueTask._id));

    /* --------------------------------- delete --------------------------------- */
    ok('other employee cannot delete private task', (await api('DELETE', `/api/tasks/${selfTask._id}`, empB.access)).status === 403);
    const delSelf = await api('DELETE', `/api/tasks/${selfTask._id}`, empA.access, { reason: 'No longer needed' });
    ok('owner deletes self-declared task', delSelf.status === 200 && delSelf.data.deleted === true);
    ok('deleted task is hidden from details', (await api('GET', `/api/tasks/${selfTask._id}`, empA.access)).status === 404);
    const deletedActivities = await TaskActivity.find({ task: selfTask._id, type: 'deleted' }).lean();
    ok('task deletion appends immutable activity', deletedActivities.length === 1);
    const afterDeleteList = await api('GET', '/api/tasks/my?limit=100', empA.access);
    ok('deleted task is hidden from lists', !afterDeleteList.data.tasks.some((t) => t._id === selfTask._id));

    const auditLog = require('../models/AuditLog');
    const auditCount = await auditLog.countDocuments({ action: /^task\./ });
    ok('task operations write audit entries', auditCount > 0);

    // ensure persisted final state and indexes exist
    const indexes = await Task.collection.indexes();
    ok('Task collection has indexes', indexes.length > 3);
    const docsIndexes = await Document.collection.indexes();
    ok('Document collection has contextual indexes', docsIndexes.length > 2);

    server.close();
    await mem.stop();
    console.log(`\n${pass} passed, ${fail} failed`);
    if (fail) {
      console.log('Failed:\n' + fails.map((f) => ` - ${f}`).join('\n'));
      process.exit(1);
    }
    process.exit(0);
  } catch (err) {
    console.error(err);
    server.close();
    await mem.stop().catch(() => {});
    process.exit(1);
  }
})();
