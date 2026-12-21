/* Multipart handling for the generic Files register.
 *
 * Fixed guardrails for this endpoint: one file in the "file" field, maximum
 * 10 MB, and only PDF, JPG/JPEG, PNG, DOCX and XLSX. The shared createUploader
 * keeps files in memory, checks the MIME allowlist + extension agreement and
 * the controller additionally checks the magic bytes before storing.
 */
'use strict';

const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { createUploader } = require('./upload');

const MAX_FILE_MB = 10;
const ALLOWED_FILE_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const uploader = createUploader({
  maxMb: MAX_FILE_MB,
  allowed: ALLOWED_FILE_MIME_TYPES,
});
const uploadSingleFile = uploader.single('file');

/** Wrap multer so this endpoint reports its own clear 400/413 errors. */
function handleFileUpload(req, res, next) {
  uploadSingleFile(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(413, `File is too large. Maximum size is ${MAX_FILE_MB} MB.`));
      }
      if (error.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(ApiError.badRequest('Upload one file in the "file" field.'));
      }
      return next(ApiError.badRequest('The upload was rejected. Please check the file and try again.'));
    }
    return next(error);
  });
}

module.exports = {
  MAX_FILE_MB,
  ALLOWED_FILE_MIME_TYPES,
  handleFileUpload,
};
