/* Attendance API — mandatory check-in with location verification,
 * active-time-only tracking via server-computed heartbeats, and HR
 * geofence/session settings.
 *
 * Security principles (all enforced server-side):
 *  • The employee identity ALWAYS comes from the verified JWT (req.user),
 *    never from the request body.
 *  • Check-in/check-out timestamps and the attendance DATE are minted by the
 *    server clock in Asia/Kolkata (company reporting timezone). The browser
 *    timestamp is stored only as clientTimestamp and is never authoritative;
 *    serverTimestamp is authoritative.
 *  • Geofence (Haversine) is computed server-side from lat/lng sent by the
 *    client; the client cannot influence whether it is "in range".
 *  • activeSeconds / pausedSeconds are computed from heartbeat sessions;
 *    the client is never trusted for the final duration.
 *  • Row-level scoping: employees see only themselves, managers their team,
 *    HR their assigned employees, admins everything.
 *  • One row per employee per day is enforced by a unique DB index; concurrent
 *    check-in attempts are resolved atomically (the duplicate-key error is
 *    converted to a 409, never a silent duplicate row).
 */
'use strict';

const mongoose = require('mongoose');
const Attendance = require('../models/Attendance');
const AttendanceEvent = require('../models/AttendanceEvent');
const AttendanceSettings = require('../models/AttendanceSettings');
const Employee = require('../models/Employee');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { userHasPermission } = require('../utils/permissions');
const { logAudit } = require('../utils/audit');
const { SEES_ALL, teamEmployeeIds } = require('../utils/teamScope');
const { checkGeofence } = require('../utils/geofence');

/* ---- Asia/Kolkata company clock --------------------------------------- */
/* Asia/Kolkata = UTC+5:30, no daylight saving. We compute the attendance
   date and the check-in/check-out times in this timezone so records land
   under the correct calendar day regardless of where the server runs
   (Render free tier typically runs in UTC). */
const KOLKATA_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
function kolkataNow() {
  return new Date(Date.now() + KOLKATA_OFFSET_MS);
}
function pad2(n) {
  return String(n).padStart(2, '0');
}
function serverNow() {
  return kolkataNow();
}
function serverTimeStr() {
  const now = kolkataNow();
  return `${pad2(now.getUTCHours())}:${pad2(now.getUTCMinutes())}`;
}
function serverDateStr() {
  const now = kolkataNow();
  return `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}-${pad2(now.getUTCDate())}`;
}

/* ---- in-memory cache for AttendanceSettings (60s TTL) ---- */
const SETTINGS_CACHE_TTL_MS = 60_000;
let settingsCache = { value: null, fetchedAt: 0 };

async function getCachedSettings() {
  const now = Date.now();
  if (settingsCache.value && now - settingsCache.fetchedAt < SETTINGS_CACHE_TTL_MS) {
    return settingsCache.value;
  }
  const settings = await AttendanceSettings.findOne({ _id: 'singleton' }).lean();
  settingsCache = { value: settings, fetchedAt: now };
  return settings;
}

function invalidateSettingsCache() {
  settingsCache = { value: null, fetchedAt: 0 };
}

/* ---- helpers ---- */

async function myEmployee(user) {
  return Employee.findOne({
    $or: [{ user: user._id }, { employeeId: user.employeeId }],
  }).select('_id employeeId user fullName').lean();
}

async function inScope(user, employeeObjectId) {
  if (SEES_ALL.includes(user.role)) return true;
  const ids = await teamEmployeeIds(user);
  return ids.some((id) => String(id) === String(employeeObjectId));
}

/** Convert a date-ish value to epoch ms, or null when invalid. */
function dateMs(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  const ms = date.getTime();
  return Number.isFinite(ms) ? ms : null;
}

/** Recompute activeSeconds / pausedSeconds from closed sessions. When
 * `openAsOf` is supplied, still-open segments are counted up to that instant
 * for a live snapshot (the stored sessions array is left untouched). */
function computeTotals(sessions, openAsOf = null) {
  let active = 0;
  let paused = 0;
  const openEndMs = dateMs(openAsOf);
  for (const s of sessions || []) {
    if (!s) continue;
    const startMs = dateMs(s.start);
    const endMs = s.end ? dateMs(s.end) : openEndMs;
    if (startMs == null || endMs == null) continue;
    const secs = Math.max(0, (endMs - startMs) / 1000);
    if (s.state === 'active') active += secs;
    else if (s.state === 'paused') paused += secs;
  }
  return { activeSeconds: Math.floor(active), pausedSeconds: Math.floor(paused) };
}

const SESSION_REASONS = [
  'hidden',
  'blur',
  'idle',
  'out-of-range',
  'offline',
  'check-in',
  'check-out',
  'resume',
];

