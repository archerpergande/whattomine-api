import type { Request } from 'express';
import { HttpError } from '../../httpError';

export function missingStub(req: Request): never {
  throw new HttpError(404, `No matching stub for ${req.method} ${req.path}`);
}

export function noMockResponse(req: Request): never {
  throw new HttpError(501, `No mock response for ${req.method} ${req.path}`);
}
