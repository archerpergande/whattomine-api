import { isDeepStrictEqual } from 'node:util';

import type { HttpRequest } from '@whattomine/domain';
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

function pathSegments(path: string) {
  return path.replace(/\/+$/, '').split('/');
}

function decodeParam(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    // A malformed escape can still be matched as raw text.
    return value;
  }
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
  readonly parameterCount: number;
  private readonly segments: { literal: string; param?: string }[];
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
    this.segments = pathSegments(path).map(literal => ({
      literal, param: /^\{([^{}]+)\}$/.exec(literal)?.[1],
    }));
    this.parameterCount = this.segments.filter(segment => segment.param).length;
    this.specificity = countSpecificity(match);
    this.#match = match;
    this.respond = respond;
  }

  get match(): StubMatch {
    return structuredClone(this.#match);
  }

  matches(request: HttpRequest): boolean {
    if (this.method.toUpperCase() !== request.method.toUpperCase()) return false;
    const values = pathSegments(request.path);
    if (values.length !== this.segments.length) return false;

    const params: Record<string, string> = Object.create(null);
    for (const [index, { literal, param }] of this.segments.entries()) {
      const value = values[index];
      if (param) {
        if (!value) return false;
        params[param] = decodeParam(value);
      } else if (literal !== value) return false;
    }

    const headers = this.#match.headers && request.headers
      ? Object.fromEntries(Object.entries(request.headers).map(([key, value]) => [key.toLowerCase(), value]))
      : request.headers;
    return subset(this.#match, { ...request, headers, params });
  }
}

export { Stub };
