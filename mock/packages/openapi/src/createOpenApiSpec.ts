import SwaggerParser from '@apidevtools/swagger-parser';
import OpenAPIBackend from 'openapi-backend';
import { OpenAPIV3 } from 'openapi-types';
import { OpenAPISpec, type LoadedContract } from './openApiSpec';
import { routeKey } from './routeKey';
import { ContractLoadError, type Document } from './types';

type DocumentReader = () => ReturnType<typeof SwaggerParser.validate>;

function prepareBackendDefinition(document: Document) {
  const definition = structuredClone(document);
  const seen = new Set<string>();
  const duplicates: string[] = [];

  // Check declared IDs before assigning route-based IDs on the backend's copy.
  for (const [path, item] of Object.entries(definition.paths ?? {})) {
    if (!item) continue;
    const route = { ...item };
    for (const method of Object.values(OpenAPIV3.HttpMethods)) {
      const operation = item[method];
      if (!operation) continue;
      const key = routeKey(method, path);
      const id = operation.operationId;
      if (id) {
        if (seen.has(id)) duplicates.push(`${key}: duplicate operationId ${id}`);
        seen.add(id);
      }
      // Query security schemes are separate from parameters in OpenAPI. Include their
      // names in the backend's query schema so its additional-property check accepts them.
      const parameters = [...(operation.parameters ?? [])];
      const security = operation.security ?? definition.security ?? [];
      for (const name of new Set(security.flatMap(requirement => Object.keys(requirement)))) {
        const scheme = definition.components?.securitySchemes?.[name];
        if (!scheme || !('type' in scheme) || scheme.type !== 'apiKey' || scheme.in !== 'query') continue;
        const declared = [...parameters, ...(item.parameters ?? [])].some(
          parameter => 'in' in parameter && parameter.in === 'query' && parameter.name === scheme.name,
        );
        if (!declared) parameters.push({ in: 'query', name: scheme.name, schema: { type: 'string' } });
      }
      route[method] = { ...operation, operationId: key, parameters };
    }
    definition.paths![path] = route;
  }

  if (duplicates.length) throw new Error(duplicates.join('\n'));
  return definition;
}

async function loadContract(read: DocumentReader): Promise<LoadedContract> {
  const document = await read();
  if (!('openapi' in document) || !/^3\.(0|1)\./.test(document.openapi)) {
    throw new Error('Expected OpenAPI 3.0 or 3.1');
  }

  const definition = prepareBackendDefinition(document);
  const backend = new OpenAPIBackend({ definition, quick: true, validate: true, strict: true });
  await backend.init();
  return { document, backend };
}

async function loadSource(source: string, read: DocumentReader): Promise<OpenAPISpec> {
  try {
    return new OpenAPISpec(await loadContract(read));
  } catch (error) {
    throw new ContractLoadError(source, error);
  }
}

export function createOpenAPISpec(path: string): Promise<OpenAPISpec> {
  return loadSource(path, () => SwaggerParser.validate(path));
}

export function createOpenAPISpecFromDocument(document: Document): Promise<OpenAPISpec> {
  return loadSource('in-memory document', () => SwaggerParser.validate(structuredClone(document), { validate: { spec: false, schema: true } }));
}

