const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
const cfg = require('../config/env');
const BASE_URL = new URL(cfg.PORTAL_URL).origin + cfg.API_PREFIX;

async function testLogin() {
  if (!cfg.DEMO_ACCOUNT_PASSWORD) throw new Error('Set DEMO_ACCOUNT_PASSWORD to run this login check.');
  console.log('Testing login API with various scenarios...\n');
  
  // Test: Check the raw request body is being parsed
  console.log('Test: Raw body logging');
  const res1 = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      email: cfg.DEMO_ACCOUNT_EMAIL,
      password: cfg.DEMO_ACCOUNT_PASSWORD,
      remember: true 
    })
  });
  console.log('Status:', res1.status);
  
  // Test: Try different email format (lowercase, trim)
  console.log('\nTest: Email case sensitivity');
  const res2 = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      email: cfg.DEMO_ACCOUNT_EMAIL.toUpperCase(),
      password: cfg.DEMO_ACCOUNT_PASSWORD,
      remember: true 
    })
  });
  console.log('Status:', res2.status);
}

testLogin().catch(console.error);