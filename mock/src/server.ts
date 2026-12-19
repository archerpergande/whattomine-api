import { createApp } from './app';

async function serve() {
  const { app, close } = await createApp({ spec: process.env.MOCK_SPEC, strict: process.env.MOCK_STRICT === 'true' });
  const port = Number(process.env.PORT || 4012);
  const host = process.env.HOST || '127.0.0.1';

  const server = app.listen(port, host, () => {
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('Expected TCP address');
    console.log(`Mock listening on http://${address.address}:${address.port}`);
  });

  process.once('SIGTERM', () => {
    close();
    // Stop accepting connections immediately and give active requests time to finish.
    const deadline = setTimeout(() => server.closeAllConnections(), 5000);
    deadline.unref();
    server.close(() => clearTimeout(deadline));
  });
}

serve().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