function normalizeSessionReason(value, fallback) {
  return typeof value === 'string' && SESSION_REASONS.includes(value) ? value : fallback;
}

function parseOptionalSessionId(value) {
  if (value == null || value === '') return null;
  const str = String(value);
  if (!/^[0-9a-fA-F]{24}$/.test(str)) {
    throw ApiError.badRequest('Invalid sessionId.');
  }
  return new mongoose.Types.ObjectId(str);
}

/** Resolve the exact open session this request is allowed to mutate. The
 * session must belong to the caller's own attendance document for today. */
function resolveOpenSession(sessions, requestedSessionId) {
  const list = Array.isArray(sessions) ? sessions : [];
  if (requestedSessionId) {
    const session = list.find(
      (s) => s && s._id && String(s._id) === String(requestedSessionId),
    );
    if (!session) {
      throw ApiError.notFound('Attendance session not found for this employee.');
    }
    if (session.end) {
      throw ApiError.conflict('Attendance session is already closed.');
    }
    if (!session._id) {
      throw ApiError.conflict('Active attendance session has no identifier.');
    }
    return session;
  }
  for (let i = list.length - 1; i >= 0; i--) {
    const session = list[i];
    if (session && !session.end) {
      if (!session._id) {
        throw ApiError.conflict('Active attendance session has no identifier.');
      }
      return session;
    }
  }
  throw ApiError.conflict(
    'No active attendance session was found. Please check in again or contact HR.',
  );
}

const MAX_ATOMIC_ATTEMPTS = 25;

/** Atomically apply a heartbeat/pause state to the active session.
 *
 * Invariants:
 *  - Every write is a single-document atomic findOneAndUpdate scoped to the
 *    caller's employee id, today's date, an open session id and checkOut=null.
 *  - Same-state heartbeats update only scalar metadata (lastHeartbeatAt /
 *    totals / status) and never rewrite the sessions array.
 *  - State changes or timeout gaps close the targeted session by its `_id`
 *    and append one new open session in the same atomic update.
 *  - Concurrent changes cause a scoped retry instead of a Mongoose
 *    VersionError from save(). */
async function updateAttendanceSessionState({
  me,
  date,
  now,
  state,
  reason,
  requestedSessionId,
  settings,
  statusSettings,
  allowGapRollover,
  checkInMessage,
}) {
  const nowMs = now.getTime();
  const timeoutMs = Math.max(1, Number(settingsTimeout(settings)) || 90) * 1000;
  const fallbackReason = state === 'paused' ? 'idle' : 'resume';
  const eventReason = normalizeSessionReason(reason, fallbackReason);

  for (let attempt = 0; attempt < MAX_ATOMIC_ATTEMPTS; attempt++) {
    const rec = await Attendance.findOne({ employee: me._id, date }).lean();
    if (!rec || !rec.checkIn) {
      throw ApiError.badRequest(checkInMessage);
    }
    if (rec.checkOut) {
      throw ApiError.conflict('You have already checked out today.');
    }

    const target = resolveOpenSession(rec.sessions, requestedSessionId);
    const targetId = target._id;
    const targetIdStr = String(targetId);
    const lastHbMs = dateMs(rec.lastHeartbeatAt);
    const gapMs = lastHbMs != null ? Math.max(0, nowMs - lastHbMs) : 0;
    const timeoutExceeded =
      allowGapRollover && lastHbMs != null && gapMs > timeoutMs;
    const stateChanged = target.state !== state;
    const needsRollover = stateChanged || timeoutExceeded;
    const closeAt = timeoutExceeded ? new Date(Math.min(lastHbMs, nowMs)) : now;

    /* Ownership + exact active-session guard evaluated atomically by MongoDB. */
    const filter = {
      _id: rec._id,
      employee: me._id,
      date,
      checkIn: { $ne: null },
      checkOut: null,
      sessions: { $elemMatch: { _id: targetId, end: null } },
    };

    if (!needsRollover) {
      const totals = computeTotals(rec.sessions, now);
      const status = computeStatus({
        activeSeconds: totals.activeSeconds,
        geofence: rec.geofence,
        settings: statusSettings,
        checkIn: rec.checkIn,
      });

      const updated = await Attendance.findOneAndUpdate(
        filter,
        {
          $set: {
            lastHeartbeatAt: now,
            activeSeconds: totals.activeSeconds,
            pausedSeconds: totals.pausedSeconds,
            status,
          },
          $inc: { __v: 1 },
        },
        { new: true },
      );
      if (updated) {
        return {
          updated,
          activeSeconds: totals.activeSeconds,
          pausedSeconds: totals.pausedSeconds,
          timeoutExceeded: false,
          gapMs: 0,
          eventReason,
          offlineAt: null,
        };
      }
      continue;
    }

    const closedSnapshot = (rec.sessions || []).map((s) => {
      if (s && s._id && String(s._id) === targetIdStr && !s.end) {
        return { ...s, end: closeAt };
      }
      return s;
    });
    const totals = computeTotals(closedSnapshot);
    const status = computeStatus({
      activeSeconds: totals.activeSeconds,
      geofence: rec.geofence,
      settings: statusSettings,
      checkIn: rec.checkIn,
    });
    const newSessionId = new mongoose.Types.ObjectId();

    /* Pipeline update closes only the targeted session inside the *current*
       DB array (no stale full-array overwrite) and appends one new session. */
    const updated = await Attendance.findOneAndUpdate(
      filter,
      [
        {
          $set: {
            sessions: {
              $concatArrays: [
                {
                  $map: {
                    input: { $ifNull: ['$sessions', []] },
                    as: 'session',
                    in: {
                      $cond: [
                        {
                          $and: [
                            { $eq: ['$$session._id', targetId] },
                            { $eq: ['$$session.end', null] },
                          ],
                        },
                        { $mergeObjects: ['$$session', { end: closeAt }] },
                        '$$session',
                      ],
                    },
                  },
                },
                [
                  {
                    _id: newSessionId,
                    start: now,
                    end: null,
                    state,
                    reason: eventReason,
                  },
                ],
              ],
            },
            lastHeartbeatAt: now,
            activeSeconds: totals.activeSeconds,
            pausedSeconds: totals.pausedSeconds,
            status,
            __v: { $add: [{ $ifNull: ['$__v', 0] }, 1] },
          },
        },
      ],
      { new: true },
    );
    if (updated) {
      return {
        updated,
        activeSeconds: totals.activeSeconds,
        pausedSeconds: totals.pausedSeconds,
        timeoutExceeded,
        gapMs,
        eventReason,
        offlineAt: timeoutExceeded && lastHbMs != null ? new Date(lastHbMs) : null,
      };
    }
  }

  throw ApiError.conflict(
    'Attendance was updated by another request. Please retry the heartbeat.',
  );
}

