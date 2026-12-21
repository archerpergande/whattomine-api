const { loadMockRoutes } = require('../../../src/loaders/mockRoutesLoader');
const { noMockResponse } = require('../../../src/api/middleware/noMockResponse');

jest.mock('../../../src/api/middleware/parseRequest', () => ({ parseRequest: () => 'parse' }));
jest.mock('../../../src/api/middleware/validateRequest', () => ({ validateRequest: () => 'validate' }));
jest.mock('../../../src/api/middleware/dispatchStub', () => ({ dispatchStub: () => 'stub' }));
jest.mock('../../../src/api/middleware/dispatchOpenApiResponse', () => ({ dispatchOpenApiResponse: () => 'generate' }));
jest.mock('../../../src/api/middleware/errorHandler', () => ({ createErrorHandler: () => 'error' }));

test.each([true, false])('routes in priority order for strict=%s', strict => {
  const app = { use: jest.fn() };
  loadMockRoutes(app, {}, {}, {}, strict);
  expect(app.use.mock.calls.map(([handler]) => handler)).toEqual([
    'parse', 'validate', 'stub', ...(strict ? [] : ['generate']), noMockResponse, 'error',
  ]);
});
