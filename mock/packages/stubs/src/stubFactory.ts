import { Stub } from './stub';
import type { StubMatch, StubResponse } from './types';

function normalizeMatcher(matcher: StubMatch): StubMatch {
  const match = structuredClone(matcher);
  if (match.headers) {
    match.headers = Object.fromEntries(
      Object.entries(match.headers).map(([name, value]) => [name.toLowerCase(), value])
    );
  }
  return match;
}

export function createStub(
  method: string,
  path: string,
  respond: StubResponse,
  matcher: StubMatch = {},
): Stub {
  return new Stub({
    method: method.toUpperCase(),
    path,
    match: normalizeMatcher(matcher),
    respond: structuredClone(respond),
  });
}
