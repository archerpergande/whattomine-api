import type { OpenAPIRequest } from '@whattomine/openapi';

export interface RequestLocals {
  request?: OpenAPIRequest;
}

export interface DispatchLocals extends RequestLocals {
  request: OpenAPIRequest;
}
