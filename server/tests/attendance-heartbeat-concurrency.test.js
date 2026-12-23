/* Attendance heartbeat concurrency + lifecycle tests — REAL app + REAL MongoDB
 * (mongodb-memory-server), authenticated with real JWTs from /api/auth/login.
 *
 *   node tests/attendance-heartbeat-concurrency.test.js
 *
 * Covers:
 *   - simultaneous same-state heartbeats (no VersionError, no duplicate sessions)
 *   - duplicate heartbeats + duplicate pause requests
 *   - stale Mongoose documents / concurrent writer changing __v and untouched fields
 *   - exact session _id ownership (cross-employee and closed sessions rejected)
 *   - missing/deleted/closed attendance sessions handled gracefully
 *   - timeout gap handling preserved
 *   - check-out racing active heartbeats + duplicate check-outs
 */
process.env.NODE_ENV = "test";
require("./test-env");
process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.ACCESS_TOKEN_EXPIRES_IN = "15m";
process.env.MAX_FAILED_LOGINS = "50";

const { MongoMemoryServer } = require("mongodb-memory-server");
const mongoose = require("mongoose");

let pass = 0;
let fail = 0;
const fails = [];
function ok(name, cond, extra = "") {
  if (cond) pass++;
  else {
    fail++;
    fails.push(name);
  }
  console.log((cond ? "PASS " : "FAIL ") + name + (cond || !extra ? "" : " — " + extra));
}

const PORT = 5104;
const BASE = "http://localhost:" + PORT;

async function login(email, password) {
  const res = await fetch(BASE + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, access: body.accessToken, user: body.user };
}

async function apiJson(method, pathStr, { access, body } = {}) {
  const headers = {};
  if (access) headers.Authorization = "Bearer " + access;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(BASE + pathStr, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, body: data };
}