/** Determine final day status from active seconds + geofence + settings. */
function computeStatus({ activeSeconds, geofence, settings, checkIn }) {
  if (!checkIn) return 'absent';
  if (geofence && geofence.inRange === false && settings && settings.blockOutsideLocation) {
    return 'outside-location';
  }
  const minActive = settings && settings.minActiveHours ? settings.minActiveHours * 3600 : 8 * 3600;
  const half = minActive / 2;
  if (activeSeconds >= minActive) return 'present';
  if (activeSeconds >= half) return 'half-day';
  return 'absent';
}

/** Whether a location fix is good enough to mark the attendance verified. */
function locationVerificationStatus(geofence, settings) {
  /* No office configured -> nothing to verify against, treat as verified. */
  if (!settings || settings.officeLat == null || settings.officeLng == null) {
    return 'verified';
  }
  return geofence && geofence.inRange ? 'verified' : 'failed';
}

/* ---- GET /api/attendance/me — caller's own attendance + active state ---- */
exports.me = catchAsync(async (req, res) => {
  const me = await myEmployee(req.user);
  if (!me) return res.json({ employeeId: null, attendance: [], settings: null });

  const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
  let from, to;
  if (isDay(req.query.from) && isDay(req.query.to)) {
    from = req.query.from;
    to = req.query.to;
  } else {
    const month = /^\d{4}-\d{2}$/.test(req.query.month || '')
      ? req.query.month
      : serverDateStr().slice(0, 7);
    from = `${month}-01`;
    to = `${month}-31`;
  }

  const records = await Attendance.find({
    employee: me._id,
    date: { $gte: from, $lte: to },
  }).sort({ date: 1 });

  const settings = await getCachedSettings();
  const today = serverDateStr();
  const todayRow = records.find((r) => r.date === today);

  // Active session state for the gate / timer UI.
  const hasOpenSession = Boolean(
    todayRow && todayRow.sessions && todayRow.sessions.some((s) => !s.end),
  );

  res.json({
    employeeId: me.employeeId,
    from,
    to,
    attendance: records,
    settings,
    todayRow,
    hasOpenSession,
    checkedInToday: Boolean(todayRow && todayRow.checkIn),
  });
});

