/* Generic file storage routes — every endpoint requires a valid login. */
'use strict';

const express = require('express');
const ctrl = require('../controllers/fileController');
const authenticate = require('../middleware/authenticate');
const { handleFileUpload } = require('../middleware/fileUpload');
const { uploadLimiter } = require('../middleware/rateLimiter');

const router = express.Router();
router.use(authenticate);

router.get('/', ctrl.list);
router.post('/', uploadLimiter, handleFileUpload, ctrl.upload);
router.get('/:id/open-link', ctrl.openLink);
router.get('/:id/download-link', ctrl.downloadLink);
router.delete('/:id', ctrl.remove);

module.exports = router;
