import { OpenAPIRequestParser, OpenAPIResponseGenerator, OpenAPIRequestValidator, OpenAPIResponseValidator, type OpenAPISpec } from '@whattomine/openapi';

function exerciseContract(spec: OpenAPISpec) {
  const parser = new OpenAPIRequestParser(spec);
  const request = parser.parse({ method: 'GET', path: '/gpus/42/history' });
  const requests = new OpenAPIRequestValidator(spec);
  const responses = new OpenAPIResponseValidator(spec);
  requests.validateRequest(request);
  // @ts-expect-error Request validation requires a resolved OpenAPI operation.
  requests.validateRequest(request.httpRequest);
  const response = new OpenAPIResponseGenerator(spec).generate(request);
  if (response) {
    responses.validateResponse(request, response);
    // @ts-expect-error Response validation requires the resolved request.
    responses.validateResponse(request.operation, response);
  }
  // @ts-expect-error The request must include a concrete path.
  parser.parse({ method: 'GET' });
}
