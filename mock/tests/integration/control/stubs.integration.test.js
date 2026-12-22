const { createTestApp } = require('../../helpers/createTestApp');
const { itemStub } = require('../../fixtures/items');

test('lists in registration order, consumes the newest first and removes exhausted stubs', async () => {
  const { stubs, mock } = await createTestApp({ requireStub: true });
  const first = await stubs.create(itemStub('fallback')).expect(201);
  const second = await stubs.create(itemStub('once', { count: 1 })).expect(201);
  const { id } = second.body;
  await stubs.list().expect(200, [first.body.id, id]);
  await stubs.getById(id).expect(200, { id, match: {}, ...itemStub('once') });
  await mock.getItem(42).expect(200, '"once"');
  await stubs.getById(id).expect(404);
  await mock.getItem(42).expect(200, '"fallback"');
  await stubs.remove(first.body.id).expect(200, first.body);
  await stubs.remove(first.body.id).expect(404);
  await mock.getItem(42).expect(404);
  await stubs.create(itemStub('new')).expect(201);
  await stubs.clear().expect(204);
  await stubs.list().expect(200, []);
  await mock.getItem(42).expect(404);
});

test('rejects invalid registrations before storing them', async () => {
  const { stubs } = await createTestApp();
  await stubs.create('text').expect(415);
  await stubs.create(itemStub('invalid', { response: { status: '200' } })).expect(400);
  await stubs.create(itemStub('invalid', { count: 0 })).expect(400);
  await stubs.create(itemStub('invalid', { count: Number.MAX_SAFE_INTEGER + 1 })).expect(400);
  for (const value of [123, ['ok', 'bad\nvalue']]) {
    const response = { status: 200, headers: { 'X-Example': value } };
    await stubs.create(itemStub('invalid', { response })).expect(400);
  }
  const result = await stubs.create(itemStub('invalid', { path: '/missing' })).expect(400);
  expect(result.body.error).toBe('Unknown route');
  expect(result.body.details).toHaveLength(2);
  expect(result.body.details).toContainEqual(expect.objectContaining({
    method: 'post', path: '/items/{id}', responses: { 200: expect.objectContaining({ description: 'Result' }) },
  }));
  await stubs.list().expect(200, []);
});

test('independent apps in the same process never share their stub registry', async () => {
  const first = await createTestApp({ requireStub: true });
  const second = await createTestApp({ requireStub: true });
  await first.stubs.create(itemStub('private')).expect(201);
  await first.mock.getItem(1).expect(200, '"private"');
  await second.mock.getItem(1).expect(404);
  await second.stubs.list().expect(200, []);
});

test('five simultaneous requests consume exactly two available uses', async () => {
  const { stubs, mock } = await createTestApp({ requireStub: true });
  const { body } = await stubs.create(itemStub('limited', { count: 2 })).expect(201);
  const results = await Promise.all(Array.from({ length: 5 }, () => mock.getItem(1)));
  expect(results.map(result => result.status).sort()).toEqual([200, 200, 404, 404, 404]);
  await stubs.getById(body.id).expect(404);
});
