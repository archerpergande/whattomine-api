const request = require('supertest');
const { contractTests } = require('../helpers/contractTests');
const { stubResource } = require('../resources/stubs.resource');

const client = request('http://mock-test:4012');
const stubs = stubResource(client);

contractTests(() => client);

test('production settings isolate loose required stubs from the default strict server', async () => {
  const loose = request('http://mock-test-loose:4012');
  const custom = { method: 'PATCH', path: '/custom/{id}', count: 1, response: { status: 202 } };
  await stubs.create(custom).timeout(4000).expect(400);
  await stubResource(loose).create(custom).timeout(4000).expect(201);
  await loose.patch('/custom/42').timeout(4000).expect(202);
  await loose.patch('/custom/42').timeout(4000).expect(404);
  await loose.get('/algorithms?unknown=x').timeout(4000).expect(404);
  await client.get('/algorithms?unknown=x').timeout(4000).expect(400);
}, 30000);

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
