import type { OpenAPIRequest } from '../parser/openApiRequestParser';
import type { OpenAPISpec } from '../openApiSpec';
import { routeKey } from '../routeKey';
import type { OpenAPIValidationReport } from './types';
import { failure, toReport, wireFields } from './validationUtils';

export class OpenAPIRequestValidator {
  constructor(readonly spec: OpenAPISpec) {}

  validateRequest(request: OpenAPIRequest): OpenAPIValidationReport {
    const { operation, httpRequest } = request;
    try {
      const headers = wireFields(httpRequest.headers, true);
      const query = wireFields(httpRequest.query);
      const result = this.spec.backend.validator.validateRequest(
        { method: httpRequest.method, path: httpRequest.path, headers, query, body: httpRequest.body },
        routeKey(operation.method, operation.path),
      );
      return toReport(result);
    } catch (error) {
      return failure(String(error));
    }
  }
}
