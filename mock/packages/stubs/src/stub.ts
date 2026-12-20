import { isDeepStrictEqual } from 'node:util';

import type { StubMatch, StubResponse } from './types';

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Objects match by subset so requests can carry extra fields. Arrays match exactly.
function subset(pattern: unknown, value: unknown): boolean {
  if (!isObject(pattern)) return isDeepStrictEqual(pattern, value);

  return isObject(value) && Object.entries(pattern).every(([key, expected]) =>
    Object.hasOwn(value, key) && subset(expected, value[key])
  );
}

// Specificity counts constrained leaves. An empty matcher contributes zero.
function countSpecificity(value: unknown): number {
  if (!isObject(value)) return 1;
  return Object.values(value).reduce<number>((total, child) => total + countSpecificity(child), 0);
}

export interface StubDefinition {
  readonly method: string;
  readonly path: string;
  readonly match: StubMatch;
  readonly respond: StubResponse;
}

// A fixed response and the criteria for selecting it.
class Stub {
  readonly method: string;
  readonly path: string;
  readonly specificity: number;
  readonly respond: StubResponse;
  #match: StubMatch;

  /**
   * The caller supplies a method and route template. Matcher header
   * names are lowercase.
   * The caller transfers ownership of the matcher and response.
   * Callers validate fixed responses at their input boundary when needed.
   */
  constructor({ method, path, match, respond }: StubDefinition) {
    this.method = method;
    this.path = path;
    this.specificity = countSpecificity(match);
    this.#match = match;
    this.respond = respond;
  }

  get match(): StubMatch {
    return structuredClone(this.#match);
  }

  matches(method: string, path: string, request: unknown) {
    if (this.method.toUpperCase() !== method.toUpperCase() || this.path !== path) return false;
    return subset(this.#match, request);
  }

}

export { Stub };
