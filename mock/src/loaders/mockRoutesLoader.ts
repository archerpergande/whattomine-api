import type { Express } from 'express';
import { OpenAPIRequestParser, OpenAPIRequestValidator, OpenAPIResponseGenerator, type OpenAPISpec } from '@whattomine/openapi';

import { parseRequest } from '../api/middleware/parseRequest';
import { validateRequest } from '../api/middleware/validateRequest';
import { dispatchStub } from '../api/middleware/dispatchStub';
import { dispatchOpenApiResponse } from '../api/middleware/dispatchOpenApiResponse';
import { missingStub, noMockResponse } from '../api/middleware/noMockResponse';
import type { RuntimeSettings } from '../types';
import { createErrorHandler } from '../api/middleware/errorHandler';
import type { ResponseSender } from '../api/responseSender';
import type { StubService } from '../services/stubService';

export function loadMockRoutes(
  app: Express,
  spec: OpenAPISpec,
  registry: StubService,
  sender: ResponseSender,
  { validation, requireStub }: RuntimeSettings,
) {
  const parser = new OpenAPIRequestParser(spec);
  const generator = requireStub ? undefined : new OpenAPIResponseGenerator(spec);
  app.use(parseRequest(validation === 'strict' ? parser : undefined));
  if (validation === 'strict') app.use(validateRequest(new OpenAPIRequestValidator(spec)));
  app.use(dispatchStub(registry, sender));
  if (generator) app.use(dispatchOpenApiResponse(sender, generator, parser));
  app.use(requireStub ? missingStub : noMockResponse);
  app.use(createErrorHandler(sender, generator));
}
