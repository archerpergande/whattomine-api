const { Stub } = require('../src');

function makeStub(match = {}) {
  return new Stub({
    method: 'GET',
    path: '/items/{id}',
    match,
    respond: { response: { status: 200 } },
  });
}

test('matches methods case-insensitively and paths exactly', () => {
  const stub = makeStub();

  expect(stub.matches('get', '/items/{id}', {})).toBe(true);
  expect(stub.matches('POST', '/items/{id}', {})).toBe(false);
  expect(stub.matches('GET', '/items/1', {})).toBe(false);
});

test('matches nested object subsets and requires own properties', () => {
  const stub = makeStub({ body: { item: { id: 1 } } });
  const request = { body: { item: { id: 1, name: 'extra' }, extra: true } };

  expect(stub.matches('GET', '/items/{id}', request)).toBe(true);
  expect(stub.matches('GET', '/items/{id}', { body: { item: { id: 2 } } })).toBe(false);
  expect(stub.matches('GET', '/items/{id}', { body: { item: Object.create({ id: 1 }) } })).toBe(false);
  expect(stub.matches('GET', '/items/{id}', { body: null })).toBe(false);
});

test('matches arrays exactly, including order and length', () => {
  const stub = makeStub({ body: ['a', 'b'] });

  expect(stub.matches('GET', '/items/{id}', { body: ['a', 'b'] })).toBe(true);
  expect(stub.matches('GET', '/items/{id}', { body: ['b', 'a'] })).toBe(false);
  expect(stub.matches('GET', '/items/{id}', { body: ['a', 'b', 'c'] })).toBe(false);
});

test('distinguishes null, strings, and absent bodies', () => {
  const stub = makeStub({ body: null });

  expect(stub.matches('GET', '/items/{id}', {})).toBe(false);
  expect(stub.matches('GET', '/items/{id}', { body: 'null' })).toBe(false);
  expect(stub.matches('GET', '/items/{id}', { body: null })).toBe(true);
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
  expect(stub.matches('GET', '/items/{id}', { body: { item: { id: 1 } } })).toBe(true);
});
