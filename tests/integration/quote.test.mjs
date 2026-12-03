import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { setTimeout } from 'node:timers/promises';
import { test } from 'node:test';

test('production quote receives only valid local submissions and safely calls the mocked provider', async () => {
  const base = 'http://127.0.0.1:3058';
  const next = fileURLToPath(new URL('../../node_modules/next/dist/bin/next', import.meta.url));
  const mock = new URL('./resend-mock.mjs', import.meta.url).href;
  const child = spawn(process.execPath, ['--import', mock, next, 'start', '--hostname', '127.0.0.1', '--port', '3058'], {
    env: {
      ...process.env,
      SITE_CONTENT_MODE: 'demo',
      SITE_ORIGIN: base,
      SITE_QUOTE_DELIVERY: 'resend',
      RESEND_API_KEY: 're_test_fixture_only',
      RESEND_QUOTE_FROM: 'Project inquiry <sender@example.test>',
      RESEND_QUOTE_TO: 'recipient@example.test',
    },
    stdio: 'pipe',
  });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  try {
    let html;
    for (let tries = 0; tries < 80; tries += 1) {
      if (child.exitCode !== null) assert.fail(`Test server exited early: ${stderr}`);
      const response = await fetch(`${base}/quote`).catch(() => null);
      if (response?.ok) { html = await response.text(); break; }
      await setTimeout(125);
    }
    assert.match(html, /data-delivery="resend"/);

    const payload = {
      id: randomUUID(), fullName: 'Synthetic Project', phone: '303-555-0100', email: 'visitor@example.test',
      street: '100 Example Way', city: 'Example', state: 'CO', zip: '80203', projectType: 'New Construction',
      budget: '$100,000 – $250,000', referral: 'Referral', rooms: ['Bath'], time: ['Morning'], details: '', company: '',
    };
    const submit = (data, origin = base) => fetch(`${base}/api/quote`, {
      method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(data),
    });
    assert.equal((await submit(payload, 'https://other.example.test')).status, 403);
    assert.equal((await submit({ ...payload, rooms: [] })).status, 400);
    assert.equal((await submit({ ...payload, email: 'invalid\nemail' })).status, 400);
    assert.equal((await submit({ ...payload, details: 'x'.repeat(20_000) })).status, 400);
    assert.equal((await submit({ company: 'spam fixture' })).status, 202);
    const result = await submit(payload);
    assert.equal(result.status, 202, stderr);
    assert.deepEqual(await result.json(), { code: 'accepted' });
    assert.equal((await submit(payload)).status, 202, stderr);
    assert.equal((await submit({ ...payload, id: randomUUID(), details: 'SIMULATE_PROVIDER_FAILURE' })).status, 502);
    assert.doesNotMatch(stderr, /visitor@example\.test|re_test_fixture_only/);
  } finally {
    child.kill();
  }
});
