const { noMockResponse } = require('../../../../src/api/middleware/noMockResponse');

test('includes the concrete path and verb in the 501 error', () => {
  expect(() => noMockResponse({ method: 'POST', path: '/items/7' })).toThrow(expect.objectContaining({
    name: 'HttpError', status: 501, message: 'No mock response for POST /items/7',
  }));
});
