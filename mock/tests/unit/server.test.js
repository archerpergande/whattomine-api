const { createApp } = require('../../src/app');

jest.mock('../../src/app', () => ({ createApp: jest.fn() }));

const originalExitCode = process.exitCode;
beforeEach(() => {
  jest.useFakeTimers();
  jest.replaceProperty(process, 'env', { ...process.env, PORT: '', HOST: '', MOCK_VALIDATION: 'loose', MOCK_REQUIRE_STUB: 'true', MOCK_SPEC: 'test.yaml' });
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  process.exitCode = originalExitCode;
  jest.useRealTimers();
});

async function start() {
  let terminate;
  const once = process.once.bind(process);
  jest.spyOn(process, 'once').mockImplementation((signal, handler) => {
    if (signal !== 'SIGTERM') return once(signal, handler);
    terminate = handler;
    return process;
  });
  const server = {
    address: jest.fn(() => ({ address: '127.0.0.1', port: 4012 })),
    close: jest.fn(), closeAllConnections: jest.fn(),
  };
  const app = { listen: jest.fn(() => server) };
  const close = jest.fn();
  createApp.mockResolvedValue({ app, close });
  jest.isolateModules(() => require('../../src/server'));
  await Promise.resolve();
  return { app, close, server, terminate };
}

test.each([true, false])('shutdown closes pending writes and handles graceful completion=%s', async graceful => {
  const { app, close, server, terminate } = await start();
  expect(createApp).toHaveBeenCalledWith({ spec: 'test.yaml', validation: 'loose', requireStub: true });
  expect(app.listen).toHaveBeenCalledWith(4012, '127.0.0.1', expect.any(Function));
  const listening = app.listen.mock.calls[0][2];
  listening();
  expect(console.log).toHaveBeenCalledWith('Mock listening on http://127.0.0.1:4012');
  terminate();
  expect(close).toHaveBeenCalledTimes(1);
  expect(server.close).toHaveBeenCalledTimes(1);
  if (graceful) server.close.mock.calls[0][0]();
  jest.advanceTimersByTime(4999);
  expect(server.closeAllConnections).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  expect(server.closeAllConnections).toHaveBeenCalledTimes(graceful ? 0 : 1);
});

test.each([null, 'pipe'])('rejects a non-TCP address %p', async address => {
  const { server, app } = await start();
  server.address.mockReturnValue(address);
  expect(app.listen.mock.calls[0][2]).toThrow('Expected TCP address');
});

test('logs startup failure and sets a nonzero exit code', async () => {
  const error = new Error('Invalid contract');
  createApp.mockRejectedValueOnce(error);
  await start();
  expect(console.error).toHaveBeenCalledWith(error);
  expect(process.exitCode).toBe(1);
});