/* ---- POST /api/attendance/check-in — mandatory check-in ---- */
exports.checkIn = catchAsync(async (req, res) => {
  // Run independent lookups in parallel: employee + settings.
  const [me, settings] = await Promise.all([
    myEmployee(req.user),
    getCachedSettings(),
  ]);

  if (!me) throw ApiError.badRequest('No employee record is linked to your account.');

  const date = serverDateStr();
  const time = serverTimeStr();
  const now = serverNow();
  const rec = await Attendance.findOne({ employee: me._id, date }).lean();
  if (rec && rec.checkIn) {
    throw ApiError.conflict('You have already checked in today.');
  }

  // ---- consent & geolocation (mandatory) ----
  const { consentGiven, lat, lng, accuracy, clientTimestamp, timezone } = req.body || {};
  if (!consentGiven) {
    throw ApiError.badRequest(
      'Consent is required before check-in. The portal records tab visibility/focus and your location at check-in only — no background tracking.',
    );
  }
  if (lat == null || lng == null) {
    throw ApiError.badRequest(
      'Location permission is required. Allow geolocation in your browser (site settings → Location → Allow) and check in again.',
    );
  }
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw ApiError.badRequest('Invalid location coordinates.');
  }

  // ---- geofence (server-computed) ----
  const geofence = checkGeofence(latitude, longitude, settings);
  const verificationStatus = locationVerificationStatus(geofence, settings);

  const tz = typeof timezone === 'string' && timezone ? timezone : 'Asia/Kolkata';

  const status =
    req.body && req.body.status === 'wfh'
      ? 'wfh'
      : geofence.inRange || !settings?.blockOutsideLocation
        ? 'present'
        : 'outside-location';

  const checkInDetail = {
    lat: latitude,
    lng: longitude,
    accuracy: Number.isFinite(Number(accuracy)) ? Number(accuracy) : undefined,
    ip: req.ip,
    device: req.headers['user-agent'] || '',
    capturedAt: now,
  };

  const sessions = [
    {
      _id: new mongoose.Types.ObjectId(),
      start: now,
      end: null,
      state: 'active',
      reason: 'check-in',
    },
  ];

  const checkInDoc = {
    employee: me._id,
    user: me.user,
    date,
    employeeName: me.fullName || null,
    timezone: tz,
    serverTimestamp: now,
    clientTimestamp: clientTimestamp ? new Date(clientTimestamp) : null,
    status,
    checkIn: time,
    checkInType: 'manual',
    checkInDetail,
    location: { lat: latitude, lng: longitude, verificationStatus },
    geofence,
    sessions,
    consentGiven: true,
    consentAt: now,
    lastHeartbeatAt: now,
    activeSeconds: 0,
    pausedSeconds: 0,
    workingHoursMinutes: 0,
  };

  const checkInFields = { ...checkInDoc };
  delete checkInFields.employee;
  delete checkInFields.date;

  let createdId;
  try {
    if (!rec) {
      const created = await Attendance.create(checkInDoc);
      createdId = created._id;
    } else {
      /* Re-check-in on a row that exists but has no check-in yet. Atomic
         filter ensures two concurrent requests can never both claim it. */
      const updated = await Attendance.findOneAndUpdate(
        { _id: rec._id, employee: me._id, date, checkIn: null },
        { $set: checkInFields, $inc: { __v: 1 } },
        { new: true, runValidators: true },
      );
      if (!updated) {
        throw ApiError.conflict('You have already checked in today.');
      }
      createdId = updated._id;
    }
  } catch (err) {
    /* Unique index on { employee, date } guards against concurrent check-ins. */
    if (err.code === 11000 || (err.name === 'MongoServerError' && err.code === 11000)) {
      const existing = await Attendance.findOne({ employee: me._id, date }).lean();
      if (existing && existing.checkIn) {
        throw ApiError.conflict('You have already checked in today.');
      }
      if (existing && !existing.checkIn) {
        const updated = await Attendance.findOneAndUpdate(
          { _id: existing._id, employee: me._id, date, checkIn: null },
          { $set: checkInFields, $inc: { __v: 1 } },
          { new: true, runValidators: true },
        );
        if (updated) {
          createdId = updated._id;
        } else {
          throw ApiError.conflict('You have already checked in today.');
        }
      } else {
        throw err;
      }
    } else {
      throw err;
    }
  }

  // Fire-and-forget: don't block the response on audit/event writes.
  AttendanceEvent.create({
    employee: me._id,
    user: me.user,
    date,
    type: 'check-in',
    reason: 'check-in',
    at: now,
    details: { geofence, distanceMeters: geofence.distanceMeters, verificationStatus },
  }).catch((e) => console.error('[checkin] AttendanceEvent.create failed:', e.message));

  logAudit(req, {
    action: 'attendance.check_in',
    targetType: 'Attendance',
    targetId: String(createdId),
    description: `Checked in at ${time} on ${date} (${geofence.inRange ? 'in-range' : 'out-of-range'})`,
  });

  const attendance = {
    _id: createdId,
    employee: me._id,
    user: me.user,
    date,
    status,
    checkIn: time,
    checkInType: 'manual',
    checkInDetail,
    location: { lat: latitude, lng: longitude, verificationStatus },
    geofence,
    activeSeconds: 0,
    pausedSeconds: 0,
    workingHoursMinutes: 0,
    consentGiven: true,
    sessions,
    serverTimestamp: now,
    clientTimestamp: checkInDoc.clientTimestamp,
    timezone: tz,
    employeeName: me.fullName || null,
  };

  res.status(201).json({ attendance, settings, geofence });
});

