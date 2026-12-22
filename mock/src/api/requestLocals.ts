import type { OpenAPIRequest } from '@whattomine/openapi';
import type { HttpRequest } from '@whattomine/domain';

export interface RequestLocals {
  request?: OpenAPIRequest;
  httpRequest: HttpRequest;
}

export interface DispatchLocals extends RequestLocals {
  request: OpenAPIRequest;
}
