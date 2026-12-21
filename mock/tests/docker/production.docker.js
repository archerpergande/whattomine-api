const request = require('supertest');
const { contractTests } = require('../helpers/contractTests');
const { stubResource } = require('../resources/stubs.resource');

const client = request('http://mock-test:4012');
const stubs = stubResource(client);

contractTests(() => client);

test('the production server is healthy', async () => {
  await client.get('/_mock/health').timeout(4000).expect(200, { status: 'ok' });
});

test('a one-use stub overrides the example and is consumed after delivery', async () => {
  const { body } = await stubs.create({
    method: 'GET', path: '/algorithms', count: 1, response: { status: 429 },
  }).timeout(4000).expect(201);
  try {
    await client.get('/algorithms').timeout(4000).expect(429);
    await client.get('/algorithms').timeout(4000).expect(200);
    await stubs.getById(body.id).timeout(4000).expect(404);
  } finally {
    await stubs.remove(body.id).timeout(4000).expect([200, 404]);
  }
}, 25000);
