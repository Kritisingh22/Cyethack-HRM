'use strict';
const mongoose = require('mongoose');
const Certification = require('../models/Certification');
const Employee = require('../models/Employee');
const { putObject, createObjectKey, getObjectStream, removeObject } = require('../services/storage');
const { resolveDocumentStream, sendDocumentStream } = require('../utils/documentStream');
const { bytesMatchDeclared } = require('../middleware/upload');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { logAudit } = require('../utils/audit');
const { userHasPermission } = require('../utils/permissions');
const { teamEmployeeIds } = require('../utils/teamScope');
const redactSensitive = require('../utils/redactSensitive');

async function myEmployeeId(user) {
  const me = await Employee.findOne({
    $or: [{ user: user._id }, { employeeId: user.employeeId }],
  }).select('_id');
  return me ? String(me._id) : null;
}

function employeeIdOf(cert) {
  const emp = cert && cert.employee;
  if (!emp) return null;
  if (mongoose.isValidObjectId(emp)) return String(emp);
  return emp._id ? String(emp._id) : null;
}

/**
 * Object-level access for a certification. Works whether `employee` is a raw
 * ObjectId or a populated document, and never trusts an unpopulated path for
 * the employee-owner check.
 */
async function canAccessCertification(user, cert) {
  if (!user || !cert) return false;
  if (['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return true;
  const employeeId = employeeIdOf(cert);
  if (!employeeId) return false;

  if (user.role === 'EMPLOYEE') {
    const meId = await myEmployeeId(user);
    return !!meId && meId === employeeId;
  }
  if (user.role === 'HR' || user.role === 'MANAGER') {
    const ids = await teamEmployeeIds(user);
    return ids.some((id) => String(id) === employeeId);
  }
  return false;
}

async function canManageCertificationForEmployee(user, employeeId) {
  if (!user || !employeeId) return false;
  if (['ADMIN', 'SUPER_ADMIN'].includes(user.role)) return true;
  if (user.role === 'EMPLOYEE') {
    const meId = await myEmployeeId(user);
    return !!meId && meId === String(employeeId);
  }
  if (user.role === 'HR' || user.role === 'MANAGER') {
    const ids = await teamEmployeeIds(user);
    return ids.some((id) => String(id) === String(employeeId));
  }
  return false;
}

exports.list = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'certifications:read')) {
    throw ApiError.forbidden('You do not have permission to view certifications.');
  }

  const { employeeId } = req.query;
  const filter = {};

  if (employeeId) {
    if (!mongoose.isValidObjectId(employeeId)) {
      throw ApiError.badRequest('Invalid employee id.');
    }
    if (!(await canManageCertificationForEmployee(req.user, employeeId))) {
      throw ApiError.forbidden('You do not have permission to view certifications for this employee.');
    }
    filter.employee = employeeId;
  } else if (req.user.role === 'EMPLOYEE') {
    const meId = await myEmployeeId(req.user);
    // No linked employee record means no visible certifications.
    filter.employee = meId ? meId : { $in: [] };
  } else if (req.user.role === 'MANAGER' || req.user.role === 'HR') {
    const ids = await teamEmployeeIds(req.user);
    filter.employee = { $in: ids };
  }

  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const [certifications, total] = await Promise.all([
    Certification.find(filter)
      .populate('employee', 'employeeId fullName department designation')
      .sort({ issueDate: -1 })
      .skip(skip)
      .limit(limit),
    Certification.countDocuments(filter),
  ]);

  res.json({ certifications, total, page, pages: Math.ceil(total / limit) });
});

exports.getOne = catchAsync(async (req, res) => {
  const cert = await Certification.findById(req.params.id)
    .populate('employee', 'employeeId fullName department designation');

  if (!cert) throw ApiError.notFound('Certification not found.');

  if (!(await canAccessCertification(req.user, cert))) {
    throw ApiError.forbidden('You do not have permission to view this certification.');
  }

  res.json({ certification: cert });
});

