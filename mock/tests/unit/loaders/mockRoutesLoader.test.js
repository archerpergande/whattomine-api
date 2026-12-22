const { loadMockRoutes } = require('../../../src/loaders/mockRoutesLoader');
const { missingStub, noMockResponse } = require('../../../src/api/middleware/noMockResponse');

jest.mock('../../../src/api/middleware/parseRequest', () => ({ parseRequest: () => 'parse' }));
jest.mock('../../../src/api/middleware/validateRequest', () => ({ validateRequest: () => 'validate' }));
jest.mock('../../../src/api/middleware/dispatchStub', () => ({ dispatchStub: () => 'stub' }));
jest.mock('../../../src/api/middleware/dispatchOpenApiResponse', () => ({ dispatchOpenApiResponse: () => 'generate' }));
jest.mock('../../../src/api/middleware/errorHandler', () => ({ createErrorHandler: () => 'error' }));

test.each([
  ['strict', true, ['validate', 'stub', missingStub]],
  ['strict', false, ['validate', 'stub', 'generate', noMockResponse]],
  ['loose', true, ['stub', missingStub]],
  ['loose', false, ['stub', 'generate', noMockResponse]],
])('routes in order for %s validation and requireStub=%s', (validation, requireStub, handlers) => {
  const app = { use: jest.fn() };
  loadMockRoutes(app, {}, {}, {}, { validation, requireStub });
  expect(app.use.mock.calls.map(([handler]) => handler)).toEqual(['parse', ...handlers, 'error']);
});
