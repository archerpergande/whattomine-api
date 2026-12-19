import type { HttpRequest, PathParams } from '@whattomine/domain';

import type { OpenAPISpec } from '../openApiSpec';
import type { Operation } from '../types';

export class OpenAPIRequest {
  constructor(
    readonly httpRequest: HttpRequest,
    readonly operation: Operation,
    readonly params: PathParams,
  ) {}
}

export class OperationResolutionError extends Error {
  constructor(readonly status: 404 | 405) {
    super(status === 404 ? 'Unknown route' : 'Method not allowed');
    this.name = 'OperationResolutionError';
  }
}

export class OpenAPIRequestParser {
  constructor(private readonly spec: OpenAPISpec) {}

  parse(request: HttpRequest): OpenAPIRequest {
    const { method, path } = request;
    const { router } = this.spec.backend;
    const route = { method, path, headers: {} };

    let match: Operation;
    try {
      match = router.matchOperation(route, true);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('404-'))
        throw new OperationResolutionError(404);

      if (error instanceof Error && error.message.startsWith('405-'))
        throw new OperationResolutionError(405);

      throw error;
    }

    const operation = this.spec.getOperation(match.method, match.path);
    const { params } = router.parseRequest(route, match);

    return new OpenAPIRequest(request, operation, params as PathParams);
  }
}