/* ---- POST /api/attendance/heartbeat — client heartbeat (active/paused) ---- */
exports.heartbeat = catchAsync(async (req, res) => {
  const me = await myEmployee(req.user);
  if (!me) throw ApiError.badRequest('No employee record is linked to your account.');

  const date = serverDateStr();
  const now = serverNow();
  const { state, reason } = req.body || {};
  if (state !== 'active' && state !== 'paused') {
    throw ApiError.badRequest("state must be 'active' or 'paused'.");
  }
  const requestedSessionId = parseOptionalSessionId(req.body && req.body.sessionId);
  const settings = await getCachedSettings();

  const result = await updateAttendanceSessionState({
    me,
    date,
    now,
    state,
    reason,
    requestedSessionId,
    settings,
    statusSettings: settings,
    allowGapRollover: true,
    checkInMessage: 'Check in first before sending heartbeats.',
  });

  if (result.offlineAt) {
    AttendanceEvent.create({
      employee: me._id,
      user: me.user,
      date,
      type: 'offline',
      reason: 'offline',
      at: result.offlineAt,
      details: { gapSeconds: Math.floor(result.gapMs / 1000) },
    }).catch((e) => console.error('[heartbeat] AttendanceEvent.create failed:', e.message));
  }

  AttendanceEvent.create({
    employee: me._id,
    user: me.user,
    date,
    type: state === 'paused' ? 'pause' : 'resume',
    reason: result.eventReason,
    at: now,
    details: { state, activeSeconds: result.activeSeconds, pausedSeconds: result.pausedSeconds },
  }).catch((e) => console.error('[heartbeat] AttendanceEvent.create failed:', e.message));

  res.json({
    attendance: result.updated,
    activeSeconds: result.activeSeconds,
    pausedSeconds: result.pausedSeconds,
    status: result.updated.status,
  });
});

function settingsTimeout(settings) {
  return settings && settings.sessionTimeoutSeconds ? settings.sessionTimeoutSeconds : 90;
}

/* ---- POST /api/attendance/pause — explicit pause ---- */
exports.pause = catchAsync(async (req, res) => {
  const me = await myEmployee(req.user);
  if (!me) throw ApiError.badRequest('No employee record is linked to your account.');

  const date = serverDateStr();
  const now = serverNow();
  const { reason } = req.body || {};
  const requestedSessionId = parseOptionalSessionId(req.body && req.body.sessionId);

  const result = await updateAttendanceSessionState({
    me,
    date,
    now,
    state: 'paused',
    reason,
    requestedSessionId,
    settings: null,
    statusSettings: null,
    allowGapRollover: false,
    checkInMessage: 'Check in first before pausing.',
  });

  AttendanceEvent.create({
    employee: me._id,
    user: me.user,
    date,
    type: 'pause',
    reason: result.eventReason,
    at: now,
    details: { state: 'paused' },
  }).catch((e) => console.error('[pause] AttendanceEvent.create failed:', e.message));

  logAudit(req, {
    action: 'attendance.pause',
    targetType: 'Attendance',
    targetId: String(result.updated._id),
    description: `Paused at ${serverTimeStr()} (${result.eventReason})`,
  });

  res.json({
    attendance: result.updated,
    activeSeconds: result.activeSeconds,
    pausedSeconds: result.pausedSeconds,
  });
});

