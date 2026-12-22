const path = require('node:path');
const request = require('supertest');
const { launchCli } = require('../helpers/launchCli');

jest.setTimeout(25000);

test('starts on an ephemeral loopback port with the specified contract and required stubs', async () => {
  const spec = path.resolve(__dirname, '../fixtures/contracts/inventory.yaml');
  const server = await launchCli({ spec, requireStub: true });
  try {
    const client = request(server.url);
    await client.get('/_mock/health').timeout(3000).expect(200, { status: 'ok' });
    await client.get('/inventory').timeout(3000).expect(404, { error: 'No matching stub for GET /inventory' });
    await client.get('/algorithms').timeout(3000).expect(404);
  } finally {
    const [code] = await server.stop();
    // Windows terminates the child directly instead of dispatching SIGTERM.
    if (process.platform !== 'win32') expect(code).toBe(0);
  }
});

test('invalid contract fails startup with a diagnostic and nonzero exit code', async () => {
  const spec = path.resolve(__dirname, '../fixtures/contracts/invalid.yaml');
  // Stop the child even if a regression allows the invalid spec to start.
  const startup = launchCli({ spec }).then(server => server.stop());
  await expect(startup).rejects.toThrow(/code 1.*Could not load/);
});

test('invalid validation settings fail before the CLI listens', async () => {
  const startup = launchCli({ validation: 'invalid' }).then(server => server.stop());
  await expect(startup).rejects.toThrow(/MOCK_VALIDATION must be strict or loose/);
});
