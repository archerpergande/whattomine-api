const { StubRegistry, createStub } = require('../src');

function makeStub(specificity = 0, matches = true) {
  return { parameterCount: 0, specificity, matches: jest.fn().mockReturnValue(matches) };
}

test('find filters stubs and ranks matches by specificity then recency without consuming them', () => {
  const registry = new StubRegistry();
  const fallback = registry.register(makeStub());
  const older = registry.register(makeStub(2));
  const newerStub = makeStub(2);
  const newer = registry.register(newerStub);
  registry.register(makeStub(3, false));
  const request = { method: 'GET', path: '/op' };

  expect(registry.find(request)).toEqual([newer, older, fallback]);
  expect(newerStub.matches).toHaveBeenCalledWith(request);
  expect(registry.findBest(request)).toBe(newer);
  expect(registry.findBest(request)).toBe(newer);
});

test('findBest returns undefined when no stubs match', () => {
  const registry = new StubRegistry();
  registry.register(makeStub(0, false));

  expect(registry.findBest({ method: 'GET', path: '/op' })).toBeUndefined();
});

test('registrations have independent IDs and support get, remove and clear', () => {
  const registry = new StubRegistry();
  const stub = makeStub();
  const first = registry.register(stub);
  const second = registry.register(stub);
  const request = { method: 'GET', path: '/op' };

  expect(first).not.toBe(second);
  expect(registry.get(first)).toBe(stub);
  expect(registry.find(request)).toEqual([second, first]);
  expect(registry.remove(second)).toBe(stub);
  expect(registry.remove(second)).toBeUndefined();
  expect(registry.get(second)).toBeUndefined();
  expect(registry.findBest(request)).toBe(first);

  registry.clear();
  expect(registry.get(first)).toBeUndefined();
  expect(registry.register(stub)).not.toBe(first);
});

test('registration rejects a missing stub', () => {
  expect(() => new StubRegistry().register(undefined)).toThrow(TypeError);
});

test('ids lists current registrations', () => {
  const registry = new StubRegistry();
  expect(registry.ids()).toEqual([]);

  const first = registry.register(makeStub());
  const second = registry.register(makeStub());
  const ids = registry.ids();

  expect(ids).toHaveLength(2);
  expect(ids).toEqual(expect.arrayContaining([first, second]));

  registry.remove(first);
  expect(registry.ids()).toEqual([second]);

  registry.clear();
  expect(registry.ids()).toEqual([]);
});

test('a literal route precedes even a more constrained template', () => {
  const registry = new StubRegistry();
  const respond = { response: { status: 204 } };
  const literal = registry.register(createStub('GET', '/items/latest', respond));
  const template = registry.register(createStub('GET', '/items/{id}', respond, { params: { id: 'latest' } }));
  expect(registry.find({ method: 'GET', path: '/items/latest' })).toEqual([literal, template]);
});
