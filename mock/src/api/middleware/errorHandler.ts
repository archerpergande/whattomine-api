import type { NextFunction, Request, Response } from 'express';
import type { OpenAPIResponseGenerator } from '@whattomine/openapi';
import type { RequestLocals } from '../requestLocals';
import type { ResponseSender } from '../responseSender';

type RequestError = Error & { status?: number; httpCode?: number; type?: string; body?: unknown; details?: unknown };

export function createErrorHandler(sender: ResponseSender, generator?: OpenAPIResponseGenerator) {
  return (error: RequestError, _req: Request, res: Response<unknown, Partial<RequestLocals>>, next: NextFunction) => {
    if (res.headersSent) return next(error);
    const status = error.status || error.httpCode || 500;
    const { request } = res.locals;
    if (status === 400 && request && generator) {
      const response = generator.generate(request, status);
      if (response) return sender.sendAndWait(res, { response });
    }
    res.status(status).json({ error: error.message, details: error.details });
  };
}
