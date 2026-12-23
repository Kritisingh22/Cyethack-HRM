/* Development seed — creates users for every role plus real HR data.
 * Run with: npm run seed. Account passwords are supplied through server/.env.
 *
 * This seed is IDEMPOTENT and SAFE for existing data:
 *  - It never drops the database and never deletes existing collections.
 *  - It uses updateOne({...}, { $setOnInsert: ... }, { upsert: true }) so
 *    existing records are matched and skipped, never overwritten.
 *  - User passwords and sensitive employee fields are only written on INSERT
 *    ($setOnInsert); an existing account is never re-hashed or re-written.
 *  - Reports inserted / updated / skipped / failed records per collection. */
'use strict';

const cfg = require("../config/env");
const { connectDB, disconnectDB, mongoose } = require("../config/database");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Employee = require("../models/Employee");
const Department = require("../models/Department");
const Designation = require("../models/Designation");
const Leave = require("../models/Leave");
const Attendance = require("../models/Attendance");
const Payroll = require("../models/Payroll");
const SalaryStructure = require("../models/SalaryStructure");
const Hiring = require("../models/Hiring");
const Performance = require("../models/Performance");
const Project = require("../models/Project");
const Notice = require("../models/Notice");
const Ticket = require("../models/Ticket");
const Offboarding = require("../models/Offboarding");
const AttendanceSettings = require("../models/AttendanceSettings");

// dev login accounts (email → role). employeeId links them to an Employee row.
const passwordFor = (employeeId) =>
  cfg.INITIAL_PASSWORDS[`INITIAL_PASSWORD_${employeeId}`] || cfg.SEED_ACCOUNT_PASSWORD;

const DEV_USERS = [
  {
    employeeId: "CY0000SA001",
    fullName: "Super Admin",
    email: "superadmin@cyethack.com",
    role: "SUPER_ADMIN",
    department: "Administration",
    designation: "Super Admin",
  },
  {
    employeeId: "CY0000AD001",
    fullName: "Admin User",
    email: "admin@cyethack.com",
    role: "ADMIN",
    department: "Administration",
    designation: "Admin",
  },
  {
    employeeId: "CY0125JS201",
    fullName: "Jaya Sahu",
    email: "jaya.sahu@cyethack.com",
    role: "HR",
    department: "Human Resources",
    designation: "HR",
  },
  {
    employeeId: "CY0824SD301",
    fullName: "Surya Dev Diwedi",
    email: "surya.dwivedi@cyethack.com",
    role: "MANAGER",
    department: "Project Management",
    designation: "Project Manager",
  },
  {
    employeeId: "CY0125SS100",
    fullName: "Sanu Sharma",
    email: "sanu.sharma@cyethack.com",
    role: "HR",
    department: "Human Resources",
    designation: "HR Business Partner",
  },
  {
    employeeId: "CY0525RS109",
    fullName: "Gangarapu Rohith Sai Ganesh",
    email: "rohith.sai@cyethack.com",
    role: "EMPLOYEE",
    department: "Engineering",
    designation: "Django Developer",
  },
  {
    employeeId: "CY0226AR110",
    fullName: "Athul Rajagopalan P",
    email: "athul.raja@cyethack.com",
    role: "EMPLOYEE",
    department: "Engineering",
    designation: "Django Developer",
  },
  {
    employeeId: "CY0626AD111",
    fullName: "Aman Dange",
    email: "aman.dange@cyethack.com",
    role: "EMPLOYEE",
    department: "Engineering",
    designation: "Django Developer",
  },
  {
    employeeId: "CY0726SS112",
    fullName: "Sanal Sabu",
    email: "sanal.sabu@cyethack.com",
    role: "EMPLOYEE",
    department: "Engineering",
    designation: "Django Developer",
  },
];

const BLOOD_GROUPS = ["A+", "O+", "B+", "AB+", "A-", "O-"];
const WORK_MODES = ["On-site", "Hybrid", "Remote", "Work from Home"];

