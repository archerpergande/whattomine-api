import express, { type Express } from 'express';
import { useContainer, useExpressServer } from 'routing-controllers';

import { MockController } from '../api/controllers/mockController';
import { StubController } from '../api/controllers/stubController';
import { HttpError } from '../httpError';
import type { StubService } from '../services/stubService';

export function loadControlRoutes(app: Express, registry: StubService) {
  // The routing-controllers container is global. Resolve controllers from the current app
  // so each mock instance uses its own stub registry.
  app.locals.stubController = new StubController(registry);
  app.locals.mockController = new MockController();

  const mockRouter = express.Router();
  const stubRouter = express.Router();

  stubRouter.use((req, _res, next) => {
    if (req.method === 'POST' && (req.path === '/' || req.path === '') && !req.is('application/json')) {
      return next(new HttpError(415, 'Send Content-Type: application/json.'));
    }
    next();
  });

  useContainer({
    get(target, action) {
      if (target === StubController) return action?.request?.app.locals.stubController;
      if (target === MockController) return action?.request?.app.locals.mockController;
      return undefined;
    },
  }, { fallback: true });

  useExpressServer(stubRouter, { controllers: [StubController], defaultErrorHandler: false });
  useExpressServer(mockRouter, { controllers: [MockController], defaultErrorHandler: false });

  // Keep unknown control routes out of the simulated API.
  mockRouter.use((_req, res) => {
    if (!res.headersSent) res.status(404).json({ error: 'unknown control route' });
  });

  app.use('/_mock/stubs', stubRouter);
  app.use('/_mock', mockRouter);
}
