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

test('invalid fees leave a one-use calculation stub available in required stubs', async () => {
  const strict = await createTestApp({ spec: undefined, requireStub: true });
  await strict.stubs.create({ method: 'GET', path: '/calculate', count: 1, response: { status: 429 } }).expect(201);
  await strict.client.get('/calculate?fee=101').expect(400);
  await strict.client.get('/calculate?sha256=1%7C2').expect(429);
  await strict.client.get('/calculate?sha256=1%7C2').expect(404);
  await strict.client.get('/coins/42/stats_history').expect(404, {
    error: 'No matching stub for GET /coins/42/stats_history',
  });
});
