'use strict';

const assert = require('node:assert/strict');
const request = require('supertest');

process.env.NODE_ENV = 'production';
process.env.PORT = '5000';
process.env.MONGODB_URI = 'mongodb+srv://test-user:test-password@cluster.mongodb.net/cyethack_hr';
process.env.JWT_SECRET = 'cors-test-access-secret-with-enough-strength';
process.env.JWT_REFRESH_SECRET = 'cors-test-refresh-secret-with-enough-strength';
process.env.CORS_ORIGINS = '';

const cfg = require('../config/env');
const app = require('../app');

async function run() {
  assert.deepEqual(cfg.CORS_ORIGINS, []);
  const sameOrigin = await request(app)
    .get('/cors-probe')
    .set('Origin', 'http://localhost:5000');
  assert.equal(sameOrigin.status, 200);
  assert.equal(sameOrigin.headers['access-control-allow-origin'], undefined);
  assert.equal(sameOrigin.headers['access-control-allow-credentials'], undefined);

  cfg.CORS_ORIGINS.push('http://localhost:5000');
  const trusted = await request(app)
    .get('/cors-probe')
    .set('Origin', 'http://localhost:5000');
  assert.equal(trusted.status, 200);
  assert.equal(trusted.headers['access-control-allow-origin'], 'http://localhost:5000');
  assert.equal(trusted.headers['access-control-allow-credentials'], 'true');

  const untrusted = await request(app)
    .get('/cors-probe')
    .set('Origin', 'https://untrusted.example');
  assert.equal(untrusted.status, 200);
  assert.equal(untrusted.headers['access-control-allow-origin'], undefined);
  assert.equal(untrusted.headers['access-control-allow-credentials'], undefined);

  console.log('CORS origin configuration tests passed.');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
