/* Payslip Archive Service — durable payslip PDF archiving in object storage.
 *
 * 1. Generate the PDF from the real payroll record
 * 2. Store the bytes in the configured storage provider (R2 in production)
 * 3. Save the metadata in MongoDB only after the upload is verified
 * 4. Compensate (remove the new object) if metadata persistence fails
 * 5. Keep archive status/retry operations safe for missing or failed objects
 */
'use strict';

const crypto = require('crypto');
const { buildPayslipPdf, payslipFilename } = require('./payslipPdf');
const { putObject, createObjectKey, objectExists, removeObject } = require('./storage');
const Document = require('../models/Document');
const Payroll = require('../models/Payroll');
const SalaryStructure = require('../models/SalaryStructure');
const ApiError = require('../utils/ApiError');
const cfg = require('../config/env');
const redactSensitive = require('../utils/redactSensitive');

/* ---------- Status constants ---------- */
const STORAGE_STATUS = {
  GENERATED: 'generated',
  DOWNLOAD_READY: 'download_ready',
  SERVER_SAVED: 'server_saved',
  FAILED: 'failed',
};

/* ---------- Helper functions ---------- */

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function logArchiveError(event, details = {}) {
  console.error(JSON.stringify({
    level: 'error',
    event,
    requestId: details.requestId,
    documentId: details.documentId,
    payrollId: details.payrollId,
    operation: details.operation,
    errorName: details.errorName || 'Error',
    errorMessage: redactSensitive(details.errorMessage),
  }));
}

async function getPayslipWithDetails(payrollId) {
  const slip = await Payroll.findById(payrollId)
    .populate('employee', 'employeeId fullName department designation employmentType location joiningDate bankName accountNumber')
    .populate('salaryStructure');

  if (!slip) throw ApiError.notFound('Payslip not found.');
  if (!slip.employee) throw new ApiError(404, 'Employee not found for payslip.');

  // Try to get salary structure if not linked
  if (!slip.salaryStructure && slip.employee) {
    slip.salaryStructure = await SalaryStructure.findOne({
      employee: slip.employee._id,
      isActive: true,
    }).sort({ effectiveFrom: -1 });
  }

  return slip;
}

/** Generate PDF bytes from the authorized payroll record. */
async function generatePayslipBytes(payrollId) {
  const slip = await getPayslipWithDetails(payrollId);
  const companyProfile = {
    name: cfg.COMPANY_NAME,
    address: cfg.COMPANY_ADDRESS,
    email: cfg.COMPANY_EMAIL,
    phone: cfg.COMPANY_PHONE,
    website: cfg.COMPANY_WEBSITE,
  };

  const bytes = await buildPayslipPdf({
    payroll: slip,
    employee: slip.employee,
    salaryStructure: slip.salaryStructure,
    company: companyProfile,
    currency: cfg.PAYROLL_CURRENCY,
  });

  const filename = payslipFilename(slip.employee.employeeId, slip.period);
  return { bytes, filename, slip };
}

/** Active archive record for this payroll (used for idempotent archiving). */
async function findExistingArchive(payrollId) {
  return Document.findOne({
    relatedModel: 'Payroll',
    relatedId: payrollId,
    uploadStatus: 'active',
  }).select('_id uploadStatus storageProvider storageKey checksum size originalName createdAt updatedAt relatedModel relatedId employee owner type category');
}

/** Latest non-deleted archive record, including records flagged missing. */
async function findArchiveRecord(payrollId) {
  return Document.findOne({
    relatedModel: 'Payroll',
    relatedId: payrollId,
    uploadStatus: { $ne: 'deleted' },
  }).sort({ createdAt: -1 });
}

/**
 * Save or update document metadata in MongoDB.
 * Never passes `_id` inside a `$set` update, and stores the actual object key
 * and byte size returned by the storage provider.
 */
