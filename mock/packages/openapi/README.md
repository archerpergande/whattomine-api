# @whattomine/openapi

Load the WhatToMine contract, generate default mock responses, and check HTTP exchanges in process. Paths are relative to the API base URL.

```ts
import { createOpenAPISpec, OpenAPIRequestParser, OpenAPIResponseGenerator, OpenAPIValidator } from '@whattomine/openapi';

const spec = await createOpenAPISpec('spec/openapi.yaml');

const validator = new OpenAPIValidator(spec);
const parser = new OpenAPIRequestParser(spec);
const generator = new OpenAPIResponseGenerator(spec);
const request = parser.parse({ method: 'GET', path: '/algorithms' });
const response = generator.generate(request);
if (response) {
  const report = validator.validate({ request, response });
}
```

## Reading a contract

The package-level factories return a ready-to-use spec. `createOpenAPISpec(path)` validates the file and resolves relative references. Invalid input rejects with `ContractLoadError`. Call the factory again after correcting the input.

Use `spec.hasOperation(method, template)` to check a declaration and `spec.getOperation(method, template)` to read it. Unknown templates throw on lookup. Both `getOperation` and `spec.operations` return snapshots with the original operation IDs.

## Parsing and generating

Call `parser.parse({ method: 'GET', path: '/things/4', query, headers, body })` with a concrete path. Only method and path are required. The result holds the original HTTP request in `request.httpRequest`. It includes the matched template in `request.operation.path`, extracted parameters in `request.params`, and the original payload in `request.httpRequest.body`. An unknown path or unsupported method throws `OperationResolutionError` with status 404 or 405. The parser returns an `OpenAPIRequest` instance. Body syntax is checked during validation.

Use `generator.generate(request, status?)` to create a response from a documented example or schema. It prefers JSON and returns a status alone for empty responses. It returns `undefined` when the requested status is undocumented or the selected media type lacks a fixture.

## Validating HTTP

Use `new OpenAPIRequestValidator(spec)` and its `validateRequest(request)` method for incoming requests. Use `new OpenAPIResponseValidator(spec)` and its `validateResponse(request, response)` method for stub fixtures. Both return `{ ok, reason }`. The convenience class `OpenAPIValidator` delegates to both validators. Its `validate(exchange)` method also returns the individual reports. A known route gets an independent response report even when its request fails validation.

Pass the `OpenAPIRequest` returned by `parser.parse(httpRequest)` to request and exchange validation. The parser resolves the route, and the validator checks the original payload against that operation. Response bodies are parsed values; use `null` for JSON null. Omit the body for an empty payload. Send an explicit Content-Type to test media-type negotiation. Response selection uses the exact status, its status range, then the default response. Validation covers operation parameters, headers and body schemas. Authentication enforcement and response generation belong to the caller.

Construct the validator with a loaded spec. It is ready to validate immediately. Access the same spec's metadata and operations through `validator.spec`.

`openapi-backend` owns schema and format validation. The adapter checks that the status and media type are documented, distinguishes an omitted body from JSON null, and translates backend diagnostics into validation reports. The WhatToMine contract uses `application/json` for response schemas. Selecting another media type with a body schema produces a failed report explaining the limitation. Schema keyword and format support follow the installed backend version.

For an already parsed document, `createOpenAPISpecFromDocument(document)` checks its structure and initializes a spec from a copy. Use the file loader when references depend on the source file's directory.

Run the package suite from the repository root with `npm --prefix mock test -w @whattomine/openapi`. From this package directory, use `npm test`, `npm run test:watch`, `npm run test:coverage`, or `npm run test:types` for the public interface assertions.
