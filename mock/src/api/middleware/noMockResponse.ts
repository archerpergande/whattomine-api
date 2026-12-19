import type { Request } from 'express';
import { HttpError } from '../../httpError';

export function noMockResponse(req: Request): never {
  throw new HttpError(501, `No mock response for ${req.method} ${req.path}`);
}