// employee directory (mirrors the portal's shape). manager = manager's employeeId.
const EMPLOYEES = [
  {
    employeeId: "CY0000SA001",
    fullName: "Super Admin",
    email: "superadmin@cyethack.com",
    department: "Administration",
    designation: "Super Admin",
    manager: null,
    location: "Work from Home",
    workMode: "Work from Home",
    bloodGroup: "O+",
    assignedHrId: null,
    salary: 0,
    status: "Active",
    joiningDate: "2024-01-01",
    bankName: "HDFC Bank",
    accountNumber: "50100000000001",
    ifsc: "HDFC0000001",
    accountHolderName: "Super Admin",
  },
  {
    employeeId: "CY0000AD001",
    fullName: "Admin User",
    email: "admin@cyethack.com",
    department: "Administration",
    designation: "Admin",
    manager: null,
    location: "Work from Home",
    workMode: "Work from Home",
    bloodGroup: "A+",
    assignedHrId: null,
    salary: 0,
    status: "Active",
    joiningDate: "2024-01-01",
    bankName: "ICICI Bank",
    accountNumber: "00010000000001",
    ifsc: "ICIC0000001",
    accountHolderName: "Admin User",
  },
  {
    employeeId: "CY0125JS201",
    fullName: "Jaya Sahu",
    email: "jaya.sahu@cyethack.com",
    department: "Human Resources",
    designation: "HR",
    manager: null,
    location: "Work from Home",
    workMode: "Work from Home",
    bloodGroup: "O+",
    assignedHrId: "CY0125JS201",
    salary: 15000,
    status: "Active",
    joiningDate: "2025-01-06",
    bankName: "HDFC Bank",
    accountNumber: "50100123456789",
    ifsc: "HDFC0001234",
    accountHolderName: "Jaya Sahu",
  },
  {
    employeeId: "CY0125SS100",
    fullName: "Sanu Sharma",
    email: "sanu.sharma@cyethack.com",
    department: "Human Resources",
    designation: "HR Business Partner",
    manager: null,
    location: "Work from Home",
    workMode: "Work from Home",
    bloodGroup: "O+",
    assignedHrId: "CY0125JS201",
    salary: 25000,
    status: "Active",
    joiningDate: "2025-01-15",
    bankName: "HDFC Bank",
    accountNumber: "50100123456790",
    ifsc: "HDFC0001234",
    accountHolderName: "Sanu Sharma",
  },
  {
    employeeId: "CY0824SD301",
    fullName: "Surya Dev Diwedi",
    email: "surya.dwivedi@cyethack.com",
    department: "Project Management",
    designation: "Project Manager",
    manager: null,
    location: "Work from Home",
    workMode: "Hybrid",
    bloodGroup: "A+",
    assignedHrId: "CY0125JS201",
    salary: 20000,
    status: "Active",
    joiningDate: "2024-01-08",
    bankName: "ICICI Bank",
    accountNumber: "012301543210",
    ifsc: "ICIC0000123",
    accountHolderName: "Surya Dev Diwedi",
  },
  {
    employeeId: "CY0525RS109",
    fullName: "Gangarapu Rohith Sai Ganesh",
    email: "rohith.sai@cyethack.com",
    department: "Engineering",
    designation: "Django Developer",
    manager: "CY0824SD301",
    location: "Client site",
    workMode: "On-site",
    bloodGroup: "B+",
    assignedHrId: "CY0125JS201",
    salary: 15000,
    status: "Active",
    joiningDate: "2025-11-05",
    bankName: "State Bank of India",
    accountNumber: "32456789012",
    ifsc: "SBIN0001234",
    accountHolderName: "Gangarapu Rohith Sai Ganesh",
  },
  {
    employeeId: "CY0226AR110",
    fullName: "Athul Rajagopalan P",
    email: "athul.raja@cyethack.com",
    department: "Engineering",
    designation: "Django Developer",
    manager: "CY0824SD301",
    location: "Client site",
    workMode: "Remote",
    bloodGroup: "AB+",
    assignedHrId: "CY0125JS201",
    salary: 15000,
    status: "Active",
    joiningDate: "2026-02-02",
    bankName: "Axis Bank",
    accountNumber: "917010012345678",
    ifsc: "UTIB0001234",
    accountHolderName: "Athul Rajagopalan P",
  },
  {
    employeeId: "CY0626AD111",
    fullName: "Aman Dange",
    email: "aman.dange@cyethack.com",
    department: "Engineering",
    designation: "Django Developer",
    manager: "CY0824SD301",
    location: "Client site",
    workMode: "Hybrid",
    bloodGroup: "O-",
    assignedHrId: "CY0125JS201",
    salary: 25000,
    status: "Active",
    joiningDate: "2026-01-06",
    bankName: "Kotak Mahindra Bank",
    accountNumber: "2311234567",
    ifsc: "KKBK0001234",
    accountHolderName: "Aman Dange",
  },
  {
    employeeId: "CY0726SS112",
    fullName: "Sanal Sabu",
    email: "sanal.sabu@cyethack.com",
    department: "Engineering",
    designation: "Django Developer",
    manager: "CY0824SD301",
    location: "Client site",
    workMode: "On-site",
    bloodGroup: "A-",
    assignedHrId: "CY0125JS201",
    salary: 25000,
    status: "Active",
    joiningDate: "2026-07-25",
    bankName: "Punjab National Bank",
    accountNumber: "0123000100123456",
    ifsc: "PUNB0001234",
    accountHolderName: "Sanal Sabu",
  },
];

