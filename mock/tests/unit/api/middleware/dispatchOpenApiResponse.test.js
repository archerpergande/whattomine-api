const { dispatchOpenApiResponse } = require('../../../../src/api/middleware/dispatchOpenApiResponse');

test.each([{ status: 204 }, undefined])('dispatches %p or falls through on a missing fixture', async response => {
  const sender = { sendAndWait: jest.fn() };
  const generator = { generate: jest.fn(() => response) };
  const res = { locals: { request: { operation: 'list' } } };
  const next = jest.fn();
  await dispatchOpenApiResponse(sender, generator)({}, res, next);
  expect(generator.generate).toHaveBeenCalledWith(res.locals.request);
  if (response) {
    expect(sender.sendAndWait).toHaveBeenCalledWith(res, { response });
    expect(next).not.toHaveBeenCalled();
  } else {
    expect(sender.sendAndWait).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith();
  }
});

test('propagates unexpected parser errors instead of reporting a missing stub', async () => {
  const error = new Error('router unavailable');
  const parser = { parse: jest.fn(() => { throw error; }) };
  const dispatch = dispatchOpenApiResponse({}, {}, parser);
  const res = { locals: { httpRequest: { method: 'GET', path: '/items' } } };
  await expect(dispatch({}, res, jest.fn())).rejects.toBe(error);
});
