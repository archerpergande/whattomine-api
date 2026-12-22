import express from 'express';
import { resolveSettings } from './config';
import { OpenAPIResponseValidator } from '@whattomine/openapi';
import { ResponseSender } from './api/responseSender';
import { loadControlRoutes } from './loaders/controlRoutesLoader';
import { loadMockRoutes } from './loaders/mockRoutesLoader';
import { loadOpenApi } from './loaders/openApiLoader';
import { StubService } from './services/stubService';
import type { ServerOptions } from './types';

export async function createApp(options: ServerOptions = {}) {
  const settings = resolveSettings(options);
  const spec = await loadOpenApi(options.spec);
  const validator = settings.validation === 'strict' ? new OpenAPIResponseValidator(spec) : undefined;
  const registry = new StubService(spec, validator);
  const sender = new ResponseSender();
  const app = express();

  loadControlRoutes(app, registry);
  loadMockRoutes(app, spec, registry, sender, settings);

  return {
    app,
    close: () => sender.cancelPending(),
  };
}