// ---------------------------------------------------------------------------
// Idempotent upsert helper
// ---------------------------------------------------------------------------
const stats = {
  inserted: 0,
  updated: 0,
  skipped: 0,
  failed: 0,
  byCollection: {},
};

function collectionStats(name) {
  if (!stats.byCollection[name]) {
    stats.byCollection[name] = { inserted: 0, updated: 0, skipped: 0, failed: 0 };
  }
  return stats.byCollection[name];
}

/**
 * Insert a document only when it does not already exist.
 * `filter` is the uniqueness criterion (e.g. { email }, { employeeId },
 * { nameLower }, { departmentId, nameLower }).
 * `doc` is the full document written only on insert ($setOnInsert).
 * `setFields` (optional) are the only fields updated on a match; keep it empty
 * for passwords and sensitive employee data so existing records are never
 * overwritten. Returns { action: 'inserted'|'updated'|'skipped'|'failed' }.
 */
async function upsertOne(Model, collectionName, filter, doc, setFields = {}) {
  const c = collectionStats(collectionName);
  try {
    const res = await Model.updateOne(
      filter,
      { $setOnInsert: doc, $set: setFields },
      { upsert: true, setDefaultsOnInsert: true },
    );
    if (res.upserted) {
      c.inserted += 1;
      stats.inserted += 1;
      return { action: "inserted", id: res.upserted._id };
    }
    if (res.matchedCount === 1) {
      if (res.modifiedCount > 0) {
        c.updated += 1;
        stats.updated += 1;
        return { action: "updated" };
      }
      c.skipped += 1;
      stats.skipped += 1;
      return { action: "skipped" };
    }
    c.skipped += 1;
    stats.skipped += 1;
    return { action: "skipped" };
  } catch (error) {
    c.failed += 1;
    stats.failed += 1;
    return { action: "failed", error: error.message };
  }
}

