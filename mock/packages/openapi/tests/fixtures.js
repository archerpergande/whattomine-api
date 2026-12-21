const { createOpenAPISpecFromDocument, OpenAPIRequestParser } = require('../src');

function document() {
  return {
    openapi: '3.0.3',
    info: { title: 'Fixture', version: '1' },
    paths: {
      '/items/{id}': {
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        get: {
          operationId: 'getItem',
          parameters: [{ in: 'query', name: 'limit', schema: { type: 'integer', minimum: 1 } }],
          responses: {
            200: {
              description: 'Item',
              headers: {
                'X-Count': { required: true, schema: { type: 'integer' }, example: 1 },
              },
              content: {
                'application/json': {
                  schema: { type: 'object', required: ['id'], properties: { id: { type: 'integer' } } },
                  example: { id: 4 },
                },
              },
            },
            204: { description: 'No content' },
            304: { description: 'Unchanged' },
            404: { description: 'Missing' },
          },
        },
        head: { responses: { 200: { description: 'Metadata' } } },
      },
    },
  };
}

function loadResponses(responses) {
  const input = document();
  input.paths['/items/{id}'].get.responses = responses;
  return createOpenAPISpecFromDocument(input);
}

async function loadValidatorFixture() {
  const input = document();
  input.paths['/items/{id}'].post = {
    requestBody: {
      required: true,
      content: { 'application/json': { schema: { type: 'integer', minimum: 1 } } },
    },
    responses: { 201: { description: 'Created' } },
  };
  const spec = await createOpenAPISpecFromDocument(input);
  const parser = new OpenAPIRequestParser(spec);
  const parse = (overrides = {}) => parser.parse({ method: 'GET', path: '/items/4', ...overrides });
  return { spec, parse };
}

function item(overrides = {}) {
  return { status: 200, headers: { 'X-Count': '1' }, body: { id: 4 }, ...overrides };
}

module.exports = { document, loadResponses, loadValidatorFixture, item };
