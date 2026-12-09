// The gate returns the reader to the link they first opened (`next`). Run with
// `npm run test:gate`. The supplier user test sends a link such as
// `/?ut=1#/login`; before this, a correct password always went to `/` and the
// test mode was lost. `safeNext` must accept a path on this site and refuse
// anything that could send the reader to another site.

import test from 'node:test';
import assert from 'node:assert/strict';
import { handleGateRequest, safeNext } from './handler.js';

const ENV = { GATE_USER: 'unit-user', GATE_PASSWORD: 'unit-pass', GATE_SECRET: 'unit-secret' };
const HOST = 'https://portal.test';

const login = (fields) => {
  const body = new URLSearchParams(fields);
  return new Request(`${HOST}/__gate/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body
  });
};

test('safeNext keeps a path on this site, with its query and hash', () => {
  assert.equal(safeNext('/?ut=1#/login'), '/?ut=1#/login');
  assert.equal(safeNext('/#/login?ut=1'), '/#/login?ut=1');
  assert.equal(safeNext('/'), '/');
});

test('safeNext sends anything that could leave the site to /', () => {
  for (const bad of [
    'https://evil.test/',
    '//evil.test',
    '/\\evil.test',
    '/.//evil.test',
    'evil.test',
    'javascript:alert(1)',
    '/\tevil',
    '/__gate/logout',
    '',
    undefined,
    null,
    '/' + 'a'.repeat(3000)
  ]) {
    assert.equal(safeNext(bad), '/', `expected / for ${JSON.stringify(bad)}`);
  }
});

test('a correct password returns the reader to the link they opened', async () => {
  const res = await handleGateRequest(
    login({ username: 'unit-user', password: 'unit-pass', next: '/?ut=1#/login' }),
    ENV
  );
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('Location'), '/?ut=1#/login');
  assert.match(res.headers.get('Set-Cookie') ?? '', /^pgate=/);
});

test('a correct password with no or an unsafe next goes to /', async () => {
  for (const next of [undefined, '//evil.test']) {
    const fields = { username: 'unit-user', password: 'unit-pass' };
    if (next) fields.next = next;
    const res = await handleGateRequest(login(fields), ENV);
    assert.equal(res.headers.get('Location'), '/');
  }
});

test('a wrong password keeps next on the form, and gives no session', async () => {
  const res = await handleGateRequest(
    login({ username: 'unit-user', password: 'wrong', next: '/?ut=1#/login' }),
    ENV
  );
  assert.equal(res.status, 401);
  assert.equal(res.headers.get('Set-Cookie'), null);
  assert.match(await res.text(), /name="next" type="hidden" value="\/\?ut=1#\/login"/);
});

test('the gate page carries the opened path and query, escaped', async () => {
  const res = await handleGateRequest(new Request(`${HOST}/?ut=1&x="><b>`), ENV);
  assert.equal(res.status, 200);
  const html = await res.text();
  const value = /name="next" type="hidden" value="([^"]*)"/.exec(html)?.[1];
  assert.ok(value, 'the next field is on the page');
  assert.ok(value.startsWith('/?ut=1'), value);
  assert.ok(!value.includes('<') && !value.includes('>'), value);
});