async function upsertDocumentMetadata({
  payrollId,
  employeeId,
  filename,
  storageProvider,
  storageKey,
  fileKey,
  checksum,
  size,
  fileSize,
  uploadStatus,
  uploadedBy,
  uploaderRole,
  existingDoc = null,
}) {
  const key = storageKey || fileKey;
  const byteSize = size !== undefined ? size : fileSize;
  if (!key) throw new ApiError(500, 'Document storage did not return an object key.');

  const mapUploadStatus = (status) => {
    if (status === 'failed' || status === 'missing') return 'missing';
    if (status === 'server_saved' || status === 'generated' || status === 'download_ready') return 'active';
    if (status === 'deleted') return 'deleted';
    return 'active';
  };

  const fields = {
    title: filename,
    employee: employeeId,
    owner: employeeId,
    scope: 'personal',
    type: 'Payslip',
    category: 'payslip',
    storageKey: key,
    originalName: filename,
    mimeType: 'application/pdf',
    fileExtension: 'pdf',
    size: byteSize,
    storageProvider,
    checksum,
    uploadStatus: mapUploadStatus(uploadStatus),
    uploadedBy,
    uploaderRole: uploaderRole || 'system',
    visibility: 'private',
    retention: 'retain',
    relatedModel: 'Payroll',
    relatedId: payrollId,
  };

  if (existingDoc) {
    const docId = existingDoc._id;
    const updated = await Document.findByIdAndUpdate(
      docId,
      { $set: fields },
      { new: true, runValidators: true },
    );
    if (!updated) throw new ApiError(500, 'Payslip archive metadata could not be updated.');
    return { existing: true, documentId: docId };
  }

  const docId = new Document()._id;
  const created = await Document.create({ _id: docId, ...fields });
  return { existing: false, documentId: created._id };
}

async function removeStoredObjectBestEffort({ provider, key, documentId, payrollId, operation }) {
  if (!key) return;
  try {
    await removeObject({ provider, key });
  } catch (error) {
    logArchiveError('payslip_archive.old_object_cleanup_failed', {
      documentId: documentId != null ? String(documentId) : undefined,
      payrollId: payrollId != null ? String(payrollId) : undefined,
      operation,
      errorName: error && error.name,
      errorMessage: error && error.message,
    });
  }
}

async function storePdfObject({ key, buffer, filename, slip, payrollId, checksum }) {
  try {
    return await putObject({
      key,
      buffer,
      contentType: 'application/pdf',
      originalName: filename,
      appProperties: {
        documentType: 'payslip',
        employeeId: slip.employee.employeeId,
        period: slip.period,
        payrollId: String(payrollId),
        generatedAt: new Date().toISOString(),
        checksum,
      },
    });
  } catch (error) {
    logArchiveError('payslip_archive.storage_failed', {
      payrollId: String(payrollId),
      operation: 'putObject',
      errorName: error && error.name,
      errorMessage: error && error.message,
    });
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, 'Document storage is unavailable. Please try again.');
  }
}

/**
 * Main archive function - generates the PDF, stores it, and records metadata.
 * If metadata persistence fails the newly stored object is removed.
 */
async function archivePayslip(payrollId, userId, userRole, options = {}) {
  const { forceRegenerate = false } = options;

  const { bytes, filename, slip } = await generatePayslipBytes(payrollId);
  const buffer = Buffer.from(bytes);
  const checksum = sha256(buffer);
  const employeeId = slip.employee._id;
  const storageKey = createObjectKey(`hrm/payslips/${slip.employee.employeeId}`);

  let existingDoc = await findExistingArchive(payrollId);
  if (existingDoc && !forceRegenerate) {
    // Confirm the archived object still exists; if it vanished, repair the
    // same metadata record instead of reporting a healthy archive.
    let exists = false;
    try {
      exists = await objectExists({ provider: existingDoc.storageProvider, key: existingDoc.storageKey });
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 503) throw error;
      throw new ApiError(502, 'Document storage is unavailable. Please try again.');
    }
    if (exists) {
      return {
        success: true,
        alreadyExists: true,
        downloadUrl: `/api/payroll/${payrollId}/download`,
        driveUrl: null,
        driveFileId: null,
        status: existingDoc.uploadStatus,
        storageProvider: existingDoc.storageProvider,
        documentId: existingDoc._id,
      };
    }
    // Object is missing: regenerate and update this record below.
  }

  const storageResult = await storePdfObject({
    key: storageKey,
    buffer,
    filename,
    slip,
    payrollId,
    checksum,
  });

  let metadataResult;
  try {
    metadataResult = await upsertDocumentMetadata({
      payrollId: slip._id,
      employeeId,
      filename,
      storageProvider: storageResult.provider,
      storageKey: storageResult.key,
      checksum,
      size: buffer.length,
      uploadStatus: 'server_saved',
      uploadedBy: userId,
      uploaderRole: userRole || 'system',
      existingDoc,
    });
  } catch (error) {
    await removeStoredObjectBestEffort({
      provider: storageResult.provider,
      key: storageResult.key,
      payrollId,
      operation: 'metadata_write_compensation',
    });

    if (error && error.code === 11000) {
      // A concurrent request archived the same payslip first. Remove our
      // duplicate object and return the winner if it is readable.
      const winner = await findExistingArchive(payrollId);
      if (winner) {
        return {
          success: true,
          alreadyExists: true,
          downloadUrl: `/api/payroll/${payrollId}/download`,
          driveUrl: null,
          driveFileId: null,
          status: winner.uploadStatus,
          storageProvider: winner.storageProvider,
          documentId: winner._id,
        };
      }
      throw ApiError.conflict('This payslip is already archived.');
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError(500, 'Payslip archive metadata could not be saved. Please try again.');
  }

  // Once the new metadata is committed, clean up the replaced object.
  if (existingDoc && existingDoc.storageKey && existingDoc.storageKey !== storageResult.key) {
    await removeStoredObjectBestEffort({
      provider: existingDoc.storageProvider,
      key: existingDoc.storageKey,
      documentId: metadataResult.documentId,
      payrollId,
      operation: 'replace_old_object',
    });
  }

  return {
    success: true,
    downloadUrl: `/api/payroll/${payrollId}/download`,
    driveUrl: null,
    driveFileId: null,
    storageProvider: storageResult.provider,
    status: 'server_saved',
    documentId: metadataResult.documentId,
    alreadyExists: false,
  };
}

