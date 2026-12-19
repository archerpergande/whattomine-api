import { SetMatchType } from 'openapi-backend';
import type { HttpResponse } from '@whattomine/domain';
import type { OpenAPISpec } from '../openApiSpec';
import { routeKey } from '../routeKey';
import type { OpenAPIRequest } from '../parser/openApiRequestParser';
import type { Operation } from '../types';
import type { OpenAPIValidationReport } from './types';
import { combine, failure, readPayload, toReport, wireFields } from './validationUtils';

/** Looks up by exact status, then status range (e.g. 2XX), then `default`. */
function findResponse(operation: Operation, status: number) {
  if (!Number.isInteger(status) || status < 100 || status > 599) return undefined;

  const responses = operation.responses ?? {};
  const response = responses[status] ?? responses[`${Math.floor(status / 100)}XX`] ?? responses.default;
  return response && !('$ref' in response) ? response : undefined;
}

export class OpenAPIResponseValidator {
  constructor(readonly spec: OpenAPISpec) {}

  validateResponse(request: OpenAPIRequest, response: HttpResponse): OpenAPIValidationReport {
    const { operation } = request;
    const { status, body } = response;
    const definition = findResponse(operation, status);
    if (!definition) return failure(`Undocumented response status: ${status}`);

    const headers = wireFields(response.headers, true);
    const key = routeKey(operation.method, operation.path);
    try {
      const headerReport = toReport(this.spec.backend.validator.validateResponseHeaders(headers, key,
        { statusCode: status, setMatchType: SetMatchType.Superset }));
      if (operation.method.toUpperCase() === 'HEAD' || status === 204 || status === 304) {
        return body !== undefined ? combine(headerReport, failure('Response must have no body')) : headerReport;
      }

      const bodyRequired = Object.keys(definition.content ?? {}).length > 0;
      const { value, mediaType } = readPayload(definition.content, body, headers, bodyRequired);
      if (!mediaType || definition.content?.[mediaType].schema === undefined) return headerReport;

      return combine(headerReport, toReport(this.spec.backend.validator.validateResponse(value, key, status)));
    } catch (error) {
      return failure(String(error));
    }
  }
}