exports.create = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'certifications:write')) {
    throw ApiError.forbidden('You do not have permission to add certifications.');
  }

  const { employeeId, name, issuer, issueDate, expiryDate, credentialId, credentialUrl } = req.body;

  if (!employeeId || !name || !issueDate) {
    throw ApiError.badRequest('employeeId, name, and issueDate are required.');
  }
  if (!mongoose.isValidObjectId(employeeId)) {
    throw ApiError.badRequest('Invalid employeeId.');
  }

  const employee = await Employee.findById(employeeId).select('_id employeeId');
  if (!employee) throw ApiError.notFound('Employee not found.');

  if (!(await canManageCertificationForEmployee(req.user, employeeId))) {
    throw ApiError.forbidden('You do not have permission to add a certification for this employee.');
  }

  // Storage keys are only ever assigned by the authenticated upload endpoint.
  const cert = await Certification.create({
    employee: employee._id,
    name,
    issuer,
    issueDate,
    expiryDate,
    credentialId,
    credentialUrl,
  });

  logAudit(req, {
    action: 'certification.create',
    targetType: 'Certification',
    targetId: cert._id,
    description: `Added certification ${cert.name} for employee ${employee.employeeId}`,
  });

  res.status(201).json({ certification: cert });
});

exports.update = catchAsync(async (req, res) => {
  const cert = await Certification.findById(req.params.id);
  if (!cert) throw ApiError.notFound('Certification not found.');

  if (!(await canAccessCertification(req.user, cert)) || !userHasPermission(req.user, 'certifications:write')) {
    throw ApiError.forbidden('You do not have permission to update this certification.');
  }

  const { name, issuer, issueDate, expiryDate, credentialId, credentialUrl } = req.body;

  if (name !== undefined) cert.name = name;
  if (issuer !== undefined) cert.issuer = issuer;
  if (issueDate !== undefined) cert.issueDate = issueDate;
  if (expiryDate !== undefined) cert.expiryDate = expiryDate;
  if (credentialId !== undefined) cert.credentialId = credentialId;
  if (credentialUrl !== undefined) cert.credentialUrl = credentialUrl;
  // certificateFileKey is intentionally not accepted from request bodies.

  await cert.save();

  const employeeId = employeeIdOf(cert);
  logAudit(req, {
    action: 'certification.update',
    targetType: 'Certification',
    targetId: cert._id,
    description: `Updated certification ${cert.name} for employee ${employeeId}`,
  });

  res.json({ certification: cert });
});

exports.delete = catchAsync(async (req, res) => {
  const cert = await Certification.findById(req.params.id);
  if (!cert) throw ApiError.notFound('Certification not found.');

  if (!(await canAccessCertification(req.user, cert)) || !userHasPermission(req.user, 'certifications:delete')) {
    throw ApiError.forbidden('You do not have permission to delete this certification.');
  }

  let storageRemoved = false;
  if (cert.certificateFileKey) {
    try {
      const r = await removeObject({
        provider: cert.storageProvider || 'local',
        key: cert.certificateFileKey,
      });
      storageRemoved = r.removed || r.mode === 'absent';
    } catch (e) {
      console.error(JSON.stringify({
        level: 'error',
        event: 'certification.delete.storage_failed',
        certificationId: String(cert._id),
        requestId: req.requestId || undefined,
        errorName: e && e.name ? e.name : 'Error',
        errorMessage: redactSensitive(e && e.message),
      }));
      // Keep the metadata record intact when removal fails so the operation
      // can be retried without orphaning the file.
      throw new ApiError(502, 'Could not delete the certificate file from storage. Please try again.');
    }
  }

  const employeeId = employeeIdOf(cert);
  const certName = cert.name;
  try {
    await cert.deleteOne();
  } catch (e) {
    console.error(JSON.stringify({
      level: 'error',
      event: 'certification.delete.metadata_failed',
      certificationId: String(cert._id),
      requestId: req.requestId || undefined,
      storageRemoved,
      errorName: e && e.name ? e.name : 'Error',
      errorMessage: redactSensitive(e && e.message),
    }));
    throw new ApiError(500, 'The certification could not be removed. Please try again.');
  }

  logAudit(req, {
    action: 'certification.delete',
    targetType: 'Certification',
    targetId: cert._id,
    description: `Deleted certification ${certName} for employee ${employeeId}`,
  });

  res.json({ ok: true, storageRemoved, message: 'Certification deleted.' });
});

