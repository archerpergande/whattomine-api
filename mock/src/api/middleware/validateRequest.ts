import type { NextFunction, Request, Response } from 'express';
import type { OpenAPIRequestValidator } from '@whattomine/openapi';
import { HttpError } from '../../httpError';
import type { DispatchLocals } from '../requestLocals';

export function validateRequest(validator: OpenAPIRequestValidator) {
  return (_req: Request, res: Response<unknown, DispatchLocals>, next: NextFunction) => {
    const report = validator.validateRequest(res.locals.request);
    if (!report.ok) return next(new HttpError(400, report.reason));

    next();
  };
}
