import type { RuntimeSettings, ServerOptions } from './types';

function validationMode(value = 'strict'): RuntimeSettings['validation'] {
  if (value !== 'strict' && value !== 'loose') {
    throw new Error('MOCK_VALIDATION must be strict or loose');
  }
  return value;
}

export function resolveSettings(options: ServerOptions): RuntimeSettings {
  const requireStub = options.requireStub ?? options.strict ?? false;
  if (typeof requireStub !== 'boolean') throw new Error('requireStub must be a boolean');
  return { validation: validationMode(options.validation), requireStub };
}

export function loadServerOptions(env: NodeJS.ProcessEnv): ServerOptions {
  const key = env.MOCK_REQUIRE_STUB === undefined ? 'MOCK_STRICT' : 'MOCK_REQUIRE_STUB';
  const value = env[key] ?? 'false';
  if (value !== 'true' && value !== 'false') throw new Error(`${key} must be true or false`);
  return {
    spec: env.MOCK_SPEC,
    validation: validationMode(env.MOCK_VALIDATION),
    requireStub: value === 'true',
  };
}
