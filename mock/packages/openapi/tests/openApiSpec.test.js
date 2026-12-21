const { createOpenAPISpecFromDocument } = require('../src');
const { document } = require('./fixtures');

test('looks up templates by method and preserves missing operation IDs', async () => {
  const spec = await createOpenAPISpecFromDocument(document());
  expect(spec.openapiVersion).toBe('3.0.3');
  expect(spec.hasOperation('GeT', '/items/{id}')).toBe(true);
  expect(spec.hasOperation('GET', '/items/4')).toBe(false);
  expect(spec.getOperation('HEAD', '/items/{id}')).not.toHaveProperty('operationId');
  expect(() => spec.getOperation('post', '/items/{id}')).toThrow('Unknown operation: POST /items/{id}');
});

test('isolates the loaded contract from input and returned snapshots', async () => {
  const input = document();
  const spec = await createOpenAPISpecFromDocument(input);
  input.info.title = 'changed';
  spec.document.info.title = 'changed';
  spec.info.title = 'changed';
  spec.operations.find(op => op.method === 'get').operationId = 'changed';
  spec.getOperation('GET', '/items/{id}').responses[200].description = 'changed';

  expect(spec.info.title).toBe('Fixture');
  expect(spec.document.info.title).toBe('Fixture');
  expect(spec.getOperation('get', '/items/{id}')).toMatchObject({
    operationId: 'getItem', responses: { 200: { description: 'Item' } },
  });
});
