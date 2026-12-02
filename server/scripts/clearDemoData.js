const { connectDB, disconnectDB } = require('../config/database');
const User = require('../models/User');
const Employee = require('../models/Employee');

async function clear() {
  await connectDB();
  await User.deleteMany({ email: /cyethack\.demo/ });
  await Employee.deleteMany({ employeeId: /DEMO-/ });
  console.log('Cleared demo data');
  await disconnectDB();
}

clear().catch(console.error);