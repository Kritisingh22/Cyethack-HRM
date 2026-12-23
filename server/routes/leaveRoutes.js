const express = require('express');
const ctrl = require('../controllers/leaveController');
const authenticate = require('../middleware/authenticate');
const { requirePermission } = require('../middleware/authorize');
const { createUploader } = require('../middleware/upload');

const router = express.Router();
router.use(authenticate);

const leaveAttachmentUpload = createUploader({
  maxMb: 10,
  allowed: new Set([
    'application/pdf',
    'image/jpeg',
    'image/png',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ]),
});

router.get('/', ctrl.list);                         // scoped: own / team+assigned / all (Admin)
router.get('/my', ctrl.my);                         // caller's own requests
router.get('/balance', ctrl.balance);               // caller's own balance
router.get('/calendar', ctrl.calendar);             // calendar view aggregated by date
router.get('/approvals', ctrl.approvals);           // strict selected-approver queue/history
router.get('/stats', ctrl.stats);                   // database-derived statistics
router.get('/eligible-approvers', ctrl.approvers);  // canonical: eligible individual approvers for caller
router.get('/approvers', ctrl.approvers);           // backward-compatible alias
router.post('/', ctrl.create);                      // submit a new Pending request
router.put('/:id', ctrl.update);                    // approve/reject/cancel (checked in controller)
router.post('/:id/approve', ctrl.approve);          // explicit decision aliases
router.post('/:id/reject', ctrl.reject);
router.post('/:id/cancel', ctrl.cancel);
router.post('/:id/attachment', leaveAttachmentUpload.single('file'), ctrl.uploadAttachment);
router.get('/:id/attachment', ctrl.downloadAttachment);
router.get('/:id', ctrl.getOne);                    // request details
router.delete('/:id', requirePermission('leaves:write'), ctrl.remove);

module.exports = router;
