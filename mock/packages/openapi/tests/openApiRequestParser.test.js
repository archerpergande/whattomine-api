const { createOpenAPISpecFromDocument, OpenAPIRequestParser, OpenAPIRequest, OperationResolutionError } = require('../src');
const { document } = require('./fixtures');

let parser;
beforeAll(async () => {
  parser = new OpenAPIRequestParser(await createOpenAPISpecFromDocument(document()));
});

test('extracts params without replacing the original HTTP request', () => {
  const input = { method: 'GET', path: '/items/4', query: { limit: '2' }, body: { raw: true } };
  const request = parser.parse(input);
  expect(request).toBeInstanceOf(OpenAPIRequest);
  expect(request.httpRequest).toBe(input);
  expect(request.operation).toMatchObject({ path: '/items/{id}', operationId: 'getItem' });
  expect(request.params).toEqual({ id: '4' });
});

test.each([
  ['GET', '/missing', 404, 'Unknown route'],
  ['POST', '/items/4', 405, 'Method not allowed'],
])('%s %s raises %i', (method, path, status, message) => {
  expect(() => parser.parse({ method, path })).toThrow(
    expect.objectContaining({ name: OperationResolutionError.name, status, message }),
  );
});

test('propagates unexpected router failures', () => {
  const error = new Error('router unavailable');
  const router = { matchOperation: jest.fn(() => { throw error; }) };
  const broken = new OpenAPIRequestParser({ backend: { router } });
  expect(() => broken.parse({ method: 'GET', path: '/' })).toThrow(error);
});
