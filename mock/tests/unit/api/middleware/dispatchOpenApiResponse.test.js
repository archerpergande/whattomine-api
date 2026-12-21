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
