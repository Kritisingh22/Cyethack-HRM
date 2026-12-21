/* Shared, reliable document byte streaming.
 *
 * Controllers must resolve the storage stream BEFORE writing any response
 * headers. If storage fails, the client gets a JSON error (404 for a missing
 * object, 502 for any other storage failure) instead of a 200 with a broken
 * body. Once streaming starts, a mid-stream error is logged and the response
 * is torn down by stream.pipeline.
 */
'use strict';

const stream = require('stream');
const ApiError = require('./ApiError');
const { contentDisposition } = require('./contentDisposition');
const redactSensitive = require('./redactSensitive');

function logStorageFailure(req, doc, error) {
  console.error(JSON.stringify({
    level: 'error',
    event: 'document.storage.failed',
    documentId: doc && doc._id ? String(doc._id) : undefined,
    requestId: req && req.requestId,
    errorName: error && error.name ? error.name : 'Error',
    errorMessage: redactSensitive(error && error.message),
  }));
}

async function markMissing(doc) {
  if (!doc) return;
  // Certifications/training records do not have an archive-status field;
  // leaving those schemas untouched avoids attaching unknown paths.
  if (!doc.schema || !doc.schema.path('uploadStatus')) return;
  if (doc.uploadStatus === 'missing') return;
  doc.uploadStatus = 'missing';
  await doc.save().catch((error) => {
    console.error(JSON.stringify({
      level: 'error',
      event: 'document.missing_status_save_failed',
      documentId: doc && doc._id ? String(doc._id) : undefined,
      errorName: error && error.name ? error.name : 'Error',
      errorMessage: redactSensitive(error && error.message),
    }));
  });
}

/** Resolve a readable stream, translating storage failures into API errors. */
async function resolveDocumentStream({ getObjectStream, provider, key, doc, req }) {
  try {
    return await getObjectStream({ provider, key });
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      await markMissing(doc);
      throw ApiError.notFound('The file is no longer available in storage.');
    }
    logStorageFailure(req, doc, error);
    throw new ApiError(502, 'Document storage is unavailable. Please try again.');
  }
}

/** Check object existence without ever leaking storage internals. */
async function requireStoredObject({ objectExists, provider, key, doc, req }) {
  let exists;
  try {
    exists = await objectExists({ provider, key });
  } catch (error) {
    logStorageFailure(req, doc, error);
    throw new ApiError(502, 'Document storage is unavailable. Please try again.');
  }
  if (!exists) {
    await markMissing(doc);
    throw ApiError.notFound('The file is no longer available in storage.');
  }
}

/**
 * Write the file headers and pipe the storage stream to the response.
 *
 * Content-Length comes from storage metadata, never from MongoDB. If the
 * provider does not expose a length, no Content-Length header is sent.
 */
function sendDocumentStream(req, res, doc, result, { attachment }) {
  res.setHeader('Content-Type', doc.mimeType || result.contentType || 'application/octet-stream');

  const contentLength = Number(result.contentLength);
  if (Number.isFinite(contentLength) && contentLength >= 0) {
    res.setHeader('Content-Length', String(contentLength));
  }

  res.setHeader('Content-Disposition', contentDisposition(doc.originalName, attachment));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  stream.pipeline(result.stream, res, (error) => {
    if (!error) return;
    // The browser closing a tab/aborting a download is not a server error.
    if (error.code === 'ERR_STREAM_PREMATURE_CLOSE') return;
    console.error(JSON.stringify({
      level: 'error',
      event: 'document.stream.failed',
      documentId: doc && doc._id ? String(doc._id) : undefined,
      requestId: req && req.requestId,
      errorName: error.name || 'Error',
      errorMessage: redactSensitive(error.message),
    }));
  });
}

module.exports = {
  resolveDocumentStream,
  requireStoredObject,
  sendDocumentStream,
};
