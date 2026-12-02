/* MongoDB connection via the validated, centrally selected environment config. */
'use strict';

const mongoose = require('mongoose');
const cfg = require('./env');

mongoose.set('strictQuery', true);

function assertUriAllowed(uri) {
  if (cfg.NODE_ENV === 'test') return;
  if (uri !== cfg.MONGODB_URI) {
    throw new Error('Refusing to connect to a MongoDB URI outside the configured MONGODB_URI.');
  }
}

function assertConnectedToExpectedDatabase(uri) {
  let expected;
  try {
    expected = new URL(uri);
  } catch {
    throw new Error('Connected MongoDB target does not match the configured database.');
  }

  const actual = mongoose.connection;
  const expectedDatabase = decodeURIComponent(expected.pathname.slice(1)) || (cfg.NODE_ENV === 'test' ? 'test' : '');
  const expectedPort = Number(expected.port);
  if (
    (expected.protocol !== 'mongodb+srv:' &&
      actual.host.toLowerCase() !== expected.hostname.toLowerCase()) ||
    (expected.port && actual.port !== expectedPort) ||
    actual.name !== expectedDatabase
  ) {
    throw new Error('Connected MongoDB target does not match the configured database.');
  }
}

async function connectDB(uri = cfg.MONGODB_URI) {
  if (!uri) throw new Error('NODE_ENV=test requires an isolated MONGODB_URI for connectDB().');
  assertUriAllowed(uri);

  if (mongoose.connection.readyState === 1) {
    assertConnectedToExpectedDatabase(uri);
    return mongoose.connection;
  }
  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
    assertConnectedToExpectedDatabase(uri);
    return mongoose.connection;
  }
  if (mongoose.connection.readyState !== 0) {
    throw new Error('MongoDB connection is closing; refusing to start another connection.');
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    assertConnectedToExpectedDatabase(uri);
  } catch (error) {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    throw error;
  }

  console.log(`MongoDB connected successfully (${mongoose.connection.name})`);
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB, mongoose };
