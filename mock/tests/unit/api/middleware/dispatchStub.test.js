const { dispatchStub } = require('../../../../src/api/middleware/dispatchStub');

function setup({ body, headers, content } = {}) {
  const operation = { method: 'post', path: '/items/{id}', requestBody: content && { content } };
  const httpRequest = { method: 'POST', path: '/items/1', headers, body };
  const request = { operation, httpRequest, params: { id: '1' } };
  const res = { locals: { request } };
  const router = { parseRequest: jest.fn(() => ({ requestBody: { parsed: true } })) };
  const stubs = { find: jest.fn(() => []), acquire: jest.fn() };
  const sender = { sendAndWait: jest.fn() };
  const next = jest.fn();
  const run = () => dispatchStub(stubs, sender, { backend: { router } })({}, res, next);
  return { run, router, stubs, sender, next, res };
}

test.each([
  [{ body: { parsed: true } }, false],
  [{ body: 'raw', content: { 'text/plain': {} } }, false],
  [{ body: '{}', headers: { 'Content-Type': ['Application/Problem+JSON; charset=utf-8'] } }, true],
  [{ body: '{}', headers: { 'content-type': 'application/json' } }, true],
  [{ body: '{}' }, true],
])('matches the parsed request and falls through when no stub matches %p', async (input, decode) => {
  const { run, router, stubs, next } = setup(input);
  await run();
  expect(router.parseRequest).toHaveBeenCalledTimes(decode ? 1 : 0);
  expect(stubs.find).toHaveBeenCalledWith('post', '/items/{id}', expect.objectContaining({
    params: { id: '1' }, body: decode ? { parsed: true } : input.body,
  }));
  expect(next).toHaveBeenCalledWith();
});

test.each(['finish', 'close', 'error'])('skips a lost reservation and settles the next lease on %s', async event => {
  const { run, stubs, sender, next, res } = setup();
  const lease = { stub: { respond: { response: { status: 201 } } }, commit: jest.fn(), release: jest.fn() };
  stubs.find.mockReturnValue(['gone', 'available', 'later']);
  stubs.acquire.mockReturnValueOnce(undefined).mockReturnValueOnce(lease);
  if (event === 'error') {
    sender.sendAndWait.mockRejectedValue(new Error('write failed'));
    await expect(run()).rejects.toThrow('write failed');
  } else {
    sender.sendAndWait.mockResolvedValue(event === 'finish');
    await run();
  }
  expect(stubs.acquire.mock.calls).toEqual([['gone'], ['available']]);
  expect(sender.sendAndWait).toHaveBeenCalledWith(res, lease.stub.respond);
  expect(lease.commit).toHaveBeenCalledTimes(event === 'finish' ? 1 : 0);
  expect(lease.release).toHaveBeenCalledTimes(event === 'finish' ? 0 : 1);
  expect(next).not.toHaveBeenCalled();
});
