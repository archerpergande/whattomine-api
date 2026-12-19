import type { Express } from 'express';
import { OpenAPIRequestParser, OpenAPIRequestValidator, OpenAPIResponseGenerator, type OpenAPISpec } from '@whattomine/openapi';

import { parseRequest } from '../api/middleware/parseRequest';
import { validateRequest } from '../api/middleware/validateRequest';
import { dispatchStub } from '../api/middleware/dispatchStub';
import { dispatchOpenApiResponse } from '../api/middleware/dispatchOpenApiResponse';
import { noMockResponse } from '../api/middleware/noMockResponse';
import { createErrorHandler } from '../api/middleware/errorHandler';
import type { ResponseSender } from '../api/responseSender';
import type { StubService } from '../services/stubService';

export function loadMockRoutes(
  app: Express,
  spec: OpenAPISpec,
  registry: StubService,
  sender: ResponseSender,
  strict: boolean,
) {
  const parser = new OpenAPIRequestParser(spec);
  const generator = new OpenAPIResponseGenerator(spec);
  const requestValidator = new OpenAPIRequestValidator(spec);

  app.use(parseRequest(parser));
  app.use(validateRequest(requestValidator));

  // Registered stubs take precedence over generated responses.
  app.use(dispatchStub(registry, sender, spec));
  if (!strict) app.use(dispatchOpenApiResponse(sender, generator));

  app.use(noMockResponse);
  app.use(createErrorHandler(sender, generator));
}
