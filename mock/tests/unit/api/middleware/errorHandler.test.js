const { createErrorHandler } = require('../../../../src/api/middleware/errorHandler');

let res, next, generator, sender, handle;
beforeEach(() => {
  res = { locals: {}, status: jest.fn().mockReturnThis(), json: jest.fn() };
  next = jest.fn();
  generator = { generate: jest.fn() };
  sender = { sendAndWait: jest.fn() };
  handle = error => createErrorHandler(sender, generator)(error, {}, res, next);
});

test('passes errors after headers were sent to Express', () => {
  const error = new Error('stream failed');
  res.headersSent = true;
  handle(error);
  expect(next).toHaveBeenCalledWith(error);
  expect(res.status).not.toHaveBeenCalled();
});

test.each([[{}, 500], [{ httpCode: 422 }, 422], [{ status: 400, httpCode: 422 }, 400]])(
  'selects the status for %p and preserves error details', (fields, code) => {
    handle({ ...fields, message: 'failed', details: ['reason'] });
    expect(res.status).toHaveBeenCalledWith(code);
    expect(res.json).toHaveBeenCalledWith({ error: 'failed', details: ['reason'] });
    expect(generator.generate).not.toHaveBeenCalled();
  },
);

test('uses a documented 400 only for a resolved request and falls back when unavailable', async () => {
  const request = { operation: 'create' };
  const response = { status: 400, body: 'invalid' };
  res.locals.request = request;
  generator.generate.mockReturnValueOnce(response);
  await handle({ status: 400, message: 'invalid input' });
  expect(generator.generate).toHaveBeenCalledWith(request, 400);
  expect(sender.sendAndWait).toHaveBeenCalledWith(res, { response });
  expect(res.json).not.toHaveBeenCalled();
  handle({ status: 400, message: 'invalid input' });
  expect(res.json).toHaveBeenCalledWith({ error: 'invalid input', details: undefined });
});
