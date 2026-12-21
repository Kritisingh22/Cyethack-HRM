const express = require('express');
const ctrl = require('../controllers/documentController');
const authenticate = require('../middleware/authenticate');
const { requirePermission, requireRole } = require('../middleware/authorize');
const { upload } = require('../middleware/upload');
const { uploadLimiter } = require('../middleware/rateLimiter');

const router = express.Router();
router.use(authenticate);
router.get('/', ctrl.list);                                      // own + shared (scoped)
router.get('/employee-options', ctrl.employeeOptions);
router.post('/', uploadLimiter, upload.single('file'), ctrl.upload); // any user may upload their own (controller scopes)
router.get('/reference/:referenceId/download', ctrl.downloadByReference); // download by public reference (DOC-YYYY-NNNNNN)
router.post('/storage/r2-diagnostic', requireRole('ADMIN', 'SUPER_ADMIN'), requirePermission('documents:write'), ctrl.r2Diagnostic); // protected admin storage probe
router.get('/:id/view', ctrl.view);                             // short-lived presigned inline URL (R2)
router.get('/:id/url', ctrl.signedUrl);                         // alias of /view
router.get('/:id/download', ctrl.download);                     // object-level access check; stream or ?redirect=1
router.put('/:id/verify', requirePermission('documents:write'), ctrl.verify);
router.delete('/:id', ctrl.remove);
module.exports = router;
