import type { HttpResponse } from '@whattomine/domain';
import type { OpenAPISpec } from '../openApiSpec';
import type { OpenAPIRequest } from '../parser/openApiRequestParser';
import { OpenAPIRequestValidator } from './openApiRequestValidator';
import { OpenAPIResponseValidator } from './openApiResponseValidator';
import type { OpenAPIExchangeReport } from './types';
import { combine } from './validationUtils';

/** Convenience entry point for callers that validate whole exchanges. */
export class OpenAPIValidator {
  private readonly requests: OpenAPIRequestValidator;
  private readonly responses: OpenAPIResponseValidator;

  constructor(readonly spec: OpenAPISpec) {
    this.requests = new OpenAPIRequestValidator(spec);
    this.responses = new OpenAPIResponseValidator(spec);
  }

  validateRequest(request: OpenAPIRequest) {
    return this.requests.validateRequest(request);
  }

  validateResponse(request: OpenAPIRequest, response: HttpResponse) {
    return this.responses.validateResponse(request, response);
  }

  validate(exchange: { request: OpenAPIRequest; response: HttpResponse }): OpenAPIExchangeReport {
    const request = this.requests.validateRequest(exchange.request);

    const response = this.responses.validateResponse(exchange.request, exchange.response);
    return { ...combine(request, response), request, response };
  }
}
