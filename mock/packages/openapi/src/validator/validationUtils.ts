import type { ValidationResult } from 'openapi-backend';
import type { HttpBody, HttpFields } from '@whattomine/domain';
import type { OpenAPIValidationReport } from './types';

export const JSON_MEDIA_TYPE = 'application/json';

type Content = Record<string, { schema?: unknown }>;
type Payload = { value?: unknown; mediaType?: string };

// Reports

const success = (): OpenAPIValidationReport => ({ ok: true, reason: null });
export const failure = (reason: string): OpenAPIValidationReport => ({ ok: false, reason });

export function combine(...reports: OpenAPIValidationReport[]): OpenAPIValidationReport {
  const reasons = reports.flatMap(report => report.ok ? [] : [report.reason]);
  return reasons.length ? failure(reasons.join('\n')) : success();
}

export function toReport({ valid, errors }: ValidationResult): OpenAPIValidationReport {
  if (valid) return success();

  const reason = errors
    ?.map(error => [error.instancePath, error.message].filter(Boolean).join(' '))
    .join('\n');
  return failure(reason || 'OpenAPI validation failed');
}

// HTTP fields and bodies

export function wireFields(fields: HttpFields = {}, lowercaseNames = false): Record<string, string | string[]> {
  return Object.fromEntries(Object.entries(fields).map(([name, value]) => [
    lowercaseNames ? name.toLowerCase() : name,
    typeof value === 'string' ? value : [...value],
  ]));
}

/** Media type from the Content-Type header, otherwise inferred from the body or the spec. */
export function detectMediaType(headers: HttpFields, documentedTypes: string[]): string {
  const field = headers['content-type'];
  if (Array.isArray(field) && new Set(field).size > 1) throw new Error('Conflicting Content-Type headers');
  const header = Array.isArray(field) ? field[0] : field;
  if (typeof header === 'string') return header.split(';')[0].trim().toLowerCase();
  return documentedTypes.length === 1 ? documentedTypes[0] : JSON_MEDIA_TYPE;
}

/** Best documented match: exact type, then `type/*`, then `*\/*`. */
function matchMediaType(mediaType: string, documentedTypes: string[]): string | undefined {
  return [mediaType, `${mediaType.split('/')[0]}/*`, '*/*']
    .map(candidate => documentedTypes.find(type => type.toLowerCase() === candidate))
    .find(Boolean);
}

/** Throws if the body is missing, undocumented or cannot be validated. */
export function readPayload(content: Content | undefined, body: HttpBody | undefined, headers: HttpFields,
  required: boolean): Payload {
  if (body === undefined) {
    if (required) throw new Error('Missing body');
    return {};
  }

  const documentedTypes = Object.keys(content ?? {});
  const mediaType = detectMediaType(headers, documentedTypes);
  const matched = matchMediaType(mediaType, documentedTypes);

  if (!matched) throw new Error(`Unsupported body media type: ${mediaType}`);
  if (matched !== JSON_MEDIA_TYPE && content?.[matched].schema !== undefined) {
    throw new Error(`Body schema validation is only supported for application/json; selected ${matched}`);
  }

  return { value: body, mediaType: matched };
}
