const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdtemp, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { createInterface } = require('node:readline');

async function launchCli(t, { spec, strict = false } = {}) {
  const env = { ...process.env, HOST: '127.0.0.1', PORT: '0', MOCK_STRICT: String(strict) };
  delete env.MOCK_SPEC;
  if (spec) {
    const dir = await mkdtemp(path.join(tmpdir(), 'mock-cli-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    env.MOCK_SPEC = path.join(dir, 'openapi.json');
    await writeFile(env.MOCK_SPEC, JSON.stringify(spec));
  }

  const child = spawn(process.execPath, [path.resolve(__dirname, '../dist/server.js')], {
    env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const closed = once(child, 'close');
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  t.after(async () => {
    child.kill();
    await closed;
  });

  const lines = createInterface({ input: child.stdout });
  const timeout = setTimeout(() => child.kill(), 15000);
  try {
    for await (const line of lines) {
      const match = /^Mock listening on (http:\/\/127\.0\.0\.1:\d+)$/.exec(line);
      if (match) return match[1];
    }
    const [code] = await closed;
    throw new Error(`Mock CLI exited before listening (code ${code}): ${stderr}`);
  } finally {
    clearTimeout(timeout);
    lines.close();
  }
}

module.exports = { launchCli };
