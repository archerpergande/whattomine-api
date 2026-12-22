const { createApp } = require('../../src/app');
const { loadOpenApi } = require('../../src/loaders/openApiLoader');
const { loadControlRoutes } = require('../../src/loaders/controlRoutesLoader');
const { loadMockRoutes } = require('../../src/loaders/mockRoutesLoader');

jest.mock('../../src/loaders/openApiLoader', () => ({ loadOpenApi: jest.fn() }));
jest.mock('../../src/loaders/controlRoutesLoader', () => ({ loadControlRoutes: jest.fn() }));
jest.mock('../../src/loaders/mockRoutesLoader', () => ({ loadMockRoutes: jest.fn() }));

test('mounts control routes first, shares the registry and cancels pending writes on close', async () => {
  const spec = {};
  loadOpenApi.mockResolvedValue(spec);
  const { app, close } = await createApp({ spec: 'custom.yaml', strict: true });
  expect(loadOpenApi).toHaveBeenCalledWith('custom.yaml');
  const [, , registry, sender] = loadMockRoutes.mock.calls[0];
  expect(loadControlRoutes).toHaveBeenCalledWith(app, registry);
  expect(loadControlRoutes.mock.invocationCallOrder[0]).toBeLessThan(loadMockRoutes.mock.invocationCallOrder[0]);
  expect(loadMockRoutes).toHaveBeenCalledWith(app, spec, registry, sender, { validation: 'strict', requireStub: true });
  const cancel = jest.spyOn(sender, 'cancelPending');
  close();
  expect(cancel).toHaveBeenCalledTimes(1);
});
