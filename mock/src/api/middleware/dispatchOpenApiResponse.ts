import type { NextFunction, Request, Response } from 'express';
import type { OpenAPIResponseGenerator } from '@whattomine/openapi';
import type { DispatchLocals } from '../requestLocals';
import type { ResponseSender } from '../responseSender';

export function dispatchOpenApiResponse(sender: ResponseSender, generator: OpenAPIResponseGenerator) {
  return async (_req: Request, res: Response<unknown, DispatchLocals>, next: NextFunction) => {
    const response = generator.generate(res.locals.request);
    if (!response) return next();
    await sender.sendAndWait(res, { response });
  };
}
