import type { NextFunction, Request, Response } from 'express';
import type { OpenAPIRequest, OpenAPISpec } from '@whattomine/openapi';
import type { StubService } from '../../services/stubService';
import type { DispatchLocals } from '../requestLocals';
import type { ResponseSender } from '../responseSender';

function bodyForMatching({ httpRequest, operation }: OpenAPIRequest, spec: OpenAPISpec) {
  const { method, path, headers, body } = httpRequest;
  if (typeof body !== 'string') return body;

  const header = Object.entries(headers ?? {}).find(([name]) => name.toLowerCase() === 'content-type')?.[1];
  const definition = operation.requestBody;
  const types = definition && 'content' in definition ? Object.keys(definition.content) : [];
  const type = (typeof header === 'string' ? header : header?.[0])?.split(';')[0].trim().toLowerCase()
    ?? (types.length === 1 ? types[0].toLowerCase() : 'application/json');
  if (type !== 'application/json' && !type.endsWith('+json')) return body;
  return spec.backend.router.parseRequest({ method, path, headers: {}, body }, operation).requestBody;
}

export function dispatchStub(stubs: StubService, sender: ResponseSender, spec: OpenAPISpec) {
  return async (_req: Request, res: Response<unknown, DispatchLocals>, next: NextFunction) => {
    const { request } = res.locals;
    const { operation } = request;
    const matchRequest = { ...request.httpRequest, params: request.params, body: bodyForMatching(request, spec) };
    for (const id of stubs.find(operation.method, operation.path, matchRequest)) {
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
