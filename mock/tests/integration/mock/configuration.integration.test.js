const { createTestApp } = require('../../helpers/createTestApp');
const { itemStub, itemsContract } = require('../../fixtures/items');

test.each([
  ['strict', false, 400, 200],
  ['strict', true, 400, 404],
  ['loose', false, 200, 200],
  ['loose', true, 200, 404],
])('%s validation with requireStub=%s', async (validation, requireStub, invalidStatus, missStatus) => {
  const { mock, stubs } = await createTestApp({ validation, requireStub });
  await stubs.create(itemStub('once', { count: 1 })).expect(201);
  const invalid = await mock.getItem(1).query({ page: 0 }).expect(invalidStatus);
  if (validation === 'strict') await mock.getItem(1).expect(200, '"once"');
  else expect(invalid.body).toBe('once');
  const miss = await mock.getItem(1).expect(missStatus);
  if (!requireStub) expect(miss.body).toBe('default');
  await stubs.list().expect(200, []);
});

test('strict registration rejects invalid payloads, missing bodies and undocumented statuses atomically', async () => {
  const { stubs } = await createTestApp();
  for (const response of [{ status: 200, body: 4 }, { status: 200 }, { status: 418 }]) {
    await stubs.create(itemStub('unused', { response })).expect(400);
  }
  await stubs.list().expect(200, []);
});

test('required stubs disable generated error fixtures while retaining strict validation', async () => {
  const spec = itemsContract();
  spec.paths['/items/{id}'].get.responses[400] = {
    description: 'Example', content: { 'application/json': { example: { error: 'generated' } } },
  };
  const { mock } = await createTestApp({ spec, requireStub: true });
  const result = await mock.getItem(1).query({ page: 0 }).expect(400);
  expect(result.body.error).toMatch(/page/);
});

test('loose stubs accept arbitrary methods, templates, query fields and non-contract responses', async () => {
  const { client, stubs, mock } = await createTestApp({ validation: 'loose' });
  await stubs.create(itemStub('custom', {
    method: 'PATCH', path: '/external/{key}', count: 1,
    match: { params: { key: 'a b' }, body: { name: 'test' }, query: { extra: '1' } },
  })).expect(201);
  await client.patch('/external/other?extra=1').send({ name: 'test' }).expect(404);
  await client.patch('/external/a%20b?extra=1').send({ name: 'test' }).expect(200, '"custom"');
  await client.patch('/external/a%20b?extra=1').send({ name: 'test' }).expect(404);
  await stubs.create(itemStub('unused', { method: 'DELETE', response: { status: 418 } })).expect(201);
  await client.delete('/items/1').expect(418);
  await stubs.create(itemStub(123)).expect(201);
  await mock.getItem(1).query({ unexpected: true }).expect(200, '123');
});

test('loose matching prefers literal paths, then specific templates, then newest registration', async () => {
  const { mock, stubs } = await createTestApp({ validation: 'loose', requireStub: true });
  await stubs.create(itemStub('literal', { path: '/items/42', count: 1 })).expect(201);
  await stubs.create(itemStub('specific', { match: { params: { id: '42' } } })).expect(201);
  await stubs.create(itemStub('old')).expect(201);
  await stubs.create(itemStub('new')).expect(201);
  await mock.getItem(42).expect(200, '"literal"');
  await mock.getItem(42).expect(200, '"specific"');
  await mock.getItem(7).expect(200, '"new"');
});

test('loose mode allows malformed JSON as text but retains control API checks', async () => {
  const { stubs, client } = await createTestApp({ validation: 'loose', requireStub: true });
  for (const path of ['/_mock/stubs', 'invalid']) {
    await stubs.create(itemStub('no', { path })).expect(400);
  }
  await stubs.create(itemStub('no', { count: 0 })).expect(400);
  await stubs.create(itemStub('raw', { method: 'POST', path: '/new', match: { body: '{bad' } })).expect(201);
  await client.post('/new').type('json').send('{bad').expect(200, '"raw"');
  await client.post('/new').type('text').send('different').expect(404);
});
