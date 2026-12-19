const assert = require('node:assert/strict');
const { test } = require('node:test');
const { launchCli } = require('./cli');

async function register(url, method, path, response, options = {}) {
  const result = await fetch(url + '/_mock/stubs', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method, path, response, ...options }),
  });
  assert.equal(result.status, 201);
  return (await result.json()).id;
}

test('SDK middleware validates JSON, matches path and body, then falls back to OpenAPI', async t => {
  const path = '/items/{id}';
  const url = await launchCli(t, { spec: {
    openapi: '3.1.0', info: { title: 'Items', version: '1' },
    paths: { [path]: { post: {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
      requestBody: { required: true, content: { 'application/json': {
        schema: { type: 'object', required: ['name'], properties: { name: { type: 'string' } } },
      } } },
      responses: { 200: { description: 'OK', content: {
        'application/json': { schema: { type: 'string' }, example: 'default' },
      } } },
    } } },
  } });
  const unknown = await fetch(url + '/_mock/stubs', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method: 'GET', path: '/missing', response: { status: 200 } }),
  });
  assert.equal(unknown.status, 400);
  const { error, details } = await unknown.json();
  assert.equal(error, 'Unknown route');
  assert.equal(details.length, 1);
  assert.equal(details[0].method, 'post');
  assert.equal(details[0].path, path);
  assert.equal(details[0].responses[200].description, 'OK');

  await register(url, 'POST', path, { status: 200, body: 'matched' }, {
    count: 1, match: { params: { id: '42' }, body: { name: 'item' } },
  });
  const post = (id, name) => fetch(url + '/items/' + id, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }),
  });
  assert.equal((await fetch(url + '/items/42')).status, 405);
  assert.equal((await post(42, undefined)).status, 400);
  assert.equal(await (await post(43, 'item')).json(), 'default');
  assert.equal(await (await post(42, 'other')).json(), 'default');
  assert.equal(await (await post(42, 'item')).json(), 'matched');
  assert.equal(await (await post(42, 'item')).json(), 'default');
});

test('health is available and removed control routes return 404', async t => {
  const url = await launchCli(t);
  const health = await fetch(url + '/_mock/health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });
  for (const [path, method] of [['calls', 'GET'], ['openapi.json', 'GET'], ['reset', 'POST']]) {
    assert.equal((await fetch(url + '/_mock/' + path, { method })).status, 404);
  }
});

test('HTTP control routes register, consumes, deletes and clears stubs', async t => {
  const url = await launchCli(t, { strict: true });
  const missing = await fetch(url + '/coins/42/stats_history');
  assert.equal(missing.status, 501);
  assert.deepEqual(await missing.json(), { error: 'No mock response for GET /coins/42/stats_history' });
  const fallback = await register(url, 'GET', '/algorithms', { status: 200, body: [{ name: 'fallback' }] });
  const once = await register(url, 'GET', '/algorithms', { status: 200, body: [{ name: 'once' }] }, { count: 1 });
  assert.deepEqual(await (await fetch(url + '/_mock/stubs')).json(), [fallback, once]);
  const registered = await (await fetch(url + '/_mock/stubs/' + once)).json();
  assert.equal(registered.path, '/algorithms');
  assert.equal((await (await fetch(url + '/algorithms?api_token=test')).json())[0].name, 'once');
  assert.equal((await (await fetch(url + '/algorithms')).json())[0].name, 'fallback');
  assert.equal((await fetch(url + '/_mock/stubs/' + fallback, { method: 'DELETE' })).status, 200);
  assert.equal((await fetch(url + '/algorithms')).status, 501);
  await register(url, 'GET', '/algorithms', { status: 200, body: [] });
  assert.equal((await fetch(url + '/_mock/stubs/' + once)).status, 404);
  assert.equal((await fetch(url + '/_mock/stubs/clear', { method: 'POST' })).status, 204);
  assert.equal((await fetch(url + '/algorithms')).status, 501);
});

test('invalid SDK requests do not consume limited stubs', async t => {
  const url = await launchCli(t, { strict: true });
  await register(url, 'GET', '/calculate', { status: 418 }, { count: 1 });
  assert.equal((await fetch(url + '/calculate?fee=101')).status, 400);
  assert.equal((await fetch(url + '/calculate?sha256=1%7C2')).status, 418);
  assert.equal((await fetch(url + '/calculate?sha256=1%7C2')).status, 501);
  assert.equal((await fetch(url + '/unknown')).status, 404);
});

test('server instances keep their stub services independent', async t => {
  const first = await launchCli(t, { strict: true });
  const second = await launchCli(t, { strict: true });
  await register(first, 'GET', '/algorithms', { status: 200, body: [] });
  assert.equal((await fetch(first + '/algorithms')).status, 200);
  assert.equal((await fetch(second + '/algorithms')).status, 501);
});

test('invalid spec rejects startup', async t => {
  await assert.rejects(launchCli(t, { spec: { openapi: '3.1.0', info: { title: 'Invalid', version: '1' } } }), /Could not load/);
});

test('HTTP registration rejects invalid responses and concurrent requests respect a use limit', async t => {
  const url = await launchCli(t, { strict: true });
  const invalid = await fetch(url + '/_mock/stubs', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method: 'GET', path: '/algorithms', response: { status: '200' } }),
  });
  assert.equal(invalid.status, 400);
  const id = await register(url, 'GET', '/algorithms', { status: 200, body: [] }, { count: 2 });
  const results = await Promise.all(Array.from({ length: 5 }, () => fetch(url + '/algorithms')));
  assert.deepEqual(results.map(result => result.status).sort(), [200, 200, 501, 501, 501]);
  assert.equal((await fetch(url + '/_mock/stubs/' + id)).status, 404);
});
