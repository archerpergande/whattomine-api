import express from 'express';
import { OpenAPIResponseValidator } from '@whattomine/openapi';
import { ResponseSender } from './api/responseSender';
import { loadControlRoutes } from './loaders/controlRoutesLoader';
import { loadMockRoutes } from './loaders/mockRoutesLoader';
import { loadOpenApi } from './loaders/openApiLoader';
import { StubService } from './services/stubService';
import type { ServerOptions } from './types';

export async function createApp({ spec: source, strict = false }: ServerOptions = {}) {
  const spec = await loadOpenApi(source);
  const registry = new StubService(spec, new OpenAPIResponseValidator(spec));
  const sender = new ResponseSender();
  const app = express();

  loadControlRoutes(app, registry);
  loadMockRoutes(app, spec, registry, sender, strict);

  return {
    app,
    close: () => sender.cancelPending(),
  };
}
