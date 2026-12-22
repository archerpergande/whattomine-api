const { StubService } = require('../../../src/services/stubService');
const { createStub } = require('@whattomine/stubs');

const operation = { method: 'get', path: '/items' };
const stub = createStub('GET', '/items', { response: { status: 200 } });
let service, spec, validator;

beforeEach(() => {
  spec = { hasOperation: jest.fn(() => true), getOperation: jest.fn(() => operation), operations: [operation] };
  validator = { validateResponse: jest.fn(() => ({ ok: true })) };
  service = new StubService(spec, validator);
});

test.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])('rejects count %p before registration', count => {
  expect(() => service.register(stub, count)).toThrow(RangeError);
  expect(service.list()).toEqual([]);
});

test('reports available operations for an unknown route', () => {
  spec.hasOperation.mockReturnValue(false);
  expect(() => service.register(stub)).toThrow(expect.objectContaining({
    status: 400, message: 'Unknown route', details: [operation],
  }));
  expect(validator.validateResponse).not.toHaveBeenCalled();
  expect(service.list()).toEqual([]);
});

test('rejects invalid responses before changing the registry', () => {
  validator.validateResponse.mockReturnValue({ ok: false, reason: 'Missing body' });
  expect(() => service.register(stub)).toThrow(expect.objectContaining({ status: 400, message: 'Missing body' }));
  expect(validator.validateResponse).toHaveBeenCalledWith(expect.objectContaining({ operation }), stub.respond.response);
  expect(service.list()).toEqual([]);
});

test('pending reservations block reuse, release restores capacity and commit settles only once', () => {
  const fallback = service.register(stub);
  const id = service.register(stub, 1);
  const best = () => service.findBest({ method: 'GET', path: '/items' });
  expect(best()).toBe(id);
  const lease = service.acquire(id);
  expect(lease.isSettled()).toBe(false);
  expect(service.acquire(id)).toBeUndefined();
  expect(best()).toBe(fallback);
  lease.release();
  lease.commit();
  expect(lease.isSettled()).toBe(true);
  expect(best()).toBe(id);
  service.acquire(id).commit();
  expect(service.acquire(id)).toBeUndefined();
  expect(best()).toBe(fallback);
});

test('unlimited stubs survive repeated deliveries and late settlements cannot restore cleared entries', () => {
  const id = service.register(stub);
  const pending = service.acquire(id);
  service.acquire(id).commit();
  expect(service.list()).toEqual([id]);
  service.clear();
  pending.release();
  expect(service.list()).toEqual([]);
  expect(service.get(id)).toBeUndefined();
});

test('undocumented routes use the same availability checks without consulting the spec', () => {
  const loose = new StubService(spec, undefined);
  const id = loose.register(createStub('GET', '/external/{id}', stub.respond), 1);
  const request = { method: 'GET', path: '/external/42' };
  expect(loose.find(request)).toEqual([id]);
  const lease = loose.acquire(id);
  expect(loose.findBest(request)).toBeUndefined();
  lease.release();
  expect(loose.findBest(request)).toBe(id);
  expect(spec.hasOperation).not.toHaveBeenCalled();
});
