import type { Document } from '@whattomine/openapi';

export interface RuntimeSettings {
  validation: 'strict' | 'loose';
  requireStub: boolean;
}

export interface ServerOptions extends Partial<RuntimeSettings> {
  spec?: string | Document;
  /** @deprecated Use requireStub. */
  strict?: boolean;
}
