const { createTestApp } = require('../../helpers/createTestApp');
const { itemsContract, itemStub } = require('../../fixtures/items');

test('invalid requests receive the documented error without consuming a stub', async () => {
  const spec = itemsContract();
  spec.paths['/items/{id}'].get.responses[400] = {
    description: 'Bad page', content: { 'application/json': { example: { error: 'invalid page' } } },
  };
  const { mock, stubs } = await createTestApp({ spec, strict: true });
  await stubs.create(itemStub('once', { count: 1 })).expect(201);
  await mock.getItem(1).query({ page: 0 }).expect(400, { error: 'invalid page' });
  await mock.getItem(1).query({ page: 1 }).expect(200, '"once"');
  await mock.getItem(1).expect(501);
});
