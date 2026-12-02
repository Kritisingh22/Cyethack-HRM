const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
const cfg = require('../config/env');
const BASE_URL = new URL(cfg.PORTAL_URL).origin + cfg.API_PREFIX;

async function testLogin() {
  if (!cfg.DEMO_ACCOUNT_PASSWORD) throw new Error('Set DEMO_ACCOUNT_PASSWORD to run this login check.');
  console.log('Testing login API...\n');
  
  // Test 1: Login with correct credentials
  console.log('Test 1: Correct credentials');
  const res1 = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      email: cfg.DEMO_ACCOUNT_EMAIL,
      password: cfg.DEMO_ACCOUNT_PASSWORD,
      remember: true 
    })
  });
  const data1 = await res1.json();
  console.log('Status:', res1.status);
  console.log('Response status:', res1.status, data1.error || '');
  
  // Test 2: Check if maybe there's a CORS issue
  console.log('\n\nTest 2: With Origin header');
  const res2 = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Origin': cfg.FRONTEND_URL
    },
    body: JSON.stringify({ 
      email: cfg.DEMO_ACCOUNT_EMAIL,
      password: cfg.DEMO_ACCOUNT_PASSWORD,
      remember: true 
    })
  });
  const data2 = await res2.json();
  console.log('Status:', res2.status);
  console.log('Response status:', res2.status, data2.error || '');
  
  // Test 3: Check the /api/auth/me endpoint with a token
  if (data1.accessToken) {
    console.log('\n\nTest 3: /api/auth/me with token');
    const res3 = await fetch(`${BASE_URL}/auth/me`, {
      headers: { 'Authorization': `Bearer ${data1.accessToken}` }
    });
    const data3 = await res3.json();
    console.log('Status:', res3.status);
    console.log('Response status:', res3.status, data3.error || '');
  }
}

testLogin().catch(console.error);