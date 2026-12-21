const { createTestApp } = require('../../helpers/createTestApp');
const { itemStub } = require('../../fixtures/items');

test('matches parsed JSON and path params before falling back to a contract example', async () => {
  const { stubs, mock } = await createTestApp();
  await stubs.create(itemStub('matched', {
    method: 'POST', count: 1, match: { params: { id: '42' }, body: { name: 'item' } },
  })).expect(201);
  await mock.postItem(42, {}).expect(400);
  await mock.postItem(43, { name: 'item' }).expect(200, '"default"');
  await mock.postItem(42, { name: 'other' }).expect(200, '"default"');
  await mock.postItem(42, { name: 'item', extra: true }).expect(200, '"matched"');
  await mock.postItem(42, { name: 'item' }).expect(200, '"default"');
});

test('a matching header and query take precedence over a newer generic stub', async () => {
  const { stubs, mock } = await createTestApp();
  await stubs.create(itemStub('specific', { match: { headers: { 'X-Mode': 'test' }, query: { page: '2' } } })).expect(201);
  await stubs.create(itemStub('general')).expect(201);
  await mock.getItem(1).query({ page: 2 }).set('X-Mode', 'test').expect(200, '"specific"');
  await mock.getItem(1).query({ page: 2 }).expect(200, '"general"');
});
