export type { Document, Operation } from 'openapi-backend';

export class ContractLoadError extends Error {
  readonly code = 'CONTRACT_LOAD_ERROR';
  constructor(readonly path: string, cause: unknown) {
    super(`Could not load ${path}: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
    this.name = 'ContractLoadError';
  }
}

