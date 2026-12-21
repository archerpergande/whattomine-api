const { HttpError } = require('../../src/httpError');

test('retains the HTTP status, message and diagnostic details on an Error', () => {
  const error = new HttpError(400, 'Bad input', { field: 'page' });
  expect(error).toBeInstanceOf(Error);
  expect(error).toMatchObject({ name: 'HttpError', status: 400, message: 'Bad input', details: { field: 'page' } });
});
