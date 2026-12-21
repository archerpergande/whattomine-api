const { validateRequest } = require('../../../../src/api/middleware/validateRequest');

test.each([true, false])('forwards the validation result for ok=%s', ok => {
  const validator = { validateRequest: jest.fn(() => ({ ok, reason: ok ? null : 'Invalid page' })) };
  const request = { params: { id: '1' } };
  const next = jest.fn();
  validateRequest(validator)({}, { locals: { request } }, next);
  expect(validator.validateRequest).toHaveBeenCalledWith(request);
  expect(next).toHaveBeenCalledTimes(1);
  if (ok) expect(next).toHaveBeenCalledWith();
  else expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 400, message: 'Invalid page' }));
});
