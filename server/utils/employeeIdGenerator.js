/**
 * Employee ID Generator
 * 
 * Format: CY<YYMM><INITIALS><SERIAL>
 * Example: CY0125JS201
 * - CY: Company prefix
 * - YYMM: Joining year/month (e.g., 0125 = January 2025)
 * - INITIALS: First letter of first name + first letter of last name
 * - SERIAL: Prefix-specific sequence (minimum 3 digits)
 * 
 * Serials are allocated atomically per date/name prefix. They never wrap, so
 * deleting an employee cannot make a previously issued ID available again.
 */

const Counter = require('../models/Counter');

/**
 * Extract initials from full name
 * Takes first letter of first name and first letter of last name
 * @param {string} fullName 
 * @returns {string} Two uppercase initials
 */
function getInitials(fullName) {
  if (!fullName) return 'XX';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase().padEnd(2, 'X');
  }
  const first = parts[0].charAt(0).toUpperCase();
  const last = parts[parts.length - 1].charAt(0).toUpperCase();
  return first + last;
}

/**
 * Generate the date prefix from joining date
 * Format: YYMM (e.g., 0125 for January 2025)
 * @param {Date|string} joiningDate 
 * @returns {string} YYMM format
 */
function getDatePrefix(joiningDate) {
  const date = new Date(joiningDate);
  const year = date.getFullYear().toString().slice(-2).padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  return year + month;
}

/**
 * Generate the next serial number for an employee-ID prefix.
 * Uses atomic counter increment
 * @param {string} prefix
 * @returns {Promise<number>}
 */
async function getNextSerial(prefix) {
  const counterKey = `employee-id:${prefix}`;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const counter = await Counter.findByIdAndUpdate(
        counterKey,
        { $inc: { seq: 1 } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );
      return counter.seq;
    } catch (error) {
      // Concurrent first-time upserts can race on the counter's _id index.
      if (error.code !== 11000 || attempt === 4) throw error;
    }
  }
}

/**
 * Generate a complete employee ID
 * @param {Object} params
 * @param {string} params.fullName - Employee's full name
 * @param {Date|string} params.joiningDate - Joining date
 * @param {string} params.department - Department name
 * @returns {Promise<string>} Generated employee ID
 */
async function generateEmployeeId({ fullName, joiningDate }) {
  const initials = getInitials(fullName);
  const datePrefix = getDatePrefix(joiningDate);
  const prefix = `CY${datePrefix}${initials}`;
  const serial = await getNextSerial(prefix);
  const serialStr = serial.toString().padStart(3, '0');

  return `${prefix}${serialStr}`;
}

/**
 * Check if an employee ID already exists
 * @param {string} employeeId 
 * @returns {Promise<boolean>}
 */
async function employeeIdExists(employeeId) {
  const Employee = require('../models/Employee');
  const User = require('../models/User');
  const [employee, user] = await Promise.all([
    Employee.exists({ employeeId }),
    User.exists({ employeeId }),
  ]);
  return !!(employee || user);
}

/**
 * Generate a unique employee ID with collision handling
 * @param {Object} params 
 * @param {number} maxRetries 
 * @returns {Promise<string>}
 */
async function generateUniqueEmployeeId(params, maxRetries = 10000) {
  for (let i = 0; i < maxRetries; i++) {
    const id = await generateEmployeeId(params);
    const exists = await employeeIdExists(id);
    if (!exists) return id;
  }
  throw new Error('Unable to generate unique employee ID after maximum retries');
}

module.exports = {
  generateEmployeeId,
  generateUniqueEmployeeId,
  getInitials,
  getDatePrefix,
  getNextSerial,
  employeeIdExists,
};