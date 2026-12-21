const express = require('express');
const ctrl = require('../controllers/certificationController');
const authenticate = require('../middleware/authenticate');
const { requirePermission } = require('../middleware/authorize');
const { createUploader } = require('../middleware/upload');

const router = express.Router();
router.use(authenticate);

const upload = createUploader({
  maxMb: 10,
  allowed: new Set(['application/pdf', 'image/jpeg', 'image/png']),
});

router.get('/', ctrl.list);
router.get('/:id', ctrl.getOne);
router.post('/', requirePermission('certifications:write'), ctrl.create);
router.put('/:id', requirePermission('certifications:write'), ctrl.update);
router.delete('/:id', requirePermission('certifications:delete'), ctrl.delete);
router.post('/:id/file', upload.single('file'), ctrl.uploadCertificateFile);
router.get('/:id/download', ctrl.download);

module.exports = router;