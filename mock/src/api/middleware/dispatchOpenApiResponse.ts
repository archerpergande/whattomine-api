import type { NextFunction, Request, Response } from 'express';
import { OperationResolutionError, type OpenAPIRequestParser, type OpenAPIResponseGenerator } from '@whattomine/openapi';
import type { RequestLocals } from '../requestLocals';
import type { ResponseSender } from '../responseSender';
import { missingStub } from './noMockResponse';

export function dispatchOpenApiResponse(sender: ResponseSender, generator: OpenAPIResponseGenerator, parser: OpenAPIRequestParser) {
  return async (req: Request, res: Response<unknown, RequestLocals>, next: NextFunction) => {
    // Loose requests only need a contract operation after stub lookup misses.
    try {
      res.locals.request ??= parser.parse(res.locals.httpRequest);
    } catch (error) {
      if (error instanceof OperationResolutionError) return missingStub(req);
      throw error;
    }
    const response = generator.generate(res.locals.request);
    if (!response) return next();
    await sender.sendAndWait(res, { response });
  };
}