/* ---- POST /api/attendance/check-out ---- */
exports.checkOut = catchAsync(async (req, res) => {
  const me = await myEmployee(req.user);
  if (!me) throw ApiError.badRequest('No employee record is linked to your account.');

  const date = serverDateStr();
  const time = serverTimeStr();
  const now = serverNow();
  const settings = await getCachedSettings();

  // ---- optional geolocation at check-out ----
  const { lat, lng, accuracy, clientTimestamp } = req.body || {};
  let geofenceOut = null;
  let verificationStatusOut = 'skipped';
  if (lat != null && lng != null) {
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      geofenceOut = checkGeofence(latitude, longitude, settings);
      verificationStatusOut = locationVerificationStatus(geofenceOut, settings);
    }
  }

  const checkOutDetail = {
    ip: req.ip,
    device: req.headers['user-agent'] || '',
    capturedAt: now,
  };
  if (geofenceOut) {
    checkOutDetail.lat = Number(lat);
    checkOutDetail.lng = Number(lng);
  }
  if (Number.isFinite(Number(accuracy))) checkOutDetail.accuracy = Number(accuracy);

  const minActiveSeconds =
    settings && settings.minActiveHours ? settings.minActiveHours * 3600 : 8 * 3600;
  const halfActiveSeconds = minActiveSeconds / 2;

  /* Close any open session inside the pipeline and compute totals from the
     live DB sessions array. This makes check-out safe against a concurrent
     heartbeat/pause and avoids any full-document save + VersionError. */
  const closedSessionsExpr = {
    $map: {
      input: { $ifNull: ['$sessions', []] },
      as: 'session',
      in: {
        $cond: [
          {
            $or: [
              { $eq: ['$$session.end', null] },
              { $eq: [{ $type: '$$session.end' }, 'missing'] },
            ],
          },
          { $mergeObjects: ['$$session', { end: now }] },
          '$$session',
        ],
      },
    },
  };
  const sessionDurationMsExpr = (sessionVar) => ({
    $cond: [
      {
        $and: [
          { $eq: [{ $type: `${sessionVar}.start` }, 'date'] },
          { $eq: [{ $type: `${sessionVar}.end` }, 'date'] },
        ],
      },
      { $subtract: [`${sessionVar}.end`, `${sessionVar}.start`] },
      0,
    ],
  });
  const totalsExpr = {
    $reduce: {
      input: closedSessionsExpr,
      initialValue: { activeMs: 0, pausedMs: 0 },
      in: {
        $let: {
          vars: { durationMs: sessionDurationMsExpr('$$this') },
          in: {
            activeMs: {
              $add: [
                '$$value.activeMs',
                {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$$this.state', 'active'] },
                        { $gt: ['$$durationMs', 0] },
                      ],
                    },
                    '$$durationMs',
                    0,
                  ],
                },
              ],
            },
            pausedMs: {
              $add: [
                '$$value.pausedMs',
                {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$$this.state', 'paused'] },
                        { $gt: ['$$durationMs', 0] },
                      ],
                    },
                    '$$durationMs',
                    0,
                  ],
                },
              ],
            },
          },
        },
      },
    },
  };

  let updated = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const rec = await Attendance.findOne({ employee: me._id, date }).lean();
    if (!rec || !rec.checkIn) {
      throw ApiError.badRequest('Check in first, then check out.');
    }
    if (rec.checkOut) {
      throw ApiError.conflict('You have already checked out today.');
    }

    // Server-computed working duration from check-in to check-out.
    let workingHoursMinutes = 0;
    if (rec.checkIn) {
      const [checkInH, checkInM] = String(rec.checkIn).split(':').map(Number);
      const [checkOutH, checkOutM] = time.split(':').map(Number);
      const checkInMs = checkInH * 60 + checkInM;
      const checkOutMs = checkOutH * 60 + checkOutM;
      workingHoursMinutes = Math.max(0, checkOutMs - checkInMs);
    }

    const siteBlocked = Boolean(
      settings &&
        settings.blockOutsideLocation === true &&
        rec.geofence &&
        rec.geofence.inRange === false,
    );
    const statusExpr = siteBlocked
      ? 'outside-location'
      : {
          $cond: [
            { $gte: ['$activeSeconds', minActiveSeconds] },
            'present',
            {
              $cond: [
                { $gte: ['$activeSeconds', halfActiveSeconds] },
                'half-day',
                'absent',
              ],
            },
          ],
        };

    const pipeline = [
      {
        $set: {
          sessions: closedSessionsExpr,
          _attendanceTotals: totalsExpr,
          lastHeartbeatAt: now,
          checkOut: time,
          checkOutType: 'manual',
          checkOutDetail,
          serverTimestamp: now,
          workingHoursMinutes,
          ...(clientTimestamp ? { clientTimestamp: new Date(clientTimestamp) } : {}),
          ...(geofenceOut
            ? {
                location: {
                  ...(rec.location || {}),
                  lat: Number(lat),
                  lng: Number(lng),
                  verificationStatus: verificationStatusOut,
                },
              }
            : {}),
          __v: { $add: [{ $ifNull: ['$__v', 0] }, 1] },
        },
      },
      {
        $set: {
          activeSeconds: {
            $floor: {
              $divide: [{ $ifNull: ['$_attendanceTotals.activeMs', 0] }, 1000],
            },
          },
          pausedSeconds: {
            $floor: {
              $divide: [{ $ifNull: ['$_attendanceTotals.pausedMs', 0] }, 1000],
            },
          },
        },
      },
      {
        $set: {
          status: statusExpr,
        },
      },
      { $unset: ['_attendanceTotals'] },
    ];

    const updatedDoc = await Attendance.findOneAndUpdate(
      {
        _id: rec._id,
        employee: me._id,
        date,
        checkIn: rec.checkIn,
        checkOut: null,
      },
      pipeline,
      { new: true },
    );
    if (updatedDoc) {
      updated = updatedDoc;
      break;
    }
  }

  if (!updated) {
    const latest = await Attendance.findOne({ employee: me._id, date }).lean();
    if (!latest || !latest.checkIn) {
      throw ApiError.badRequest('Check in first, then check out.');
    }
    if (latest.checkOut) {
      throw ApiError.conflict('You have already checked out today.');
    }
    throw ApiError.conflict(
      'Attendance could not be checked out due to a concurrent update. Please retry.',
    );
  }

  const activeSeconds = Number.isFinite(updated.activeSeconds) ? updated.activeSeconds : 0;
  const pausedSeconds = Number.isFinite(updated.pausedSeconds) ? updated.pausedSeconds : 0;
  const workingHoursMinutes = Number.isFinite(updated.workingHoursMinutes)
    ? updated.workingHoursMinutes
    : 0;

  AttendanceEvent.create({
    employee: me._id,
    user: me.user,
    date,
    type: 'check-out',
    reason: 'check-out',
    at: now,
    details: { activeSeconds, pausedSeconds, geofence: geofenceOut },
  }).catch((e) => console.error('[checkout] AttendanceEvent.create failed:', e.message));

  logAudit(req, {
    action: 'attendance.check_out',
    targetType: 'Attendance',
    targetId: String(updated._id),
    description: `Checked out at ${time} on ${date} — active ${Math.floor(activeSeconds / 3600)}h ${Math.floor((activeSeconds % 3600) / 60)}m`,
  });

  res.json({
    attendance: updated,
    activeSeconds,
    pausedSeconds,
    status: updated.status,
    workingHoursMinutes,
  });
});

