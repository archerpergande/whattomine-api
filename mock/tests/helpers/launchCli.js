const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { createInterface } = require('node:readline');
const path = require('node:path');

async function launchCli({ spec, requireStub = false, validation = 'strict' } = {}) {
  const env = { ...process.env, HOST: '127.0.0.1', PORT: '0', MOCK_VALIDATION: validation, MOCK_REQUIRE_STUB: String(requireStub) };
  if (spec) env.MOCK_SPEC = spec;
  else delete env.MOCK_SPEC;

  const child = spawn(process.execPath, [path.resolve(__dirname, '../../dist/server.js')], {
    env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const closed = once(child, 'close');
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  const lines = createInterface({ input: child.stdout });
  const timeout = setTimeout(() => child.kill('SIGKILL'), 10000);

  async function stop() {
    child.kill();
    const deadline = setTimeout(() => child.kill('SIGKILL'), 6000);
    try {
      return await closed;
    } finally {
      clearTimeout(deadline);
    }
  }

  try {
    for await (const line of lines) {
      const match = /^Mock listening on (http:\/\/127\.0\.0\.1:\d+)$/.exec(line);
      if (match) return { url: match[1], stop };
    }
    const [code] = await closed;
    throw new Error(`CLI exited before listening (code ${code}): ${stderr}`);
  } finally {
    clearTimeout(timeout);
    lines.close();
  }
}

module.exports = { launchCli };
