const path = require('node:path');
const SwaggerParser = require('@apidevtools/swagger-parser');
const { createOpenAPISpec, createOpenAPISpecFromDocument, ContractLoadError } = require('../src');
const { document } = require('./fixtures');

describe('createOpenAPISpec', () => {
  const fixture = name => path.join(__dirname, 'contracts', name);

  afterEach(() => jest.restoreAllMocks());

  test('returns an empty operation list when the parser supplies a document without paths', async () => {
    // The installed parser rejects missing paths before the factory can apply its fallback.
    const input = { openapi: '3.1.0', info: { title: 'Schemas', version: '1' }, components: { schemas: {} } };
    jest.spyOn(SwaggerParser, 'validate').mockResolvedValueOnce(input);

    const spec = await createOpenAPISpec('schemas.yaml');

    expect(spec.operations).toEqual([]);
    expect(spec.document).not.toHaveProperty('paths');
  });

  test('loads YAML and resolves schema references relative to the contract file', async () => {
    const spec = await createOpenAPISpec(fixture('inventory.yaml'));

    expect(spec.openapiVersion).toBe('3.1.0');
    expect(spec.info.title).toBe('Inventory');
    const operation = spec.getOperation('GET', '/inventory');
    expect(operation.operationId).toBe('listInventory');
    expect(operation.responses[200].content['application/json'].schema).toEqual({
      type: 'array', items: { type: 'string' },
    });
  });

  test('allows an inherited query API key while keeping header keys and unknown fields out of the query', async () => {
    const spec = await createOpenAPISpec(fixture('inventory.yaml'));
    const validate = query => spec.backend.validator.validateRequest(
      { method: 'GET', path: '/inventory', headers: {}, query }, 'GET /inventory',
    );

    expect(validate({ access_key: 'sample' }).valid).toBe(true);
    expect(validate({ 'X-Access-Key': 'sample' }).valid).toBe(false);
    expect(validate({ access_key: 'sample', extra: '1' }).valid).toBe(false);
    expect(spec.document.paths['/inventory'].get).not.toHaveProperty('parameters');
  });

  test('returns an initialized router while preserving declared IDs in the document', async () => {
    const spec = await createOpenAPISpec(fixture('inventory.yaml'));
    const match = spec.backend.router.matchOperation({ method: 'GET', path: '/inventory', headers: {} });

    expect(match.operationId).toBe('GET /inventory');
    expect(spec.document.paths['/inventory'].get.operationId).toBe('listInventory');
  });

  test('rejects a valid Swagger 2 file with the supported versions and source path', async () => {
    const file = fixture('swagger.yaml');
    await expect(createOpenAPISpec(file)).rejects.toMatchObject({
      name: 'ContractLoadError', code: 'CONTRACT_LOAD_ERROR', path: file,
      cause: expect.objectContaining({ message: 'Expected OpenAPI 3.0 or 3.1' }),
    });
  });

  test('wraps missing files with the source path and underlying failure', async () => {
    const file = path.join(__dirname, 'missing.yaml');
    const result = createOpenAPISpec(file);
    await expect(result).rejects.toBeInstanceOf(ContractLoadError);
    await expect(result).rejects.toMatchObject({ path: file, cause: expect.anything() });
  });
});

describe('createOpenAPISpecFromDocument', () => {
  test('skips null path extensions while retaining declared operations', async () => {
    const input = document();
    input.openapi = '3.1.0';
    input.paths = { 'x-optional': null, ...input.paths };

    const spec = await createOpenAPISpecFromDocument(input);

    expect(spec.operations).toHaveLength(2);
    expect(spec.hasOperation('GET', '/items/{id}')).toBe(true);
    expect(spec.hasOperation('HEAD', '/items/{id}')).toBe(true);
    expect(spec.document.paths['x-optional']).toBeNull();
  });

  test('reports a duplicate ID with the route and accepts a corrected document', async () => {
    const input = document();
    const head = input.paths['/items/{id}'].head;
    head.operationId = 'getItem';
    await expect(createOpenAPISpecFromDocument(input)).rejects.toMatchObject({
      name: 'ContractLoadError', code: 'CONTRACT_LOAD_ERROR', path: 'in-memory document',
      message: expect.stringContaining('HEAD /items/{id}: duplicate operationId getItem'),
    });
    head.operationId = 'headItem';
    const spec = await createOpenAPISpecFromDocument(input);
    expect(spec.getOperation('HEAD', '/items/{id}').operationId).toBe('headItem');
  });

  test('rejects a malformed document before exposing a spec', async () => {
    await expect(createOpenAPISpecFromDocument({ openapi: '3.1.0' })).rejects.toBeInstanceOf(ContractLoadError);
  });
});
