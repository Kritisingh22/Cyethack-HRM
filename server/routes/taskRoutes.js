const express = require('express');
const ctrl = require('../controllers/taskController');
const authenticate = require('../middleware/authenticate');
const { requirePermission, requireAnyPermission } = require('../middleware/authorize');
const { upload } = require('../middleware/upload');
const { uploadLimiter } = require('../middleware/rateLimiter');

const router = express.Router();
router.use(authenticate);

const canReadTasks = requireAnyPermission(
  'tasks:read',
  'tasks:read_own',
  'tasks:write',
  'tasks:write_own',
);
const canWriteTasks = requireAnyPermission('tasks:write', 'tasks:write_own');

/* Static routes must be declared before /:id. */
router.get('/options', canReadTasks, ctrl.options);

router.get('/', canReadTasks, ctrl.list);
router.post('/', canWriteTasks, ctrl.create);

router.get('/my', canReadTasks, ctrl.listMy);
router.get('/created', canReadTasks, ctrl.listCreated);
router.get('/assigned', canReadTasks, ctrl.listAssigned);
router.get('/overdue', canReadTasks, ctrl.listOverdue);
router.get('/pending', canReadTasks, ctrl.listPending);
router.get('/recruitment', canReadTasks, ctrl.listRecruitment);
router.get('/project/:projectId', canReadTasks, ctrl.listProjectTasks);

/* Reports (role-scoped inside the controller). */
router.get('/reports', requirePermission('tasks:report'), ctrl.reportSummary);
router.get('/reports/summary', requirePermission('tasks:report'), ctrl.reportSummary);
router.get('/reports/projects', requirePermission('tasks:report'), ctrl.reportProjects);
router.get('/reports/employees', requirePermission('tasks:report'), ctrl.reportEmployees);
router.get('/reports/overdue', requirePermission('tasks:report'), ctrl.reportOverdue);
router.get('/reports/pending', requirePermission('tasks:report'), ctrl.reportPending);
router.get('/summary', requirePermission('tasks:report'), ctrl.reportSummary);

/* Task detail + mutations. */
router.get('/:id', canReadTasks, ctrl.getOne);
router.patch('/:id', canWriteTasks, ctrl.update);
router.put('/:id', canWriteTasks, ctrl.update);
router.delete('/:id', requireAnyPermission('tasks:write', 'tasks:write_own', 'tasks:delete'), ctrl.remove);
router.post('/:id/assign', requirePermission('tasks:assign'), ctrl.assign);
router.post('/:id/progress', canWriteTasks, ctrl.updateProgress);
router.post('/:id/status', canWriteTasks, ctrl.updateStatus);
router.post('/:id/comments', canWriteTasks, ctrl.addComment);
router.get('/:id/comments', canReadTasks, ctrl.listComments);
router.get('/:id/activity', canReadTasks, ctrl.listActivity);
router.get('/:id/history', canReadTasks, ctrl.listActivity);
router.post('/:id/deadline-decision', canWriteTasks, ctrl.decideDeadline);
router.post('/:id/deadline-proposal', canWriteTasks, ctrl.update);
router.patch('/:id/deadline-proposal', canWriteTasks, ctrl.update);

/* Two-step assignment flow */
router.post('/:id/lead-assign', requirePermission('tasks:assign'), ctrl.leadAssign);
router.patch('/:id/assignees', requirePermission('tasks:assign'), ctrl.updateAssignees);
router.get('/:id/lead', ctrl.leadTasks);

/* Task documents (validated + authorised in the controller). */
router.get('/:id/documents', canReadTasks, ctrl.listDocuments);
router.post('/:id/documents', uploadLimiter, upload.single('file'), ctrl.uploadDocument);
router.get('/:id/documents/:documentId', canReadTasks, ctrl.getDocument);
router.get('/:id/documents/:documentId/download', canReadTasks, ctrl.downloadDocument);
router.get('/:id/documents/:documentId/view', canReadTasks, ctrl.viewDocument);
router.delete('/:id/documents/:documentId', canWriteTasks, ctrl.deleteDocument);

module.exports = router;
