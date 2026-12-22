import express, { type NextFunction, type Request, type Response } from 'express';
import type { HttpRequest } from '@whattomine/domain';
import type { OpenAPIRequestParser } from '@whattomine/openapi';
import type { RequestLocals } from '../requestLocals';

const readText = express.text({ type: () => true });

export function parseRequest(parser?: OpenAPIRequestParser) {
  return (req: Request, res: Response<unknown, RequestLocals>, next: NextFunction) => {
    const headers: Record<string, string | string[]> = {};
    for (const [name, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers[name] = value;
    }

    const query: Record<string, string | string[]> = Object.create(null);
    for (const [name, value] of Object.entries(req.query)) {
      if (typeof value === 'string' || (Array.isArray(value) && value.every(v => typeof v === 'string'))) {
        query[name] = value;
      }
    }

    readText(req, res, error => {
      if (error) return next(error);

      try {
        const httpRequest: HttpRequest = {
          method: req.method,
          path: req.path,
          headers,
          query,
          body: req.body || undefined,
        };

        if (parser) res.locals.request = parser.parse(httpRequest);
        res.locals.httpRequest = httpRequest;
      } catch (parseError) {
        return next(parseError);
      }

      next();
    });
  };
}
