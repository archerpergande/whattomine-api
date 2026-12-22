const { StubController } = require('../../../../src/api/controllers/stubController');
const { itemStub } = require('../../../fixtures/items');

let service, controller;
beforeEach(() => {
  service = {
    register: jest.fn(() => 'id'), list: jest.fn(() => ['id']),
    get: jest.fn(), remove: jest.fn(), clear: jest.fn(),
  };
  controller = new StubController(service);
});

test('maps the registration body to a normalized stub and returns the public representation', () => {
  const input = itemStub('ok', { method: 'get', count: 2, match: { headers: { 'X-Id': 'a' } } });
  expect(controller.registerStub(input)).toEqual({ id: 'id' });
  const [stub, count] = service.register.mock.calls[0];
  expect(count).toBe(2);
  expect(stub.matches({ method: 'GET', path: '/items/1', headers: { 'x-id': 'a' } })).toBe(true);
  service.get.mockReturnValue(stub);
  expect(controller.getStub('id')).toEqual({
    id: 'id', method: 'GET', path: input.path, response: input.response, match: { headers: { 'x-id': 'a' } },
  });
  expect(service.get).toHaveBeenCalledWith('id');
});

test('returns undefined for missing stubs and delegates list, removal and clear', () => {
  expect(controller.getStub('missing')).toBeUndefined();
  expect(controller.removeStub('missing')).toBeUndefined();
  expect(controller.listStubs()).toEqual(['id']);
  service.remove.mockReturnValue({});
  expect(controller.removeStub('id')).toEqual({ id: 'id' });
  expect(service.remove).toHaveBeenLastCalledWith('id');
  expect(controller.clearStubs()).toBeUndefined();
  expect(service.clear).toHaveBeenCalledTimes(1);
});
