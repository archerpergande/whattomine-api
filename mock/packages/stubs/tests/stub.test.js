const { Stub } = require('../src');

function makeStub(match = {}) {
  return new Stub({
    method: 'GET',
    path: '/items/{id}',
    match,
    respond: { response: { status: 200 } },
  });
}

const item = { method: 'GET', path: '/items/1' };

test('matches methods case-insensitively and requires complete path segments', () => {
  const stub = makeStub();
  expect(stub.matches({ ...item, method: 'get' })).toBe(true);
  expect(stub.matches({ ...item, method: 'POST' })).toBe(false);
  for (const path of ['/items/', '/items/1/more', '/other/1']) {
    expect(stub.matches({ ...item, path })).toBe(false);
  }
});

test('extracts and decodes parameters after splitting the concrete path', () => {
  const stub = new Stub({
    method: 'get', path: '/items/{id}/tags/{tag}',
    match: { params: { id: 'a/b', tag: 'x y' }, headers: { 'x-mode': 'test' } },
    respond: { response: { status: 200 } },
  });
  const request = { method: 'GET', path: '/items/a%2Fb/tags/x%20y', headers: { 'X-Mode': 'test' } };
  expect(stub.matches(request)).toBe(true);
  expect(stub.matches({ ...request, path: '/items//tags/x%20y' })).toBe(false);
  expect(stub.matches({ ...request, path: '/items/other/tags/x%20y' })).toBe(false);
  expect(stub.matches({ ...request, headers: undefined })).toBe(false);
  expect(request).not.toHaveProperty('params');
});

test('preserves invalid percent escapes for raw matching', () => {
  const stub = makeStub({ params: { id: '%zz' } });
  expect(stub.matches({ ...item, path: '/items/%zz' })).toBe(true);
});

test('matches nested object subsets and requires own properties', () => {
  const stub = makeStub({ body: { item: { id: 1 } } });
  const request = { body: { item: { id: 1, name: 'extra' }, extra: true } };

  expect(stub.matches({ ...item, ...request })).toBe(true);
  expect(stub.matches({ ...item, body: { item: { id: 2 } } })).toBe(false);
  expect(stub.matches({ ...item, body: { item: Object.create({ id: 1 }) } })).toBe(false);
  expect(stub.matches({ ...item, body: null })).toBe(false);
});

test('matches arrays exactly, including order and length', () => {
  const stub = makeStub({ body: ['a', 'b'] });

  expect(stub.matches({ ...item, body: ['a', 'b'] })).toBe(true);
  expect(stub.matches({ ...item, body: ['b', 'a'] })).toBe(false);
  expect(stub.matches({ ...item, body: ['a', 'b', 'c'] })).toBe(false);
});

test('distinguishes null, strings, and absent bodies', () => {
  const stub = makeStub({ body: null });

  expect(stub.matches(item)).toBe(false);
  expect(stub.matches({ ...item, body: 'null' })).toBe(false);
  expect(stub.matches({ ...item, body: null })).toBe(true);
});

test('calculates specificity from constrained leaves', () => {
  const matcher = {
    body: { item: { id: 1 }, empty: {}, tags: ['a', 'b'] },
    query: { q: 'x' },
  };

  expect(makeStub().specificity).toBe(0);
  // The empty object contributes zero; the array counts as one leaf.
  expect(makeStub(matcher).specificity).toBe(3);
});

test('returns a defensive copy of the matcher', () => {
  const stub = makeStub({ body: { item: { id: 1 } } });
  const match = stub.match;
  match.body.item.id = 2;

  expect(stub.match).toEqual({ body: { item: { id: 1 } } });
  expect(stub.matches({ ...item, body: { item: { id: 1 } } })).toBe(true);
});
