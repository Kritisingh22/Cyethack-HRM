const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
const cfg = require('../config/env');
const BASE_URL = new URL(cfg.PORTAL_URL).origin + cfg.API_PREFIX;

async function testLogin(email, label) {
  try {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: cfg.DEMO_ACCOUNT_PASSWORD, remember: true })
    });
    const data = await res.json();
    if (res.ok) {
      console.log(`✅ ${label} LOGIN SUCCESS`);
      console.log(`   User: ${data.user.fullName} (${data.user.role})`);
      console.log(`   Portal: ${data.user.portal}`);
      return data;
    } else {
      console.log(`❌ ${label} LOGIN FAILED: ${data.message || JSON.stringify(data)}`);
      return null;
    }
  } catch (err) {
    console.log(`❌ ${label} ERROR: ${err.message}`);
    return null;
  }
}

async function run() {
  if (!cfg.DEMO_ACCOUNT_PASSWORD) throw new Error('Set DEMO_ACCOUNT_PASSWORD to run this login check.');
  console.log('Testing demo account logins...\n');
  
  await testLogin(cfg.DEMO_ACCOUNT_EMAIL, 'HR One');
  console.log('');
  await testLogin('demo.manager.one@cyethack.demo', 'Manager One');
  console.log('');
  await testLogin('demo.employee.one@cyethack.demo', 'Employee One');
}

run();