/** Get archive status for a payslip without exposing storage internals. */
async function getArchiveStatus(payrollId) {
  const doc = await findArchiveRecord(payrollId);
  if (!doc) return { archived: false };

  const missing = doc.uploadStatus === 'missing';
  return {
    archived: true,
    downloadAvailable: doc.uploadStatus === 'active',
    documentId: String(doc._id),
    uploadStatus: doc.uploadStatus,
    storageProvider: doc.storageProvider,
    fileSize: doc.size,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    uploadError: missing ? 'The stored payslip file is missing.' : null,
  };
}

/**
 * Retry/repair a payslip archive by regenerating the PDF from the payroll
 * record (never by copying a missing/unknown old object), storing it under a
 * new key, and atomically repointing the metadata.
 */
async function retryR2Upload(payrollId, userId, userRole) {
  const doc = await findArchiveRecord(payrollId);
  if (!doc) throw ApiError.notFound('No archive found for this payslip.');

  const { bytes, filename, slip } = await generatePayslipBytes(payrollId);
  const buffer = Buffer.from(bytes);
  const checksum = sha256(buffer);
  const employeeId = slip.employee._id;
  const storageKey = createObjectKey(`hrm/payslips/${slip.employee.employeeId}`);

  const storageResult = await storePdfObject({
    key: storageKey,
    buffer,
    filename,
    slip,
    payrollId,
    checksum,
  });

  try {
    await upsertDocumentMetadata({
      payrollId: slip._id,
      employeeId,
      filename,
      storageProvider: storageResult.provider,
      storageKey: storageResult.key,
      checksum,
      size: buffer.length,
      uploadStatus: 'server_saved',
      uploadedBy: userId,
      uploaderRole: 'system',
      existingDoc: doc,
    });
  } catch (error) {
    await removeStoredObjectBestEffort({
      provider: storageResult.provider,
      key: storageResult.key,
      documentId: doc._id,
      payrollId,
      operation: 'retry_metadata_compensation',
    });
    if (error instanceof ApiError) throw error;
    throw new ApiError(500, 'Payslip archive metadata could not be updated. Please try again.');
  }

  if (doc.storageKey && doc.storageKey !== storageResult.key) {
    await removeStoredObjectBestEffort({
      provider: doc.storageProvider,
      key: doc.storageKey,
      documentId: doc._id,
      payrollId,
      operation: 'retry_old_object_cleanup',
    });
  }

  return {
    success: true,
    documentId: String(doc._id),
    storageProvider: storageResult.provider,
    status: 'active',
  };
}

/** Get existing archive document */
async function getArchiveDocument(payrollId) {
  return findArchiveRecord(payrollId);
}

module.exports = {
  STORAGE_STATUS,
  archivePayslip,
  getArchiveStatus,
  retryR2Upload,
  getArchiveDocument,
  generatePayslipBytes,
  findExistingArchive,
  upsertDocumentMetadata,
};
