const { createTestApp } = require('../../helpers/createTestApp');

test('distinguishes unknown routes, unsupported methods and required-stub misses', async () => {
  const { client, mock } = await createTestApp({ requireStub: true });
  await client.get('/unknown').expect(404, { error: 'Unknown route' });
  await client.delete('/items/42').expect(405, { error: 'Method not allowed' });
  await mock.getItem(42).expect(404, { error: 'No matching stub for GET /items/42' });
});
