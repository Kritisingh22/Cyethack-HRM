/* Audit helper — records a sensitive management action to the AuditLog.
 *
 * Fire-and-forget by design: auditing must NEVER break or block the primary
 * operation. logAudit returns a promise but callers do not need to await it;
 * any failure is swallowed (logged to the server console) so a logging problem
 * can't fail a legitimate request. Identity, IP and user-agent are taken from
 * the authenticated request, never from client-supplied fields. */
const AuditLog = require('../models/AuditLog');
const redactSensitive = require('./redactSensitive');

function logAudit(req, { action, targetType, targetId, description } = {}) {
  try {
    const actor = req && req.user;
    return AuditLog.create({
      actor: actor ? actor._id : undefined,
      actorName: actor ? actor.fullName : undefined,
      actorRole: actor ? actor.role : undefined,
      action,
      targetType,
      targetId: targetId != null ? String(targetId) : undefined,
      description,
      ip: req ? req.ip : undefined,
      userAgent: req && req.headers ? req.headers['user-agent'] : undefined
    }).catch((e) => {
      console.error(JSON.stringify({
        level: 'error',
        event: 'audit.write_failed',
        requestId: req && req.requestId,
        operation: action || 'AuditLog.create',
        targetType,
        targetId: targetId != null ? String(targetId) : undefined,
        userId: actor && actor._id ? String(actor._id) : undefined,
        userRole: actor && actor.role ? actor.role : undefined,
        errorName: e.name || 'Error',
        errorCode: typeof e.code === 'string' ? e.code : undefined,
        errorMessage: redactSensitive(e.message),
        stack: redactSensitive(e.stack),
      }));
    });
  } catch (e) {
    console.error(JSON.stringify({
      level: 'error',
      event: 'audit.write_failed',
      requestId: req && req.requestId,
      operation: action || 'AuditLog.create',
      targetType,
      targetId: targetId != null ? String(targetId) : undefined,
      userId: req && req.user && req.user._id ? String(req.user._id) : undefined,
      userRole: req && req.user && req.user.role ? req.user.role : undefined,
      errorName: e.name || 'Error',
      errorCode: typeof e.code === 'string' ? e.code : undefined,
      errorMessage: redactSensitive(e.message),
      stack: redactSensitive(e.stack),
    }));
    return Promise.resolve();
  }
}

module.exports = { logAudit };
