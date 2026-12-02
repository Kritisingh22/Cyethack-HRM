'use strict';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb+srv://user:pass@cluster.example.mongodb.net/cyethack_hr';

const assert = require('node:assert/strict');
const { connectDB, mongoose } = require('../config/database');

(async () => {
  const connection = mongoose.connection;
  const originalConnect = mongoose.connect;

  mongoose.connect = async () => {
    connection.readyState = 1;
    connection.host = 'resolved-member.cluster.example.mongodb.net';
    connection.port = 27017;
    connection.name = 'cyethack_hr';
    return mongoose;
  };

  try {
    await connectDB();
    connection.name = 'unexpected_db';
    await assert.rejects(
      connectDB(),
      /Connected MongoDB target does not match the configured database/,
    );
    console.log('SRV MongoDB target validation test passed.');
  } finally {
    mongoose.connect = originalConnect;
    connection.readyState = 0;
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