/* ---- GET /api/attendance — scoped list with filters ---- */
exports.list = catchAsync(async (req, res) => {
  if (
    !userHasPermission(req.user, 'attendance:read') &&
    !userHasPermission(req.user, 'attendance:read_own')
  ) {
    throw ApiError.forbidden('You do not have permission to view attendance records.');
  }

  let filter = {};
  if (
    SEES_ALL.includes(req.user.role) &&
    userHasPermission(req.user, 'attendance:read')
  ) {
    if (req.query.employee) filter.employee = req.query.employee;
  } else if (req.user.role === 'HR' || req.user.role === 'MANAGER') {
    const ids = await teamEmployeeIds(req.user);
    if (req.query.employee) {
      if (!ids.some((id) => String(id) === String(req.query.employee))) {
        throw ApiError.forbidden('You are not authorized to view this employee\'s attendance.');
      }
      filter.employee = req.query.employee;
    } else {
      filter.employee = { $in: ids };
    }
  } else {
    const me = await myEmployee(req.user);
    filter.employee = me ? me._id : null;
  }

  if (req.query.from && req.query.to) {
    filter.date = { $gte: req.query.from, $lte: req.query.to };
  } else if (req.query.date) {
    filter.date = req.query.date;
  }
  if (req.query.status) filter.status = req.query.status;

  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 100));
  const skip = (page - 1) * limit;

  const [records, total] = await Promise.all([
    Attendance.find(filter)
      .populate('employee', 'employeeId fullName department designation')
      .sort({ date: -1 })
      .skip(skip)
      .limit(limit),
    Attendance.countDocuments(filter),
  ]);

  res.json({ count: records.length, total, page, pages: Math.ceil(total / limit), attendance: records });
});

/* ---- GET /api/attendance/settings — HR/Manager read ---- */
exports.getSettings = catchAsync(async (req, res) => {
  if (
    !userHasPermission(req.user, 'attendance:read') &&
    !userHasPermission(req.user, 'attendance:read_own')
  ) {
    throw ApiError.forbidden('You do not have permission to view attendance settings.');
  }
  const settings = await getCachedSettings();
  if (!settings) {
    return res.json({ settings: null });
  }
  res.json({ settings });
});

