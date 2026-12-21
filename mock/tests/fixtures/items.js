function itemsContract() {
  const result = {
    description: 'Result',
    content: { 'application/json': { schema: { type: 'string' }, example: 'default' } },
  };
  return {
    openapi: '3.1.0',
    info: { title: 'Items', version: '1' },
    paths: {
      '/items/{id}': {
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        get: {
          parameters: [{ name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } }],
          responses: { 200: result },
        },
        post: {
          requestBody: {
            required: true,
            content: { 'application/json': {
              schema: { type: 'object', required: ['name'], properties: { name: { type: 'string' } } },
            } },
          },
          responses: { 200: result },
        },
      },
    },
  };
}

function itemStub(body, overrides = {}) {
  return {
    method: 'GET', path: '/items/{id}',
    response: { status: 200, headers: { 'Content-Type': 'application/json' }, body },
    ...overrides,
  };
}

module.exports = { itemsContract, itemStub };
