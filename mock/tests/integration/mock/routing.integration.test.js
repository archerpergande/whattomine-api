const { createTestApp } = require('../../helpers/createTestApp');

test('distinguishes unknown routes, unsupported methods and strict-mode misses', async () => {
  const { client, mock } = await createTestApp({ strict: true });
  await client.get('/unknown').expect(404, { error: 'Unknown route' });
  await client.delete('/items/42').expect(405, { error: 'Method not allowed' });
  await mock.getItem(42).expect(501, { error: 'No mock response for GET /items/42' });
});
