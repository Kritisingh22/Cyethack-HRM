const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
const cfg = require('../config/env');
const BASE_URL = new URL(cfg.PORTAL_URL).origin + cfg.API_PREFIX;

async function testAllLogins() {
  if (!cfg.DEMO_ACCOUNT_PASSWORD) throw new Error('Set DEMO_ACCOUNT_PASSWORD to run these login checks.');
  const accounts = [
    { email: 'demo.hr.one@cyethack.demo', label: 'HR One' },
    { email: 'demo.hr.two@cyethack.demo', label: 'HR Two' },
    { email: 'demo.manager.one@cyethack.demo', label: 'Manager One' },
    { email: 'demo.manager.two@cyethack.demo', label: 'Manager Two' },
    { email: 'demo.employee.one@cyethack.demo', label: 'Employee One' },
    { email: 'demo.employee.two@cyethack.demo', label: 'Employee Two' },
    { email: 'demo.employee.three@cyethack.demo', label: 'Employee Three' },
    { email: 'demo.employee.four@cyethack.demo', label: 'Employee Four' },
    { email: 'demo.employee.five@cyethack.demo', label: 'Employee Five' },
    { email: 'demo.employee.six@cyethack.demo', label: 'Employee Six' },
    { email: 'demo.employee.seven@cyethack.demo', label: 'Employee Seven' },
    { email: 'demo.employee.eight@cyethack.demo', label: 'Employee Eight' },
    { email: 'demo.employee.nine@cyethack.demo', label: 'Employee Nine' },
    { email: 'demo.employee.ten@cyethack.demo', label: 'Employee Ten' },
  ];

  console.log('Testing all 14 demo accounts...\n');
  let passed = 0;
  let failed = 0;

  for (const acc of accounts) {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: acc.email, password: cfg.DEMO_ACCOUNT_PASSWORD, remember: true })
    });
    const data = await res.json();
    if (res.ok) {
      console.log(`✅ ${acc.label} (${acc.email}): ${data.user.role} / ${data.user.portal}`);
      passed++;
    } else {
      console.log(`❌ ${acc.label} (${acc.email}): ${data.error}`);
      failed++;
    }
  }

  console.log(`\n📊 Results: ${passed} passed, ${failed} failed`);
}

testAllLogins().catch(console.error);