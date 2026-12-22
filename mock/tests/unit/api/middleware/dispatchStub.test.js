const { dispatchStub } = require('../../../../src/api/middleware/dispatchStub');

function setup({ body, headers, content } = {}) {
  const operation = { method: 'post', path: '/items/{id}', requestBody: content && { content } };
  const httpRequest = { method: 'POST', path: '/items/1', headers, body };
  const request = { operation, httpRequest, params: { id: '1' } };
  const res = { locals: { httpRequest, request } };
  const stubs = { find: jest.fn(() => []), acquire: jest.fn() };
  const sender = { sendAndWait: jest.fn() };
  const next = jest.fn();
  const run = () => dispatchStub(stubs, sender)({}, res, next);
  return { run, stubs, sender, next, res };
}

test.each([
  [{ body: { parsed: true } }, { parsed: true }],
  [{ body: '42', content: { 'text/plain': {} } }, '42'],
  [{ body: '{}', headers: { 'Content-Type': ['Application/Problem+JSON; charset=utf-8'] } }, {}],
  [{ body: 'false', headers: { 'content-type': 'application/json' } }, false],
  [{ body: '{"value":1}' }, { value: 1 }],
  [{ body: '{bad' }, '{bad'],
])('passes a concrete request to the registry for %p', async (input, expectedBody) => {
  const { run, stubs, next, res } = setup(input);
  await run();
  expect(stubs.find).toHaveBeenCalledWith({
    method: 'POST', path: '/items/1', headers: input.headers, body: expectedBody,
  });
  expect(res.locals.httpRequest.body).toBe(input.body);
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
