const path = require('node:path');
const { createOpenAPISpec, createOpenAPISpecFromDocument } = require('@whattomine/openapi');
const { loadOpenApi } = require('../../../src/loaders/openApiLoader');

jest.mock('@whattomine/openapi', () => ({
  createOpenAPISpec: jest.fn(), createOpenAPISpecFromDocument: jest.fn(),
}));

test('uses the repository contract by default and respects a supplied path', async () => {
  const spec = { document: {} };
  createOpenAPISpec.mockResolvedValue(spec);
  await expect(loadOpenApi()).resolves.toBe(spec);
  expect(createOpenAPISpec).toHaveBeenCalledWith(path.resolve(__dirname, '../../../../spec/openapi.yaml'));
  await loadOpenApi('custom.yaml');
  expect(createOpenAPISpec).toHaveBeenLastCalledWith('custom.yaml');
});

test('rejects in-memory contracts that would shadow the control routes', async () => {
  const document = { paths: { '/items': {}, '/_mock/health': {} } };
  createOpenAPISpecFromDocument.mockResolvedValue({ document });
  await expect(loadOpenApi(document)).rejects.toThrow('Reserved mock control path: /_mock/health');
  expect(createOpenAPISpecFromDocument).toHaveBeenCalledWith(document);
});
