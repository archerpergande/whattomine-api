import type { OpenAPIV3 } from 'openapi-types';
import { routeKey } from './routeKey';
import type OpenAPIBackend from 'openapi-backend';
import type { Document, Operation } from './types';

export type LoadedContract = { document: Document; backend: OpenAPIBackend };

export class OpenAPISpec {
  private readonly byRoute = new Map<string, Operation>();

  constructor(private readonly contract: LoadedContract) {
    const { backend, document } = contract;
    for (const operation of backend.getOperations()) {
      // Expose the declared ID on the operation, including its absence.
      const declared = document.paths?.[operation.path]?.[operation.method as OpenAPIV3.HttpMethods];
      const definition = { ...operation };
      if (declared?.operationId !== undefined) definition.operationId = declared.operationId;
      else delete definition.operationId;
      this.byRoute.set(routeKey(operation.method, operation.path), definition);
    }
  }

  get operations() { return structuredClone([...this.byRoute.values()]); }

  hasOperation(method: string, path: string): boolean {
    return this.byRoute.has(routeKey(method, path));
  }

  getOperation(method: string, path: string): Operation {
    const key = routeKey(method, path);
    const operation = this.byRoute.get(key);
    if (!operation) throw new Error('Unknown operation: ' + key);
    return structuredClone(operation);
  }

  get document() { return structuredClone(this.contract.document); }
  get info() { return structuredClone(this.contract.document.info); }
  get openapiVersion() { return this.contract.document.openapi; }
  get backend(): OpenAPIBackend { return this.contract.backend; }
}