// ---------------------------------------------------------------------------
// Seed logic (runs against an ALREADY-CONNECTED database). Exported for tests.
// ---------------------------------------------------------------------------
async function seedDatabase() {
  if (!cfg.SEED_ACCOUNT_PASSWORD) {
    throw new Error('Set SEED_ACCOUNT_PASSWORD before running the development seed.');
  }

  // ---------- Master data: departments (unique by nameLower) ----------
  const deptNames = Array.from(
    new Set(EMPLOYEES.map((e) => e.department).filter(Boolean)),
  ).sort();
  await Promise.all(
    deptNames.map((name) =>
      upsertOne(Department, "Departments",
        { nameLower: String(name).trim().toLowerCase() },
        {
          name,
          nameLower: String(name).trim().toLowerCase(),
          description: "",
          isActive: true,
          order: 0,
          createdBy: "seed",
        }),
    ),
  );
  const deptNameToId = new Map();
  for (const d of await Department.find({}, "name _id")) {
    deptNameToId.set(d.name, d._id);
  }

  // ---------- Master data: designations (unique by departmentId + nameLower) ----------
  const desigPairs = [];
  const seenDesig = new Set();
  for (const e of EMPLOYEES) {
    if (!e.department || !e.designation) continue;
    const key = `${e.department}|${e.designation}`;
    if (seenDesig.has(key)) continue;
    seenDesig.add(key);
    desigPairs.push({ department: e.department, designation: e.designation });
  }
  await Promise.all(
    desigPairs.map(({ department, designation }) =>
      upsertOne(Designation, "Designations",
        {
          departmentId: deptNameToId.get(department),
          nameLower: String(designation).trim().toLowerCase(),
        },
        {
          name: designation,
          nameLower: String(designation).trim().toLowerCase(),
          departmentId: deptNameToId.get(department),
          description: "",
          isActive: true,
          order: 0,
          createdBy: "seed",
        }),
    ),
  );
  const deptIdToName = new Map([...deptNameToId.entries()].map(([name, id]) => [id, name]));
  const desigNameToId = new Map();
  for (const d of await Designation.find({}, "name departmentId _id")) {
    desigNameToId.set(`${deptIdToName.get(d.departmentId)}|${d.name}`, d._id);
  }

  // ---------- Employees (unique by employeeId) ----------
  await Promise.all(
    EMPLOYEES.map((e) =>
      upsertOne(Employee, "Employees",
        { employeeId: e.employeeId },
        {
          employeeId: e.employeeId,
          fullName: e.fullName,
          email: e.email ? String(e.email).toLowerCase() : undefined,
          department: e.department,
          designation: e.designation,
          manager: e.manager,
          location: e.location,
          workMode: e.workMode,
          bloodGroup: e.bloodGroup,
          assignedHrId: e.assignedHrId,
          salary: e.salary,
          status: e.status,
          joiningDate: e.joiningDate ? new Date(e.joiningDate) : undefined,
          bankName: e.bankName,
          accountNumber: e.accountNumber,
          ifsc: e.ifsc,
          accountHolderName: e.accountHolderName,
          departmentId: e.department ? deptNameToId.get(e.department) : null,
          designationId: e.department && e.designation
            ? desigNameToId.get(`${e.department}|${e.designation}`)
            : null,
        },
        // Never update an existing employee record in place.
        {},
      ),
    ),
  );
  const empById = new Map();
  for (const emp of await Employee.find({}, "employeeId _id user")) {
    empById.set(emp.employeeId, emp);
  }

  // ---------- Users (unique by email; passwordHash only written on insert) ----------
  await Promise.all(
    DEV_USERS.map(async (u) => {
      const password = passwordFor(u.employeeId);
      const passwordHash = await bcrypt.hash(password, cfg.BCRYPT_ROUNDS);
      const email = String(u.email).toLowerCase();
      return upsertOne(User, "Users",
        { email },
        {
          fullName: u.fullName,
          email,
          role: u.role,
          department: u.department,
          designation: u.designation,
          status: "active",
          isVerified: true,
          ...(u.employeeId ? { employeeId: u.employeeId } : {}),
          passwordHash,
        },
        // Never overwrite an existing user's password or identity fields.
        {},
      );
    }),
  );
  const userByEmail = new Map();
  const userByEmployeeId = new Map();
  for (const u of await User.find({}, "email employeeId _id")) {
    userByEmail.set(u.email, u);
    if (u.employeeId) userByEmployeeId.set(u.employeeId, u);
  }

  // ---------- Link employees to their login account (additive, never overwrite) ----------
  let linkedEmployees = 0;
  for (const u of DEV_USERS) {
    if (!u.employeeId) continue;
    const emp = empById.get(u.employeeId);
    const user = userByEmployeeId.get(u.employeeId);
    if (emp && user && !emp.user) {
      const res = await Employee.updateOne(
        { employeeId: u.employeeId, user: null },
        { $set: { user: user._id } },
      );
      if (res.modifiedCount > 0) linkedEmployees += 1;
    }
  }

  // Named references for the sample data below.
  const hrUser = userByEmployeeId.get("CY0125JS201"); // Jaya
  const managerUser = userByEmployeeId.get("CY0824SD301"); // Surya
  const employeeUser = userByEmployeeId.get("CY0525RS109"); // Rohith
  const getEmp = (employeeId) => empById.get(employeeId);
  const eRohith = getEmp("CY0525RS109");
  const eAthul = getEmp("CY0226AR110");
  const eSurya = getEmp("CY0824SD301");
  const eAman = getEmp("CY0626AD111");
  const eSanal = getEmp("CY0726SS112");

  if (!hrUser || !managerUser || !employeeUser ||
    !eRohith || !eAthul || !eSurya || !eAman || !eSanal) {
    throw new Error("Required seed users/employees are missing after master-data upsert.");
  }

  // ---------- Sample leave (unique by employee + type + from + to) ----------
  const sampleApprover = {
    approvalAuthority: "Manager",
    assignedApprover: managerUser._id,
    assignedApproverRole: managerUser.role,
    applicantRole: "EMPLOYEE",
  };
  await upsertOne(Leave, "Leaves",
    { employee: eRohith._id, type: "Casual Leave", from: new Date("2026-10-20"), to: new Date("2026-10-21") },
    { employee: eRohith._id, requestedBy: hrUser._id, type: "Casual Leave", from: new Date("2026-10-20"), to: new Date("2026-10-21"), days: 2, reason: "Personal", status: "Pending", ...sampleApprover },
  );
  await upsertOne(Leave, "Leaves",
    { employee: eRohith._id, type: "Sick Leave", from: new Date("2026-10-22"), to: new Date("2026-10-22") },
    { employee: eRohith._id, requestedBy: employeeUser._id, type: "Sick Leave", from: new Date("2026-10-22"), to: new Date("2026-10-22"), days: 1, reason: "Fever", status: "Pending", ...sampleApprover },
  );
  await upsertOne(Leave, "Leaves",
    { employee: eAthul._id, type: "Earned Leave", from: new Date("2026-09-28"), to: new Date("2026-09-30") },
    { employee: eAthul._id, type: "Earned Leave", from: new Date("2026-09-28"), to: new Date("2026-09-30"), days: 3, reason: "Trip", status: "Approved", ...sampleApprover },
  );
  await upsertOne(Leave, "Leaves",
    { employee: eAthul._id, type: "Casual Leave", from: new Date("2026-11-01"), to: new Date("2026-11-02") },
    { employee: eAthul._id, requestedBy: employeeUser._id, type: "Casual Leave", from: new Date("2026-11-01"), to: new Date("2026-11-02"), days: 2, reason: "Personal", status: "Pending", ...sampleApprover },
  );

  // ---------- Sample attendance (unique by employee + date) ----------
  await upsertOne(Attendance, "Attendance",
    { employee: eRohith._id, date: "2026-09-10" },
    { employee: eRohith._id, date: "2026-09-10", status: "present", checkIn: "09:05 AM" },
  );
  await upsertOne(Attendance, "Attendance",
    { employee: eAthul._id, date: "2026-09-10" },
    { employee: eAthul._id, date: "2026-09-10", status: "wfh", checkIn: "09:30 AM" },
  );

  // ---------- Attendance settings (singleton, initialized once) ----------
  await upsertOne(AttendanceSettings, "AttendanceSettings",
    { _id: "singleton" },
    {
      _id: "singleton",
      officeLat: 28.6139,
      officeLng: 77.2090,
      radiusMeters: 200,
      workStart: "09:00",
      workEnd: "18:00",
      minActiveHours: 8,
      blockOutsideLocation: true,
      idleMinutes: 5,
      heartbeatIntervalSeconds: 30,
      sessionTimeoutSeconds: 90,
      updatedBy: hrUser._id,
      updatedAt: new Date(),
    },
  );

  // Richer sample attendance for yesterday / day before (not "today").
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const dayBefore = new Date(Date.now() - 172800000).toISOString().slice(0, 10);
  await upsertOne(Attendance, "Attendance",
    { employee: eRohith._id, date: yesterday },
    {
      employee: eRohith._id, date: yesterday, status: "present", checkIn: "09:05",
      checkInDetail: { lat: 28.6139, lng: 77.209, accuracy: 12, ip: "10.0.0.5",
        device: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        capturedAt: new Date(`${yesterday}T09:05:00Z`) },
      geofence: { inRange: true, distanceMeters: 15 },
      consentGiven: true, consentAt: new Date(`${yesterday}T09:05:00Z`),
      sessions: [
        { start: new Date(`${yesterday}T09:05:00Z`), end: new Date(`${yesterday}T12:00:00Z`), state: "active", reason: "check-in" },
        { start: new Date(`${yesterday}T12:00:00Z`), end: new Date(`${yesterday}T13:00:00Z`), state: "paused", reason: "idle" },
        { start: new Date(`${yesterday}T13:00:00Z`), end: new Date(`${yesterday}T17:50:00Z`), state: "active", reason: "resume" },
      ],
      activeSeconds: 17100,
      pausedSeconds: 3600,
      lastHeartbeatAt: new Date(`${yesterday}T17:50:00Z`),
    },
  );
  await upsertOne(Attendance, "Attendance",
    { employee: eAthul._id, date: dayBefore },
    {
      employee: eAthul._id, date: dayBefore, status: "outside-location", checkIn: "09:20",
      checkInDetail: { lat: 28.62, lng: 77.22, accuracy: 15, ip: "10.0.0.8",
        device: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        capturedAt: new Date(`${dayBefore}T09:20:00Z`) },
      geofence: { inRange: false, distanceMeters: 450 },
      consentGiven: true, consentAt: new Date(`${dayBefore}T09:20:00Z`),
      sessions: [
        { start: new Date(`${dayBefore}T09:20:00Z`), end: new Date(`${dayBefore}T17:30:00Z`), state: "active", reason: "check-in" },
      ],
      activeSeconds: 29400,
      pausedSeconds: 0,
      checkOut: "17:30",
      checkOutDetail: { lat: 28.62, lng: 77.22, accuracy: 15, ip: "10.0.0.8",
        device: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        capturedAt: new Date(`${dayBefore}T17:30:00Z`) },
      lastHeartbeatAt: new Date(`${dayBefore}T17:30:00Z`),
    },
  );

  // ---------- Sample payroll (unique by employee + period; net computed) ----------
  await upsertOne(Payroll, "Payroll",
    { employee: eRohith._id, period: "2026-08" },
    {
      employee: eRohith._id, period: "2026-08", gross: 25000,
      deductions: { pf: 4500, tds: 5000, esi: 0 },
      net: 25000 - 4500 - 5000,
      status: "Paid", payDate: new Date("2026-09-01"),
      paymentMode: "Bank Transfer", transactionId: "TXN20260901001",
      reference: "SAL-AUG-2026-CY0525RS109", utr: "UTR2026090100123456",
    },
  );
  await upsertOne(Payroll, "Payroll",
    { employee: eAthul._id, period: "2026-08" },
    {
      employee: eAthul._id, period: "2026-08", gross: 75000,
      deductions: { pf: 4500, tds: 5000, esi: 0 },
      net: 75000 - 4500 - 5000,
      status: "Approved", paymentMode: "Bank Transfer",
      transactionId: "TXN20260901002",
      reference: "SAL-AUG-2026-CY0226AR110", utr: "UTR2026090100223456",
    },
  );

  // ---------- Sample salary structures (unique by employee + effectiveFrom) ----------
  await upsertOne(SalaryStructure, "SalaryStructures",
    { employee: eRohith._id, effectiveFrom: new Date("2026-01-01") },
    { employee: eRohith._id, basic: 15000, hra: 5000, allowances: { transport: 2000, medical: 1500 }, deductions: { pf: 1800, tds: 2000 }, effectiveFrom: new Date("2026-01-01"), isActive: true },
  );
  await upsertOne(SalaryStructure, "SalaryStructures",
    { employee: eAthul._id, effectiveFrom: new Date("2026-01-01") },
    { employee: eAthul._id, basic: 50000, hra: 15000, allowances: { transport: 3000, medical: 2000, special: 5000 }, deductions: { pf: 3600, tds: 8000 }, effectiveFrom: new Date("2026-01-01"), isActive: true },
  );
  await upsertOne(SalaryStructure, "SalaryStructures",
    { employee: eAman._id, effectiveFrom: new Date("2026-01-01") },
    { employee: eAman._id, basic: 20000, hra: 8000, allowances: { transport: 2000, medical: 1500 }, deductions: { pf: 2400, tds: 3000 }, effectiveFrom: new Date("2026-01-01"), isActive: true },
  );
  await upsertOne(SalaryStructure, "SalaryStructures",
    { employee: eSanal._id, effectiveFrom: new Date("2026-01-01") },
    { employee: eSanal._id, basic: 20000, hra: 8000, allowances: { transport: 2000, medical: 1500 }, deductions: { pf: 2400, tds: 3000 }, effectiveFrom: new Date("2026-01-01"), isActive: true },
  );

  // ---------- Sample hiring (unique by jobId) ----------
  await upsertOne(Hiring, "Hirings",
    { jobId: "JOB-101" },
    { jobId: "JOB-101", title: "Django Developer", department: "Engineering", openings: 2, status: "Open", createdBy: hrUser._id,
      candidates: [{ name: "Ishaan Malhotra", email: "ishaan.m@example.com", stage: "Interview", source: "LinkedIn" }] },
  );
  await upsertOne(Hiring, "Hirings",
    { jobId: "JOB-102" },
    { jobId: "JOB-102", title: "Project Manager", department: "Project Management", openings: 1, status: "Open", createdBy: hrUser._id, candidates: [] },
  );

  // ---------- Sample performance reviews (unique by employee + cycle) ----------
  await upsertOne(Performance, "Performances",
    { employee: eRohith._id, cycle: "2026-H1" },
    { employee: eRohith._id, cycle: "2026-H1", rating: 4, managerFeedback: "Strong delivery on Django projects.", status: "Finalized", reviewedBy: hrUser._id,
      goals: [{ title: "Ship dashboard", weightage: 40, target: "100%", achieved: "100%", status: "Achieved" }] },
  );
  await upsertOne(Performance, "Performances",
    { employee: eAthul._id, cycle: "2026-H1" },
    { employee: eAthul._id, cycle: "2026-H1", rating: 3, managerFeedback: "Good, room to grow on reporting.", status: "Submitted", reviewedBy: managerUser._id },
  );

  // ---------- Sample projects (unique by projectId) ----------
  await upsertOne(Project, "Projects",
    { projectId: "PRJ-001" },
    { projectId: "PRJ-001", name: "Client Portal", status: "Active", manager: eSurya._id,
      members: [eRohith._id, eAthul._id], progress: 45, createdBy: hrUser._id,
      tasks: [{ title: "API Development", status: "In Progress" }] },
  );
  await upsertOne(Project, "Projects",
    { projectId: "PRJ-002" },
    { projectId: "PRJ-002", name: "HR Portal", status: "Active", manager: eSurya._id,
      members: [eAman._id], progress: 80, createdBy: hrUser._id },
  );

  // ---------- Sample notices (unique by title) ----------
  await upsertOne(Notice, "Notices",
    { title: "Diwali Holiday" },
    { title: "Diwali Holiday", body: "Office closed 1–2 Nov for Diwali.", audience: "all", pinned: true, author: hrUser._id },
  );
  await upsertOne(Notice, "Notices",
    { title: "Managers sync" },
    { title: "Managers sync", body: "Monthly managers review on Friday.", audience: "managers", author: hrUser._id },
  );

  // ---------- Sample helpdesk ticket (unique by subject) ----------
  await upsertOne(Ticket, "Tickets",
    { subject: "Laptop slow" },
    { subject: "Laptop slow", ticketId: "TKT-SEED-0001", description: "Please check my laptop performance.", category: "IT", priority: "Medium", status: "Open", raisedBy: employeeUser._id },
  );

  // ---------- Sample offboarding (unique by employee) ----------
  await upsertOne(Offboarding, "Offboardings",
    { employee: eSanal._id },
    { employee: eSanal._id, initiatedBy: hrUser._id, reason: "Resignation", lastWorkingDate: new Date("2026-10-15"), status: "In Progress" },
  );

  return {
    users: userByEmail,
    employees: empById,
    stats,
    linkedEmployees,
  };
}

