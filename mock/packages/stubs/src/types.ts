import type { HttpResponse, PathParams } from '@whattomine/domain';

/** The HTTP response to deliver and the optional delay before writing it. */
export interface StubResponse {
  response: HttpResponse;
  delayMs?: number;
  raw?: boolean;
}

/**
 * Request fields that must match for the stub to answer.
 *
 * - `params` - Path parameter values keyed by parameter name.
 * - `query` - Query parameter values keyed by parameter name.
 * - `headers` - Required header values. Header names are case-insensitive.
 * - `body` - Expected body. Objects match by subset, while arrays and scalar values match exactly.
 */
export interface StubMatch {
  params?: PathParams;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: unknown;
}
