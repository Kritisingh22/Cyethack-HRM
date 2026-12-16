'use strict';

function companyScopeFilter() {
  return {
    $or: [
      { scope: 'company', owner: null, employee: null, visibility: 'all' },
      { scope: { $in: [null] }, owner: null, employee: null, visibility: 'all' },
    ],
  };
}

function personalScopeFilter() {
  return {
    $or: [
      { scope: 'personal' },
      {
        scope: { $in: [null] },
        $or: [
          { owner: { $ne: null } },
          { employee: { $ne: null } },
          { visibility: { $ne: 'all' } },
        ],
      },
    ],
  };
}

function isCompanyDocument(document) {
  if (!document || document.visibility !== 'all' || document.owner || document.employee) {
    return false;
  }
  return document.scope === 'company' || document.scope == null;
}

function isPersonalDocument(document) {
  if (!document) return false;
  if (document.scope === 'personal') return true;
  return document.scope == null && !isCompanyDocument(document);
}

function scopeForClient(document) {
  return isCompanyDocument(document) ? 'company' : 'personal';
}

function idOf(value) {
  if (value == null) return null;
  if (typeof value === 'object' && value._id) return String(value._id);
  return String(value);
}

function isOwnPersonalDocument(document, employeeId, userId) {
  if (!isPersonalDocument(document)) return false;
  const employee = idOf(employeeId);
  const ownerId = idOf(document.owner);
  const subjectId = idOf(document.employee);
  if (employee && (ownerId === employee || subjectId === employee)) return true;
  return !document.owner && !document.employee &&
    idOf(document.uploadedBy) === idOf(userId);
}

module.exports = {
  companyScopeFilter,
  personalScopeFilter,
  isCompanyDocument,
  isPersonalDocument,
  scopeForClient,
  idOf,
  isOwnPersonalDocument,
};