// ---------------------------------------------------------------------------
// CLI runner: connect, seed, print report, disconnect.
// ---------------------------------------------------------------------------
function printReport() {
  console.log("\nSeed report (idempotent — existing records preserved):");
  let totalInserted = 0, totalUpdated = 0, totalSkipped = 0, totalFailed = 0;
  for (const [name, c] of Object.entries(stats.byCollection)) {
    console.log(
      `  ${name.padEnd(18)} inserted=${String(c.inserted).padStart(3)} ` +
      `updated=${String(c.updated).padStart(3)} skipped=${String(c.skipped).padStart(3)} failed=${String(c.failed).padStart(3)}`,
    );
    totalInserted += c.inserted;
    totalUpdated += c.updated;
    totalSkipped += c.skipped;
    totalFailed += c.failed;
  }
  console.log(
    `  TOTAL            inserted=${String(totalInserted).padStart(3)} ` +
    `updated=${String(totalUpdated).padStart(3)} skipped=${String(totalSkipped).padStart(3)} failed=${String(totalFailed).padStart(3)}`,
  );
}

async function run() {
  if (cfg.isProd && !cfg.FORCE_SEED) {
    console.error(
      "Refusing to seed in production. Set FORCE_SEED=true to override (not recommended).",
    );
    process.exitCode = 1;
    return;
  }

  try {
    await connectDB();
    console.log(
      `MongoDB connected: ${mongoose.connection.name} @ ${mongoose.connection.host}`,
    );
    await seedDatabase();
    printReport();
    if (stats.failed > 0) {
      console.error("Seed completed with one or more failed records.");
      process.exitCode = 1;
    }
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    try {
      await disconnectDB();
    } catch {
      /* disconnect errors should not mask the seed result */
    }
  }
}

module.exports = { seedDatabase, DEV_USERS, EMPLOYEES };

if (require.main === module) {
  run().catch((error) => {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  });
}
