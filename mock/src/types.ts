import type { Document } from '@whattomine/openapi';

export interface ServerOptions {
  spec?: string | Document;
  strict?: boolean;
}
