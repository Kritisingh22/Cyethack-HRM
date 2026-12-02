'use strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-bootstrap-flow-secret';
process.env.SETUP_TOKEN = 'test-bootstrap-setup-secret';
require('./test-env');

const assert = require('node:assert/strict');
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  const { connectDB, disconnectDB } = require('../config/database');
  let server;

  try {
    const cfg = require('../config/env');
    const app = require('../app');
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;

    const liveness = await fetch(`${base}/health`);
    assert.equal(liveness.status, 200);
    assert.equal((await liveness.json()).database, 'disconnected');

    const readiness = await fetch(`${base}${cfg.API_PREFIX}/health`);
    assert.equal(readiness.status, 503);
    assert.equal((await readiness.json()).database, 'disconnected');

    const apiBeforeDatabaseReady = await fetch(`${base}${cfg.API_PREFIX}/bootstrap`);
    assert.equal(apiBeforeDatabaseReady.status, 503);

    await connectDB(process.env.MONGODB_URI);
    const ready = await fetch(`${base}${cfg.API_PREFIX}/health`);
    assert.equal(ready.status, 200);
    assert.equal((await ready.json()).database, 'connected');
    const liveWithDatabase = await fetch(`${base}/health`);
    assert.equal((await liveWithDatabase.json()).database, 'connected');

    const created = await fetch(`${base}${cfg.API_PREFIX}/auth/bootstrap-admin`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-setup-token': process.env.SETUP_TOKEN,
      },
      body: JSON.stringify({
        fullName: 'Bootstrap Admin',
        email: 'bootstrap@example.test',
        password: 'TestPassword@1',
      }),
    });
    assert.equal(created.status, 201);

    const unauthenticated = await fetch(`${base}${cfg.API_PREFIX}/bootstrap`);
    assert.equal(unauthenticated.status, 401);

    const login = await fetch(`${base}${cfg.API_PREFIX}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: 'bootstrap@example.test',
        password: 'TestPassword@1',
      }),
    });
    assert.equal(login.status, 200);
    const { accessToken } = await login.json();

    const bootstrap = await fetch(`${base}${cfg.API_PREFIX}/bootstrap`, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    assert.equal(bootstrap.status, 200);
    const body = await bootstrap.json();
    assert.equal(body.user.email, 'bootstrap@example.test');
    assert.equal(body.user.role, 'ADMIN');
    assert.equal(body.dashboard.scope, 'company');
    assert.equal(JSON.stringify(body).includes('passwordHash'), false);
    assert.equal(JSON.stringify(body).includes(accessToken), false);
    console.log('Bootstrap, login, and authenticated API bootstrap tests passed.');
  } finally {
    if (server) {
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
    await disconnectDB();
    await mongo.stop();
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
