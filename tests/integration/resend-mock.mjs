import assert from 'node:assert/strict';

const originalFetch = globalThis.fetch;
const accepted = new Map();

globalThis.fetch = async (input, options) => {
  if (String(input) !== 'https://api.resend.com/emails') return originalFetch(input, options);
  const headers = new Headers(options.headers);
  const { from, to, reply_to, subject, text } = JSON.parse(options.body);
  const id = headers.get('Idempotency-Key');
  assert.match(id, /^project-inquiry\/[\da-f-]+$/i);
  assert.equal(headers.get('authorization'), 'Bearer re_test_fixture_only');
  assert.equal(from, 'Project inquiry <sender@example.test>');
  assert.deepEqual(to, ['recipient@example.test']);
  assert.equal(reply_to, 'visitor@example.test');
  assert.equal(subject, 'Project quote inquiry');
  assert.match(text, /Synthetic Project/);
  if (text.includes('SIMULATE_PROVIDER_FAILURE')) return Response.json({ error: 'mock failure' }, { status: 503 });
  if (accepted.has(id)) assert.equal(accepted.get(id), options.body);
  accepted.set(id, options.body);
  return Response.json({ id }, { status: 200 });
};
