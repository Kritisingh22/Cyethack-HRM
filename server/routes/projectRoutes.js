const express = require('express');
const ctrl = require('../controllers/projectController');
const authenticate = require('../middleware/authenticate');
const { requirePermission } = require('../middleware/authorize');
const { upload } = require('../middleware/upload');
const { uploadLimiter } = require('../middleware/rateLimiter');

const router = express.Router();
router.use(authenticate);

router.get('/', ctrl.list);                                      // scoped projects
router.post('/', requirePermission('projects:write'), ctrl.create);
router.get('/:id/documents', ctrl.listDocuments);
router.post('/:id/documents', uploadLimiter, upload.single('file'), ctrl.uploadDocument);
router.get('/:id/documents/:documentId/download', ctrl.downloadDocument);
router.get('/:id/documents/:documentId/view', ctrl.viewDocument);
router.delete('/:id/documents/:documentId', ctrl.deleteDocument);
router.get('/:id', ctrl.getOne);                                 // object-level access
router.put('/:id', requirePermission('projects:write'), ctrl.update);
router.patch('/:id', requirePermission('projects:write'), ctrl.update);
router.delete('/:id', requirePermission('projects:write'), ctrl.remove);
router.put('/:id/tasks/:taskId', ctrl.updateTaskStatus);        // legacy embedded task status

module.exports = router;
