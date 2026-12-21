const request = require('supertest');
const { createApp } = require('../../src/app');
const { contractTests } = require('../helpers/contractTests');
const { createTestApp } = require('../helpers/createTestApp');

let client;
let server;

beforeAll(async () => {
  server = await createApp();
  client = request(server.app);
});

afterAll(() => server?.close());

contractTests(() => client);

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