const todayKolkataISO = () => {
  const d = new Date(Date.now() + (5 * 60 + 30) * 60 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function expectedTotals(sessions) {
  let active = 0;
  let paused = 0;
  for (const s of sessions || []) {
    if (!s || !s.start || !s.end) continue;
    const secs = Math.max(0, (new Date(s.end).getTime() - new Date(s.start).getTime()) / 1000);
    if (s.state === "active") active += secs;
    else if (s.state === "paused") paused += secs;
  }
  return { activeSeconds: Math.floor(active), pausedSeconds: Math.floor(paused) };
}

(async () => {
  const mem = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mem.getUri();

  const { connectDB, disconnectDB } = require("../config/database");
  await connectDB(process.env.MONGODB_URI);
  const { seedDatabase } = require("../seeds/seed");
  await seedDatabase();

  const Attendance = require("../models/Attendance");
  const AttendanceEvent = require("../models/AttendanceEvent");
  const Employee = require("../models/Employee");
  const app = require("../app");
  const server = app.listen(PORT);
  await new Promise((r) => server.once("listening", r));

  try {
    const empA = await login("rohith.sai@cyethack.com", "GangCY0525RS109");
    const empB = await login("athul.raja@cyethack.com", "AthuCY0226AR110");
    ok(
      "1. seed employee logins succeed",
      [empA, empB].every((l) => l.status === 200 && l.access),
    );

    const today = todayKolkataISO();
    const empADoc = await Employee.findOne({ employeeId: "CY0525RS109" }).lean();
    const empBDoc = await Employee.findOne({ employeeId: "CY0226AR110" }).lean();
    const empAId = empADoc._id;
    const empBId = empBDoc._id;

    const resetAttendance = async (...employeeIds) => {
      const ids = employeeIds.length ? employeeIds : [empAId, empBId];
      await Attendance.deleteMany({ employee: { $in: ids }, date: today });
      await AttendanceEvent.deleteMany({ employee: { $in: ids }, date: today });
    };

    const checkIn = async (access) =>
      apiJson("POST", "/api/attendance/check-in", {
        access,
        body: { consentGiven: true, lat: 28.6139, lng: 77.209, accuracy: 10 },
      });

    const heartbeat = async (access, body) =>
      apiJson("POST", "/api/attendance/heartbeat", { access, body });

    /* ---------------- 1. simultaneous same-state heartbeats ---------------- */
    await resetAttendance(empAId);
    const checkInA = await checkIn(empA.access);
    const initialA = await Attendance.findOne({ employee: empAId, date: today }).lean();
    const initialSessionId = String(initialA.sessions[0]._id);
    ok(
      "2. check-in creates one open session with a real _id",
      checkInA.status === 201 &&
        initialA.sessions.length === 1 &&
        Boolean(initialA.sessions[0]._id) &&
        !initialA.sessions[0].end &&
        String(checkInA.body.attendance.sessions[0]._id) === initialSessionId,
      JSON.stringify(checkInA.body).slice(0, 220),
    );

    const simultaneous = await Promise.all(
      Array.from({ length: 16 }, () =>
        heartbeat(empA.access, { state: "active", reason: "resume" }),
      ),
    );
    const simultaneousStatuses = simultaneous.map((r) => r.status).join(",");
    ok(
      "3. 16 simultaneous heartbeats all return 200 (no VersionError/500)",
      simultaneous.every((r) => r.status === 200),
      simultaneousStatuses,
    );

    const afterSimultaneous = await Attendance.findOne({ employee: empAId, date: today }).lean();
    ok(
      "4. simultaneous heartbeats do not create duplicate session rows",
      afterSimultaneous.sessions.length === 1 &&
        !afterSimultaneous.sessions[0].end &&
        String(afterSimultaneous.sessions[0]._id) === initialSessionId,
      `sessions=${afterSimultaneous.sessions.length}`,
    );
    ok(
      "5. heartbeat updates lastHeartbeatAt and keeps finite server totals",
      afterSimultaneous.lastHeartbeatAt instanceof Date &&
        Number.isFinite(afterSimultaneous.activeSeconds) &&
        Number.isFinite(afterSimultaneous.pausedSeconds),
      `last=${afterSimultaneous.lastHeartbeatAt}`,
    );

    /* ---------------- 2. duplicate heartbeat + duplicate pause ---------------- */
    const duplicateHearts = await Promise.all([
      heartbeat(empA.access, { state: "active", reason: "resume" }),
      heartbeat(empA.access, { state: "active", reason: "resume" }),
    ]);
    const afterDupHearts = await Attendance.findOne({ employee: empAId, date: today }).lean();
    ok(
      "6. duplicate identical heartbeats stay idempotent (same one session)",
      duplicateHearts.every((r) => r.status === 200) &&
        afterDupHearts.sessions.length === 1 &&
        String(afterDupHearts.sessions[0]._id) === initialSessionId,
    );

    const duplicatePauses = await Promise.all(
      Array.from({ length: 8 }, () =>
        apiJson("POST", "/api/attendance/pause", {
          access: empA.access,
          body: { reason: "blur" },
        }),
      ),
    );
    const afterPauses = await Attendance.findOne({ employee: empAId, date: today }).lean();
    const openAfterPauses = afterPauses.sessions.filter((s) => !s.end);
    ok(
      "7. concurrent duplicate pause requests succeed with one state transition",
      duplicatePauses.every((r) => r.status === 200) &&
        afterPauses.sessions.length === 2 &&
        openAfterPauses.length === 1 &&
        openAfterPauses[0].state === "paused",
      `statuses=${duplicatePauses.map((r) => r.status).join(",")} sessions=${afterPauses.sessions.length} open=${openAfterPauses.length}`,
    );

    /* ---------------- 3. exact session ownership / closed ids ---------------- */
    await resetAttendance(empAId, empBId);
    const inA2 = await checkIn(empA.access);
    const inB2 = await checkIn(empB.access);
    const aSessionId = String(inA2.body.attendance.sessions[0]._id);
    const bSessionId = String(inB2.body.attendance.sessions[0]._id);
    const beforeB = await Attendance.findOne({ employee: empBId, date: today }).lean();

    const crossEmployee = await heartbeat(empA.access, {
      state: "paused",
      reason: "idle",
      sessionId: bSessionId,
    });
    const afterB = await Attendance.findOne({ employee: empBId, date: today }).lean();
    ok(
      "8. heartbeat cannot target another employee's session id (404, B untouched)",
      crossEmployee.status === 404 &&
        afterB.sessions.length === 1 &&
        String(afterB.sessions[0]._id) === bSessionId &&
        !afterB.sessions[0].end &&
        String(afterB.lastHeartbeatAt) === String(beforeB.lastHeartbeatAt),
      `status=${crossEmployee.status}`,
    );

    const invalidSession = await heartbeat(empA.access, {
      state: "active",
      reason: "resume",
      sessionId: "not-an-object-id",
    });
    ok("9. malformed sessionId is rejected with 400", invalidSession.status === 400);

    const ownSession = await heartbeat(empA.access, {
      state: "paused",
      reason: "idle",
      sessionId: aSessionId,
    });
    const afterOwn = await Attendance.findOne({ employee: empAId, date: today }).lean();
    ok(
      "10. heartbeat targets the caller's open session id and transitions once",
      ownSession.status === 200 &&
        afterOwn.sessions.length === 2 &&
        String(afterOwn.sessions[0]._id) === aSessionId &&
        Boolean(afterOwn.sessions[0].end) &&
        afterOwn.sessions[1].state === "paused" &&
        !afterOwn.sessions[1].end,
      `status=${ownSession.status} sessions=${afterOwn.sessions.length}`,
    );

    const reuseClosed = await heartbeat(empA.access, {
      state: "active",
      reason: "resume",
      sessionId: aSessionId,
    });
    const afterReuse = await Attendance.findOne({ employee: empAId, date: today }).lean();
    ok(
      "11. closed session id is rejected with 409 without creating a session",
      reuseClosed.status === 409 &&
        afterReuse.sessions.length === 2 &&
        !afterReuse.sessions[1].end &&
        afterReuse.sessions[1].state === "paused",
      `status=${reuseClosed.status} sessions=${afterReuse.sessions.length}`,
    );

    const unknownSession = await heartbeat(empA.access, {
      state: "active",
      reason: "resume",
      sessionId: new mongoose.Types.ObjectId().toString(),
    });
    ok("12. unknown session id is rejected with 404", unknownSession.status === 404);

    /* ---------------- 4. stale documents / concurrent writer ---------------- */
    await resetAttendance(empAId);
    await checkIn(empA.access);
    const liveA = await Attendance.findOne({ employee: empAId, date: today });
    const liveAId = liveA._id;
    const liveOpenSessionId = String(liveA.sessions[0]._id);
    const staleSnapshot = await Attendance.findById(liveAId);
    const markerId = new mongoose.Types.ObjectId();
    const markerAt = new Date();
    await Attendance.collection.updateOne(
      { _id: liveAId },
      {
        $push: {
          sessions: {
            _id: markerId,
            start: markerAt,
            end: markerAt,
            state: "active",
            reason: "resume",
          },
        },
        $set: { note: "concurrent-writer-note" },
        $inc: { __v: 7 },
      },
    );

    const staleHeartbeat = await heartbeat(empA.access, {
      state: "paused",
      reason: "blur",
    });
    const afterStale = await Attendance.findById(liveAId).lean();
    const preservedMarker = afterStale.sessions.some(
      (s) => String(s._id) === String(markerId),
    );
    const closedOriginal = afterStale.sessions.find(
      (s) => String(s._id) === liveOpenSessionId,
    );
    const newOpen = afterStale.sessions.find((s) => !s.end);
    ok(
      "13. stale document version + concurrent writer does not cause VersionError",
      staleHeartbeat.status === 200 &&
        afterStale.__v > staleSnapshot.__v,
      `status=${staleHeartbeat.status} staleV=${staleSnapshot.__v} finalV=${afterStale.__v}`,
    );
    ok(
      "14. rollover closes only the targeted session and preserves other sessions/fields",
      preservedMarker &&
        afterStale.note === "concurrent-writer-note" &&
        closedOriginal &&
        Boolean(closedOriginal.end) &&
        afterStale.sessions.length === 3 &&
        Boolean(newOpen) &&
        newOpen.state === "paused",
      `sessions=${afterStale.sessions.length} marker=${preservedMarker} note=${afterStale.note}`,
    );

    const sessionsBeforeSameState = JSON.stringify(afterStale.sessions);
    const sameStateAgain = await heartbeat(empA.access, {
      state: "paused",
      reason: "idle",
    });
    const afterSameStateAgain = await Attendance.findById(liveAId).lean();
    ok(
      "15. same-state heartbeat leaves the sessions array untouched",
      sameStateAgain.status === 200 &&
        JSON.stringify(afterSameStateAgain.sessions) === sessionsBeforeSameState &&
        afterSameStateAgain.note === "concurrent-writer-note",
      `status=${sameStateAgain.status}`,
    );

    /* ---------------- 5. missing/deleted/closed sessions ---------------- */
    await resetAttendance(empAId);
    const noCheckIn = await heartbeat(empA.access, { state: "active", reason: "resume" });
    ok("16. heartbeat with no attendance row returns 400", noCheckIn.status === 400);

    await checkIn(empA.access);
    await Attendance.collection.updateOne(
      { employee: empAId, date: today },
      { $set: { sessions: [] } },
    );
    const missingSessions = await heartbeat(empA.access, {
      state: "active",
      reason: "resume",
    });
    const afterMissing = await Attendance.findOne({ employee: empAId, date: today }).lean();
    ok(
      "17. missing sessions returns 409 gracefully and creates no duplicate session",
      missingSessions.status === 409 && afterMissing.sessions.length === 0,
      `status=${missingSessions.status} sessions=${afterMissing.sessions.length}`,
    );

    await resetAttendance(empAId);
    await checkIn(empA.access);
    const closedRec = await Attendance.findOne({ employee: empAId, date: today }).lean();
    await Attendance.collection.updateOne(
      { _id: closedRec._id },
      { $set: { "sessions.0.end": new Date() } },
    );
    const closedSessionBeat = await heartbeat(empA.access, {
      state: "active",
      reason: "resume",
    });
    const afterClosedSession = await Attendance.findOne({ employee: empAId, date: today }).lean();
    ok(
      "18. closed active session returns 409 and does not open a new session",
      closedSessionBeat.status === 409 &&
        afterClosedSession.sessions.length === 1 &&
        Boolean(afterClosedSession.sessions[0].end),
      `status=${closedSessionBeat.status} sessions=${afterClosedSession.sessions.length}`,
    );

    await resetAttendance(empAId);
    await checkIn(empA.access);
    await Attendance.collection.deleteOne({ employee: empAId, date: today });
    const deletedDoc = await heartbeat(empA.access, { state: "active", reason: "resume" });
    const rowsAfterDelete = await Attendance.countDocuments({ employee: empAId, date: today });
    ok(
      "19. deleted attendance document returns 400 gracefully",
      deletedDoc.status === 400 && rowsAfterDelete === 0,
      `status=${deletedDoc.status} rows=${rowsAfterDelete}`,
    );

    await resetAttendance(empAId);
    await checkIn(empA.access);
    const checkOutForClosed = await apiJson("POST", "/api/attendance/check-out", {
      access: empA.access,
    });
    const beforeClosedBeat = await Attendance.findOne({ employee: empAId, date: today }).lean();
    const beatAfterCheckOut = await heartbeat(empA.access, {
      state: "paused",
      reason: "idle",
    });
    const afterClosedBeat = await Attendance.findOne({ employee: empAId, date: today }).lean();
    ok(
      "20. heartbeat after check-out returns 409 and does not modify the closed day",
      checkOutForClosed.status === 200 &&
        beatAfterCheckOut.status === 409 &&
        afterClosedBeat.checkOut === beforeClosedBeat.checkOut &&
        afterClosedBeat.sessions.length === beforeClosedBeat.sessions.length &&
        afterClosedBeat.sessions.every((s) => Boolean(s.end)),
      `checkout=${checkOutForClosed.status} beat=${beatAfterCheckOut.status}`,
    );

    /* ---------------- 6. timeout gap handling preserved ---------------- */
    await resetAttendance(empAId);
    await checkIn(empA.access);
    const gapRec = await Attendance.findOne({ employee: empAId, date: today }).lean();
    const oldHeartbeat = new Date(gapRec.lastHeartbeatAt.getTime() - 10 * 60 * 1000);
    await Attendance.collection.updateOne(
      { _id: gapRec._id },
      { $set: { lastHeartbeatAt: oldHeartbeat, "sessions.0.start": oldHeartbeat } },
    );
    const gapBeat = await heartbeat(empA.access, { state: "active", reason: "resume" });
    const afterGap = await Attendance.findOne({ employee: empAId, date: today }).lean();
    ok(
      "21. gap > sessionTimeout closes old session at lastHeartbeatAt and opens one new session",
      gapBeat.status === 200 &&
        afterGap.sessions.length === 2 &&
        afterGap.sessions[0].end &&
        afterGap.sessions[0].end.getTime() === oldHeartbeat.getTime() &&
        !afterGap.sessions[1].end &&
        afterGap.sessions[1].start.getTime() > oldHeartbeat.getTime(),
      `status=${gapBeat.status} sessions=${afterGap.sessions.length} oldEnd=${afterGap.sessions[0] && afterGap.sessions[0].end}`,
    );
    ok(
      "22. timeout gap is excluded from activeSeconds",
      afterGap.activeSeconds < 60,
      `activeSeconds=${afterGap.activeSeconds}`,
    );
    let offlineEvent = null;
    for (let i = 0; i < 20 && !offlineEvent; i++) {
      offlineEvent = await AttendanceEvent.findOne({
        employee: empAId,
        date: today,
        type: "offline",
      }).lean();
      if (!offlineEvent) await sleep(50);
    }
    ok("23. offline gap event is recorded", Boolean(offlineEvent));

    /* ---------------- 7. check-out racing active heartbeats ---------------- */
    await resetAttendance(empAId);
    await checkIn(empA.access);
    const raceOps = [];
    for (let i = 0; i < 6; i++) {
      raceOps.push(
        heartbeat(empA.access, {
          state: i % 2 === 0 ? "active" : "paused",
          reason: i % 2 === 0 ? "resume" : "idle",
        }),
      );
    }
    raceOps.push(
      apiJson("POST", "/api/attendance/check-out", {
        access: empA.access,
        body: { lat: 28.6139, lng: 77.209, accuracy: 10 },
      }),
    );
    for (let i = 0; i < 6; i++) {
      raceOps.push(
        heartbeat(empA.access, {
          state: i % 2 === 0 ? "paused" : "active",
          reason: i % 2 === 0 ? "blur" : "resume",
        }),
      );
    }
    const raceResults = await Promise.all(raceOps);
    const raceCheckout = raceResults[6];
    const raceHearts = raceResults.filter((_, idx) => idx !== 6);
    ok(
      "24. check-out during active heartbeats returns 200 and no request returns 500",
      raceCheckout.status === 200 &&
        raceHearts.every((r) => r.status === 200 || r.status === 409),
      `checkout=${raceCheckout.status} hearts=${raceHearts.map((r) => r.status).join(",")}`,
    );

    const afterRace = await Attendance.findOne({ employee: empAId, date: today }).lean();
    const raceExpected = expectedTotals(afterRace.sessions);
    const raceOpen = afterRace.sessions.filter((s) => !s.end);
    ok(
      "25. check-out race leaves no open sessions and consistent computed totals",
      Boolean(afterRace.checkOut) &&
        raceOpen.length === 0 &&
        afterRace.activeSeconds === raceExpected.activeSeconds &&
        afterRace.pausedSeconds === raceExpected.pausedSeconds,
      `open=${raceOpen.length} active=${afterRace.activeSeconds}/${raceExpected.activeSeconds} paused=${afterRace.pausedSeconds}/${raceExpected.pausedSeconds}`,
    );

    const raceSnapshot = JSON.stringify({
      checkOut: afterRace.checkOut,
      sessions: afterRace.sessions,
      activeSeconds: afterRace.activeSeconds,
      pausedSeconds: afterRace.pausedSeconds,
    });
    const beatAfterRace = await heartbeat(empA.access, {
      state: "paused",
      reason: "idle",
    });
    const afterRaceBeat = await Attendance.findOne({ employee: empAId, date: today }).lean();
    ok(
      "26. heartbeat after the check-out race is rejected and cannot resurrect a session",
      beatAfterRace.status === 409 &&
        JSON.stringify({
          checkOut: afterRaceBeat.checkOut,
          sessions: afterRaceBeat.sessions,
          activeSeconds: afterRaceBeat.activeSeconds,
          pausedSeconds: afterRaceBeat.pausedSeconds,
        }) === raceSnapshot,
      `status=${beatAfterRace.status}`,
    );

    /* ---------------- 8. concurrent duplicate check-outs ---------------- */
    await resetAttendance(empAId);
    await checkIn(empA.access);
    const [dupOut1, dupOut2] = await Promise.all([
      apiJson("POST", "/api/attendance/check-out", { access: empA.access }),
      apiJson("POST", "/api/attendance/check-out", { access: empA.access }),
    ]);
    const afterDupOut = await Attendance.findOne({ employee: empAId, date: today }).lean();
    const dupOutStatuses = [dupOut1.status, dupOut2.status].sort((a, b) => a - b).join(",");
    ok(
      "27. concurrent duplicate check-outs: exactly one 200 and one 409, no open sessions",
      dupOutStatuses === "200,409" &&
        Boolean(afterDupOut.checkOut) &&
        afterDupOut.sessions.every((s) => Boolean(s.end)),
      `statuses=${dupOutStatuses}`,
    );
  } finally {
    await new Promise((r) => server.close(r));
    await disconnectDB();
    await mem.stop();
  }

  console.log("\n" + (fail === 0 ? "ALL PASS" : "FAILURES") + ": " + pass + " passed, " + fail + " failed");
  if (fails.length) console.log("Failed:\n - " + fails.join("\n - "));
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
