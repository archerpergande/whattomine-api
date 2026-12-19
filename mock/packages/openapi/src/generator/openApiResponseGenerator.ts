import type { OpenAPISpec } from '../openApiSpec';
import type { OpenAPIRequest } from '../parser/openApiRequestParser';
import type { HttpBody, HttpResponse } from '@whattomine/domain';
import { routeKey } from '../routeKey';

type Responses = NonNullable<OpenAPIRequest['operation']['responses']>;

function resolveMockStatus(status: number, responses: Responses): number {
  if (!Number.isNaN(status)) return status;

  // For a range-only fallback the backend selects the first declaration but returns NaN.
  const [range] = Object.keys(responses);
  return Number(range?.replace('XX', '00'));
}

function selectResponseMedia(responses: Responses, status: number) {
  const response = responses[status] ?? responses[Math.floor(status / 100) + 'XX'] ?? responses.default;
  const content = response && 'content' in response ? response.content : undefined;
  if (!content) return undefined;

  const type = content['application/json'] ? 'application/json' : Object.keys(content)[0];
  return type ? { type, definition: content[type] } : undefined;
}

function createMockBody(mediaType: string, media: { example?: unknown }, generated: unknown): HttpBody {
  // The backend skips falsy inline examples. Preserve explicit values, including null.
  const value = Object.hasOwn(media, 'example') ? media.example : generated;
  return mediaType === 'application/json' || mediaType.endsWith('+json')
    ? structuredClone(value)
    : String(value);
}

export class OpenAPIResponseGenerator {
  constructor(private readonly spec: OpenAPISpec) {}

  generate(request: OpenAPIRequest, requestedStatus?: number): HttpResponse | undefined {
    const { operation } = request;
    const responses = operation.responses ?? {};
    let selector: string | number | undefined;
    if (requestedStatus !== undefined) {
      selector = [requestedStatus, Math.floor(requestedStatus / 100) + 'XX', 'default']
        .find(key => Object.hasOwn(responses, key));
      if (selector === undefined) return undefined;
    }
    // The backend indexes responses by this key, including range and default keys.
    // Its declaration types code as numeric; use the requested wire status for those keys.
    const generated = this.spec.backend.mockResponseForOperation(routeKey(operation.method, operation.path), { code: selector as number | undefined });
    const status = requestedStatus ?? resolveMockStatus(generated.status, responses);
    if (operation.method.toUpperCase() === 'HEAD' || status === 204 || status === 304) return { status };

    const media = selectResponseMedia(responses, status);
    if (!media) return Object.keys(responses).length ? { status } : undefined;
    const fixture = media.definition;
    if (!('example' in fixture || fixture.schema || Object.keys(fixture.examples ?? {}).length)) return undefined;

    const response = responses[status] ?? responses[Math.floor(status / 100) + 'XX'] ?? responses.default;
    const headers: Record<string, string> = {};
    if (response && 'headers' in response) {
      for (const [name, header] of Object.entries(response.headers ?? {})) {
        if ('example' in header && header.example !== undefined) headers[name] = String(header.example);
      }
    }
    return {
      status,
      headers: { ...headers, 'Content-Type': media.type },
      body: createMockBody(media.type, media.definition, generated.mock),
    };
  }
}
