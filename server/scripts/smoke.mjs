/**
 * Integration smoke test using temporary accounts and listings.
 */
const BASE = process.env.BASE_URL || `http://localhost:${process.env.PORT || 4000}`;
let passed = 0;
let failed = 0;

function check(label, condition, extra = '') {
  if (condition) {
    passed++;
    console.log(`  ✓ ${label}`);
  } else {
    failed++;
    console.log(`  ✗ ${label}${extra ? ` → ${extra}` : ''}`);
  }
}

async function api(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  return { status: response.status, data };
}

console.log(`\nCampus Find integration smoke test → ${BASE}\n`);

const health = await api('/api/health');
check('health endpoint is available', health.status === 200 && health.data?.ok);

const metadata = await api('/api/items/metadata');
check('metadata is available', metadata.status === 200 && metadata.data?.categories?.length > 5);

const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const password = 'Integration-Password-123';

const ownerRegistration = await api('/api/auth/register', {
  method: 'POST',
  body: {
    name: 'Test Owner',
    email: `owner-${suffix}@example.com`,
    password,
    role: 'student',
    department: 'QA',
  },
});
check('owner registration succeeds', ownerRegistration.status === 201);
const ownerToken = ownerRegistration.data?.token;

const claimantRegistration = await api('/api/auth/register', {
  method: 'POST',
  body: {
    name: 'Test Claimant',
    email: `claimant-${suffix}@example.com`,
    password,
    role: 'student',
    department: 'QA',
  },
});
check('claimant registration succeeds', claimantRegistration.status === 201);
const claimantToken = claimantRegistration.data?.token;

const duplicate = await api('/api/auth/register', {
  method: 'POST',
  body: { name: 'Duplicate', email: `owner-${suffix}@example.com`, password, role: 'student' },
});
check('duplicate registration is rejected', duplicate.status === 409);

const created = await api('/api/items', {
  method: 'POST',
  token: ownerToken,
  body: {
    type: 'found',
    title: `Integration test wallet ${suffix}`,
    description: 'Temporary integration-test listing.',
    category: 'Bags & Wallets',
    location: 'Admin Block',
    dateOccurred: new Date().toISOString().slice(0, 10),
    verificationQuestions: [{ question: 'What is the hidden identifier?', answer: 'bluebird' }],
  },
});
check('listing creation succeeds', created.status === 201);
const itemId = created.data?.item?.id;

const anon = await api(`/api/items/${itemId}`);
check(
  'anonymous users cannot see verification answers',
  anon.status === 200 && !anon.data?.item?.questions?.[0]?.answer,
);

const claim = await api(`/api/claims/items/${itemId}`, {
  method: 'POST',
  token: claimantToken,
  body: {
    message: 'Temporary integration claim',
    answers: [{ questionId: created.data?.item?.questions?.[0]?.id, answer: 'bluebird' }],
  },
});
check('ownership claim succeeds', claim.status === 201);
check('verification passes', claim.data?.claim?.verificationPassed === true);

const approved = await api(`/api/claims/${claim.data?.claim?.id}/approve`, {
  method: 'POST',
  token: ownerToken,
  body: { note: 'Integration test approval' },
});
check('owner can approve the claim', approved.status === 200);

const removed = await api(`/api/items/${itemId}`, { method: 'DELETE', token: ownerToken });
check('owner can clean up the test listing', removed.status === 200);

console.log(`\n${failed === 0 ? '✅' : '❌'} ${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
