const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createStub, StubRegistry } = require('..');

test('find ranks matches by specificity then recency without consuming them', () => {
  const registry = new StubRegistry();
  const fallback = registry.register(createStub('GET', '/op', { response: { status: 500 } }));
  const match = { body: { part: { value: 2 } }, headers: { Foo: 'bar' } };
  const older = registry.register(createStub('GET', '/op', { response: { status: 202 } }, match));
  const newer = registry.register(createStub('GET', '/op', { response: { status: 203 } }, match));
  const input = { method: 'GET', path: '/op', body: { part: { value: 2, extra: 3 } }, headers: { foo: 'bar' } };
  assert.deepEqual(registry.find('GET', '/op', input), [newer, older, fallback]);
  assert.equal(registry.findBest('GET', '/op', input), newer);
  assert.equal(registry.findBest('GET', '/op', input), newer);
  assert.deepEqual(registry.find('POST', '/op', input), []);
  assert.equal(registry.findBest('GET', '/other', input), undefined);
});

test('registrations have independent IDs and support get, remove and clear', () => {
  const registry = new StubRegistry();
  const stub = createStub('GET', '/op', { response: { status: 429 } });
  const first = registry.register(stub);
  const second = registry.register(stub);
  const request = { method: 'GET', path: '/op' };
  assert.notEqual(first, second);
  assert.equal(registry.get(first), stub);
  assert.deepEqual(registry.find('GET', '/op', request), [second, first]);
  assert.equal(registry.remove(second), stub);
  assert.equal(registry.remove(second), undefined);
  assert.equal(registry.get(second), undefined);
  assert.equal(registry.findBest('GET', '/op', request), first);
  registry.clear();
  assert.equal(registry.get(first), undefined);
  assert.notEqual(registry.register(stub), first);
});

test('registration errors describe invalid inputs', () => {
  const registry = new StubRegistry();
  assert.throws(() => createStub('GET', '/op', []), TypeError);
  assert.throws(() => registry.register(undefined), TypeError);
});

test('body matchers distinguish null, strings and absent bodies', () => {
  const registry = new StubRegistry();
  const behavior = { response: { status: 200, body: 'null' }, raw: true, delayMs: 5 };
  const id = registry.register(createStub('POST', '/op', behavior, { body: null }));
  const request = { method: 'POST', path: '/op' };
  assert.equal(registry.findBest('POST', '/op', request), undefined);
  assert.equal(registry.findBest('POST', '/op', { ...request, body: 'null' }), undefined);
  assert.equal(registry.findBest('POST', '/op', { ...request, body: null }), id);
  assert.deepEqual(registry.get(id).respond, behavior);
});