/* ---- POST /api/attendance/settings — HR write (attendance:settings) ---- */
exports.updateSettings = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'attendance:settings')) {
    throw ApiError.forbidden('Only HR can configure attendance settings.');
  }

  const {
    officeLat,
    officeLng,
    radiusMeters,
    workStart,
    workEnd,
    minActiveHours,
    blockOutsideLocation,
    idleMinutes,
    heartbeatIntervalSeconds,
    sessionTimeoutSeconds,
  } = req.body || {};

  const settings = await AttendanceSettings.findOneAndUpdate(
    { _id: 'singleton' },
    {
      $set: {
        ...(officeLat != null ? { officeLat: Number(officeLat) } : {}),
        ...(officeLng != null ? { officeLng: Number(officeLng) } : {}),
        ...(radiusMeters != null ? { radiusMeters: Number(radiusMeters) } : {}),
        ...(workStart != null ? { workStart: String(workStart) } : {}),
        ...(workEnd != null ? { workEnd: String(workEnd) } : {}),
        ...(minActiveHours != null ? { minActiveHours: Number(minActiveHours) } : {}),
        ...(blockOutsideLocation != null ? { blockOutsideLocation: Boolean(blockOutsideLocation) } : {}),
        ...(idleMinutes != null ? { idleMinutes: Number(idleMinutes) } : {}),
        ...(heartbeatIntervalSeconds != null ? { heartbeatIntervalSeconds: Number(heartbeatIntervalSeconds) } : {}),
        ...(sessionTimeoutSeconds != null ? { sessionTimeoutSeconds: Number(sessionTimeoutSeconds) } : {}),
        updatedBy: req.user._id,
        updatedAt: new Date(),
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  invalidateSettingsCache();

  logAudit(req, {
    action: 'attendance.settings_update',
    targetType: 'AttendanceSettings',
    targetId: String(settings._id),
    description: `Updated attendance settings (radius=${settings.radiusMeters}m, minActive=${settings.minActiveHours}h, blockOutside=${settings.blockOutsideLocation})`,
  });

  res.json({ settings });
});

/* ---- existing upsert / update / weekly-summary (unchanged behaviour) ---- */
exports.upsert = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'attendance:write')) {
    throw ApiError.forbidden('You do not have permission to create/update attendance records.');
  }

  const { employee, date } = req.body;
  if (!employee || !date)
    throw ApiError.badRequest('employee and date are required.');

  if (!(await inScope(req.user, employee))) {
    throw ApiError.forbidden('You are not authorized to modify this employee\'s attendance.');
  }

  const rec = await Attendance.findOneAndUpdate(
    { employee, date },
    {
      $set: {
        status: req.body.status,
        checkIn: req.body.checkIn,
        checkOut: req.body.checkOut,
        note: req.body.note,
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
  );
  res.status(201).json({ attendance: rec });
});

exports.update = catchAsync(async (req, res) => {
  if (!userHasPermission(req.user, 'attendance:write')) {
    throw ApiError.forbidden('You do not have permission to update attendance records.');
  }

  const rec = await Attendance.findById(req.params.id).select('_id employee').lean();
  if (!rec) throw ApiError.notFound('Attendance record not found.');

  if (!(await inScope(req.user, rec.employee))) {
    throw ApiError.forbidden('You are not authorized to modify this employee\'s attendance.');
  }

  const updates = {};
  ['status', 'checkIn', 'checkOut', 'note'].forEach((k) => {
    if (req.body[k] !== undefined) updates[k] = req.body[k];
  });

  /* Atomic field update: never overwrites heartbeat-owned sessions/totals and
     never fails with VersionError if a heartbeat lands concurrently. */
  const update =
    Object.keys(updates).length > 0
      ? { $set: updates, $inc: { __v: 1 } }
      : { $inc: { __v: 1 } };
  const updated = await Attendance.findOneAndUpdate(
    { _id: rec._id },
    update,
    { new: true, runValidators: true },
  );
  if (!updated) throw ApiError.notFound('Attendance record not found.');
  res.json({ attendance: updated });
});

exports.weeklySummary = catchAsync(async (req, res) => {
  const WeeklyAttendanceSummary = require('../models/WeeklyAttendanceSummary');
  let employeeObjectId;

  if (req.query.employeeId) {
    const target = await Employee.findOne({ employeeId: req.query.employeeId });
    if (!target) throw ApiError.notFound('Employee not found.');
    if (!(await inScope(req.user, target._id))) {
      throw ApiError.forbidden('You are not authorized to view this employee\'s attendance summary.');
    }
    employeeObjectId = target._id;
  } else {
    const me = await myEmployee(req.user);
    if (!me) return res.json({ summaries: [] });
    employeeObjectId = me._id;
  }

  const limit = Math.min(Number(req.query.weeks) || 8, 52);
  const summaries = await WeeklyAttendanceSummary.find({ employee: employeeObjectId })
    .sort({ weekStart: -1 })
    .limit(limit);
  res.json({ count: summaries.length, summaries });
});

exports.runWeeklySummary = catchAsync(async (req, res) => {
  if (!SEES_ALL.includes(req.user.role)) {
    throw ApiError.forbidden('Only an admin can manually trigger the weekly attendance job.');
  }
  const { computeWeeklySummariesForAllEmployees } = require('../utils/weeklyAttendance');
  const referenceDate = req.body.referenceDate ? new Date(req.body.referenceDate) : new Date();
  const results = await computeWeeklySummariesForAllEmployees(referenceDate);
  res.json({ ok: true, count: results.length });
});
