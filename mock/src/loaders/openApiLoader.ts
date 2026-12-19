import { join } from 'node:path';
import { createOpenAPISpec, createOpenAPISpecFromDocument } from '@whattomine/openapi';

import type { ServerOptions } from '../types';

export async function loadOpenApi(source: ServerOptions['spec'] = join(__dirname, '../../../spec/openapi.yaml')) {
  const spec = typeof source === 'string'
    ? await createOpenAPISpec(source)
    : await createOpenAPISpecFromDocument(source);

  // The mock mounts its control routes before the contract routes.
  // Reject collisions at startup so a declared operation cannot be shadowed.
  const document = spec.document;
  for (const path of Object.keys(document.paths ?? {})) {
    if (path.startsWith('/_mock')) throw Error('Reserved mock control path: ' + path);
  }

  return spec;
}