exports.uploadCertificateFile = catchAsync(async (req, res) => {
  const cert = await Certification.findById(req.params.id);
  if (!cert) throw ApiError.notFound('Certification not found.');

  if (!(await canAccessCertification(req.user, cert)) || !userHasPermission(req.user, 'certifications:write')) {
    throw ApiError.forbidden('You do not have permission to upload certificate file.');
  }

  const file = req.file;
  if (!file) throw ApiError.badRequest('No file uploaded.');
  if (!bytesMatchDeclared(file.mimetype, file.buffer)) {
    throw ApiError.badRequest('The file content does not match its declared type.');
  }

  const employeeId = employeeIdOf(cert);
  const put = await putObject({
    key: createObjectKey(`hrm/employees/${employeeId}`),
    buffer: file.buffer,
    contentType: file.mimetype,
    originalName: file.originalname,
    appProperties: { certificationId: String(cert._id), employeeId },
  });

  const previousKey = cert.certificateFileKey;
  const previousProvider = cert.storageProvider;
  cert.certificateFileKey = put.key;
  cert.storageProvider = put.provider;
  cert.driveFileId = put.driveFileId || undefined;
  cert.checksum = put.checksum;
  cert.certificateOriginalName = file.originalname;
  cert.certificateMimeType = file.mimetype;
  cert.certificateSize = put.size;

  try {
    await cert.save();
  } catch (e) {
    // Metadata failed to save — remove the new object so no stray upload remains.
    try {
      await removeObject({ provider: put.provider, key: put.key });
    } catch (cleanupErr) {
      console.error(JSON.stringify({
        level: 'error',
        event: 'certification.upload.compensation_failed',
        certificationId: String(cert._id),
        requestId: req.requestId || undefined,
        errorName: cleanupErr && cleanupErr.name ? cleanupErr.name : 'Error',
        errorMessage: redactSensitive(cleanupErr && cleanupErr.message),
      }));
    }
    if (e instanceof ApiError) throw e;
    if (e && e.name === 'ValidationError') {
      throw ApiError.badRequest('Certificate details are invalid.');
    }
    throw ApiError.internal('The certificate file could not be saved. Please try again.');
  }

  // Only replace/remove the previous object after the new metadata is durable.
  if (previousKey && !(previousProvider === put.provider && previousKey === put.key)) {
    try {
      await removeObject({ provider: previousProvider || 'local', key: previousKey });
    } catch (e) {
      console.error(JSON.stringify({
        level: 'error',
        event: 'certification.old_file_cleanup_failed',
        certificationId: String(cert._id),
        requestId: req.requestId || undefined,
        errorName: e && e.name ? e.name : 'Error',
        errorMessage: redactSensitive(e && e.message),
      }));
    }
  }

  res.json({ certification: cert });
});

exports.download = catchAsync(async (req, res) => {
  const cert = await Certification.findById(req.params.id);
  if (!cert) throw ApiError.notFound('Certification not found.');

  if (!(await canAccessCertification(req.user, cert))) {
    throw ApiError.forbidden('You do not have permission to download this certificate.');
  }

  if (!cert.certificateFileKey) {
    throw ApiError.notFound('No certificate file available.');
  }

  const provider = cert.storageProvider || 'local';
  const result = await resolveDocumentStream({
    getObjectStream,
    provider,
    key: cert.certificateFileKey,
    doc: cert,
    req,
  });
  sendDocumentStream(
    req,
    res,
    {
      _id: cert._id,
      mimeType: cert.certificateMimeType,
      originalName: cert.certificateOriginalName || `certificate-${String(cert._id)}`,
    },
    result,
    { attachment: req.query.inline !== '1' },
  );
});
