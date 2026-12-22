const { createTestApp } = require('../../helpers/createTestApp');

test('health is independent of required stubs and removed control routes stay unavailable', async () => {
  const { health, client } = await createTestApp({ requireStub: true });
  await health.get().expect(200, { status: 'ok' });
  await client.get('/_mock/calls').expect(404, { error: 'unknown control route' });
  await client.get('/_mock/openapi.json').expect(404);
  await client.post('/_mock/reset').expect(404);
});
