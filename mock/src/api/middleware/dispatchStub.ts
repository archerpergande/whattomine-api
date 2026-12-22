import type { NextFunction, Request, Response } from 'express';
import type { RequestLocals } from '../requestLocals';
import type { ResponseSender } from '../responseSender';
import type { StubService } from '../../services/stubService';

function bodyForMatching({ httpRequest, request }: RequestLocals) {
  const { headers, body } = httpRequest;
  if (typeof body !== 'string') return body;

  const header = Object.entries(headers ?? {}).find(([name]) => name.toLowerCase() === 'content-type')?.[1];
  const definition = request?.operation.requestBody;
  const types = definition && 'content' in definition ? Object.keys(definition.content) : [];
  const type = (typeof header === 'string' ? header : header?.[0])?.split(';')[0].trim().toLowerCase()
    ?? (types.length === 1 ? types[0].toLowerCase() : 'application/json');
  if (type !== 'application/json' && !type.endsWith('+json')) return body;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

export function dispatchStub(stubs: StubService, sender: ResponseSender) {
  return async (_req: Request, res: Response<unknown, RequestLocals>, next: NextFunction) => {
    const request = { ...res.locals.httpRequest, body: bodyForMatching(res.locals) };
    for (const id of stubs.find(request)) {
      const lease = stubs.acquire(id);
      if (!lease) continue;
      let delivered = false;
      try {
        delivered = await sender.sendAndWait(res, lease.stub.respond);
      } finally {
        if (delivered) lease.commit();
        else lease.release();
      }
      return;
    }
    next();
  };
}
