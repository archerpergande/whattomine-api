const request = require('supertest');
const { createApp } = require('../../src/app');
const { loadOpenApi } = require('../../src/loaders/openApiLoader');
const { createTestApp } = require('../helpers/createTestApp');

let document;
let client;
let server;

beforeAll(async () => {
  document = (await loadOpenApi()).document;
  server = await createApp();
  client = request(server.app);
});

afterAll(() => server?.close());

test.each([
  ['get', '/algorithms'],
  ['get', '/asics'],
  ['get', '/asics/{id}/history'],
  ['get', '/calculate'],
  ['post', '/calculate'],
  ['get', '/coins'],
  ['get', '/coins/{id}/stats_history'],
  ['get', '/custom_asics'],
  ['get', '/custom_gpus'],
  ['get', '/gpus'],
  ['get', '/gpus/{id}/history'],
  ['get', '/nicehash/{id}/stats_history'],
])('%s %s serves the documented JSON example', async (method, template) => {
  const operation = document.paths[template][method];
  const call = client[method](template.replace('{id}', '42')).query({ api_token: 'sample' });
  if (operation.requestBody) call.send(operation.requestBody.content['application/json'].example);
  const response = await call.expect(200).expect('Content-Type', /application\/json/);
  expect(response.body).toEqual(operation.responses[200].content['application/json'].example);
});

test('rejects unknown query parameters and missing calculation bodies', async () => {
  await client.get('/algorithms').query({ api_token: 'sample', extra: 'x' }).expect(400);
  await client.post('/calculate').type('json').expect(400);
});

test('invalid fees leave a one-use calculation stub available in strict mode', async () => {
  const strict = await createTestApp({ spec: undefined, strict: true });
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await strict.stubs.create({ method: 'GET', path: '/calculate', count: 1, response: { status: 418 } }).expect(201);
  expect(warn).toHaveBeenCalledWith('[mock] Invalid stub response', expect.objectContaining({ status: 418 }));
  await strict.client.get('/calculate?fee=101').expect(400);
  await strict.client.get('/calculate?sha256=1%7C2').expect(418);
  await strict.client.get('/calculate?sha256=1%7C2').expect(501);
  await strict.client.get('/coins/42/stats_history').expect(501, {
    error: 'No mock response for GET /coins/42/stats_history',
  });
});
