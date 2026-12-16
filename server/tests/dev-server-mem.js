'use strict';

const { MongoMemoryServer } = require('mongodb-memory-server');

async function start() {
  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri('cyethack_hr_dev');

  console.log('Started in-memory MongoDB for local development.');
  require('../config/env');
  require('../server');

  process.once('SIGINT', () => {
    mongo.stop().catch((error) => {
      console.error('Failed to stop in-memory MongoDB:', error.message);
    });
  });
  process.once('SIGTERM', () => {
    mongo.stop().catch((error) => {
      console.error('Failed to stop in-memory MongoDB:', error.message);
    });
  });
}

start().catch((error) => {
  console.error('Failed to start in-memory MongoDB:', error.message);
  process.exitCode = 1;
});
