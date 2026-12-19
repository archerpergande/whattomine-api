const assert = require('node:assert/strict');
const { mkdtemp, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createOpenAPISpec, createOpenAPISpecFromDocument, OpenAPIRequestParser, OpenAPIRequest, OpenAPIResponseGenerator, OpenAPIValidator, ContractLoadError } = require('..');

const repositorySpec = path.resolve(__dirname, '../../../../spec/openapi.yaml');
const ok = { ok: true, reason: null };
const json = value => value;

test('load resolves relative YAML references and only publishes a usable snapshot', async t => {
  const directory = await mkdtemp(path.join(tmpdir(), 'whattomine-openapi-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, 'api.yaml');

  await writeFile(file, `openapi: 3.1.0
info: { title: Fixture, version: "1" }
paths:
  /things/{id}:
    parameters:
      - { in: path, name: id, required: true, schema: { type: integer }, example: 4 }
    get:
      responses:
        "200":
          description: OK
          content:
            application/json:
              schema: { $ref: "./schema.yaml" }
              example: false
`);
  await assert.rejects(createOpenAPISpec(file), ContractLoadError);

  await writeFile(path.join(directory, 'schema.yaml'), 'type: boolean');
  const spec = await createOpenAPISpec(file);
  spec.document.info.title = 'changed';
  assert.equal(spec.info.title, 'Fixture');

  const parser = new OpenAPIRequestParser(spec);
  const operation = spec.getOperation('get', '/things/{id}');
  assert.equal(spec.hasOperation('GET', '/things/{id}'), true);
  assert.equal(spec.hasOperation('GET', '/things/4'), false);
  assert.equal(operation.operationId, undefined);
  const input = { method: 'GET', path: '/things/4' };
  const first = parser.parse(input);
  assert.deepEqual(first.operation, operation);
  assert.deepEqual(first.params, { id: '4' });
  assert.strictEqual(first.httpRequest, input);
  first.operation.responses[200].description = 'changed';
  spec.operations[0].path = '/changed';
  const second = parser.parse({ method: 'GET', path: '/things/5' });
  assert.deepEqual(second.operation, operation);
  assert.deepEqual(second.params, { id: '5' });
  assert.deepEqual(first.params, { id: '4' });
  const generator = new OpenAPIResponseGenerator(spec);
  assert.equal(generator.generate(second).body, false);
  assert.equal(generator.generate(second, 404), undefined);
  assert.throws(() => spec.getOperation('POST', operation.path), /Unknown operation/);
  assert.throws(() => parser.parse({ method: 'POST', path: '/things/4' }), { status: 405 });
  assert.throws(() => parser.parse({ method: 'GET', path: '/missing' }), { status: 404 });

  const validator = new OpenAPIValidator(spec);
  assert.equal(validator.spec, spec);
  const exchange = {
    request: parser.parse({ method: 'GET', path: '/things/nope' }),
    response: { status: 200, body: json('false') },
  };
  const report = validator.validate(exchange);
  assert.equal(report.ok, false);
  assert.equal(report.request.ok, false);
  assert.equal(report.response.ok, false);
  assert.deepEqual(report.request, validator.validateRequest(exchange.request));
  assert.deepEqual(report.response, validator.validateResponse(exchange.request, exchange.response));
});

test('a directly constructed validator checks body, status, and headers independently', async () => {
  const content = { 'application/json': { schema: { type: ['integer', 'null'] } } };
  const operation = {
    parameters: [{ in: 'query', name: 'q', schema: { type: 'array', items: { type: 'string' } } }],
    requestBody: { required: true, content },
    responses: {
      204: { description: 'Empty' },
      '2XX': { description: 'Success', content, headers: { 'X-Count': { required: true, schema: { type: 'integer' } } } },
      default: { description: 'Other', content: { 'text/plain': {} } },
    },
  };
  const spec = await createOpenAPISpecFromDocument({
    openapi: '3.1.0', info: { title: 'Test', version: '1' }, paths: { '/things': { post: operation } },
  });
  const parser = new OpenAPIRequestParser(spec);
  const parsed = parser.parse({ method: 'POST', path: '/things',
    headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: 'null', query: { q: ['a', 'b'] },
  });
  assert.ok(parsed instanceof OpenAPIRequest);
  assert.equal(parsed.httpRequest.body, 'null');
  assert.deepEqual(parsed.httpRequest.query.q, ['a', 'b']);
  assert.deepEqual(new OpenAPIValidator(spec).validateRequest(parsed), ok);
  assert.equal(parser.parse({ method: 'POST', path: '/things', headers: { 'content-type': 'text/plain' }, body: '3' }).httpRequest.body, '3');
  const request = { method: 'POST', path: '/things', headers: { 'Content-Type': 'application/json' } };
  const validator = new OpenAPIValidator(spec);

  assert.equal(validator.validateRequest(parser.parse(request)).ok, false);
  assert.deepEqual(validator.validateRequest(parser.parse({ ...request, body: JSON.stringify(null) })), ok);
  assert.deepEqual(validator.validateRequest(parser.parse({ ...request, body: JSON.stringify(3) })), ok);
  assert.equal(validator.validateRequest(parser.parse({ ...request, body: JSON.stringify('3') })).ok, false);
  const raw = { ...request, headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: 'bad' };
  assert.equal(parser.parse(raw).httpRequest.body, 'bad');
  assert.deepEqual(validator.validate({ request: parser.parse(raw), response: { status: 204 } }).response, ok);
  assert.equal(validator.validateRequest(parser.parse(raw)).ok, false);
  assert.equal(validator.validateRequest(parser.parse({ ...raw, headers: { 'Content-Type': 'text/plain' } })).ok, false);

  assert.deepEqual(validator.validateResponse(parsed, { status: 204 }), ok);
  assert.equal(validator.validateResponse(parsed, { status: 204, body: json(null) }).ok, false);
  const response = { status: 201, body: json(0), headers: { 'x-count': '2' } };
  assert.deepEqual(validator.validateResponse(parsed, response), ok);
  assert.equal(validator.validateResponse(parsed, { ...response, headers: {} }).ok, false);
  assert.equal(validator.validateResponse(parsed, { ...response, headers: { 'X-Count': 'bad' } }).ok, false);
  assert.deepEqual(validator.validateResponse(parsed, { status: 503, body: 'down' }), ok);
  assert.throws(() => parser.parse({ ...request, path: '/missing' }), { status: 404 });
});

test('mixed media type validation follows the backend', async () => {
  const spec = await createOpenAPISpecFromDocument({
    openapi: '3.1.0', info: { title: 'Mixed content', version: '1' },
    paths: { '/input': { post: {
      requestBody: { content: { 'application/json': { schema: { type: 'string' } }, 'text/plain': {} } },
      responses: { 204: { description: 'Empty' } },
    } } },
  });
  const parser = new OpenAPIRequestParser(spec);
  const validator = new OpenAPIValidator(spec);
  const validate = (type, body) => validator.validateRequest(parser.parse({
    method: 'POST', path: '/input', headers: { 'Content-Type': type }, body,
  }));
  const wire = { method: 'POST', path: '/input', headers: { 'content-type': 'application/json' }, body: 'word' };
  const backend = spec.backend.validator.validateRequest(wire);
  assert.equal(validate('application/json', 'word').ok, backend.valid);
  assert.deepEqual(validate('application/json', '"word"'), ok);
  assert.deepEqual(validate('text/plain', 'word'), ok);
});

test('mock the documented WhatToMine response and validate it directly', async () => {
  const spec = await createOpenAPISpec(repositorySpec);
  const validator = new OpenAPIValidator(spec);
  assert.equal(validator.spec, spec);
  const request = new OpenAPIRequestParser(spec).parse({ method: 'GET', path: '/algorithms' });
  const { operation } = request;
  const response = new OpenAPIResponseGenerator(spec).generate(request);
  const example = operation.responses[200].content['application/json'].example;
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, json(example));
  assert.deepEqual(validator.validateResponse(request, response), ok);
  assert.equal(validator.validateResponse(request, { status: 299 }).ok, false);
});

test('default mocks preserve empty responses and use a concrete status for a range', async () => {
  const spec = await createOpenAPISpecFromDocument({
    openapi: '3.1.0', info: { title: 'Test', version: '1' },
    paths: {
      '/empty': { delete: { responses: { 204: { description: 'Empty' } } } },
      '/error': { get: { responses: { '4XX': { description: 'Client error', content: {
        'text/plain': { examples: { missing: { value: 'Missing' } } },
      } } } } },
    },
  });

  const generator = new OpenAPIResponseGenerator(spec);
  const parser = new OpenAPIRequestParser(spec);
  assert.deepEqual(generator.generate(parser.parse({ method: 'DELETE', path: '/empty' })), { status: 204 });
  assert.deepEqual(generator.generate(parser.parse({ method: 'GET', path: '/error' })), {
    status: 400, headers: { 'Content-Type': 'text/plain' }, body: 'Missing',
  });
});

test('response validation handles HEAD and explicit array-valued media type headers', async () => {
  const responses = { 200: { description: 'OK', content: { 'application/json': { schema: { type: 'integer' } } } } };
  const spec = await createOpenAPISpecFromDocument({
    openapi: '3.1.0', info: { title: 'Headers', version: '1' },
    paths: { '/value': { head: { responses }, get: { responses } } },
  });
  const validator = new OpenAPIValidator(spec);
  const request = new OpenAPIRequestParser(spec).parse({ method: 'HEAD', path: '/value' });
  const empty = new OpenAPIResponseGenerator(spec).generate(request);
  assert.deepEqual(validator.validateResponse(request, empty), ok);
  assert.equal(validator.validateResponse(request, { ...empty, body: json(1) }).ok, false);
  const get = new OpenAPIRequestParser(spec).parse({ method: 'GET', path: '/value' });
  const response = types => ({ status: 200, headers: { 'content-type': types }, body: json(1) });
  assert.deepEqual(validator.validateResponse(get, response(['application/json'])), ok);
  assert.equal(validator.validateResponse(get, response(['text/plain'])).ok, false);
  assert.equal(validator.validateResponse(get, response(['application/json', 'text/plain'])).ok, false);
});

test('routing, mocking, and multiple validators share the backend initialized at load', async t => {
  const { OpenAPIBackend } = require('openapi-backend');
  const init = t.mock.method(OpenAPIBackend.prototype, 'init');
  const spec = await createOpenAPISpec(repositorySpec);

  const [call] = init.mock.calls;
  assert.equal(spec.backend, call.this);
  const mockResponse = t.mock.method(spec.backend, 'mockResponseForOperation');
  const validate = t.mock.method(spec.backend.validator, 'validateResponse');
  const request = new OpenAPIRequestParser(spec).parse({ method: 'GET', path: '/algorithms' });
  const response = new OpenAPIResponseGenerator(spec).generate(request);
  for (const validator of [new OpenAPIValidator(spec), new OpenAPIValidator(spec)]) {
    assert.deepEqual(validator.validateResponse(request, response), ok);
  }

  assert.equal(init.mock.callCount(), 1);
  assert.equal(mockResponse.mock.callCount(), 1);
  assert.equal(validate.mock.callCount(), 2);
});

test('duplicate operation IDs reject the load and a corrected document can be retried', async () => {
  function operation(type) {
    return {
      operationId: 'lookup',
      parameters: [{ in: 'query', name: 'q', required: true, schema: { type } }],
      responses: { 200: { description: 'OK', content: { 'application/json': { schema: { type } } } } },
    };
  }
  const document = {
    openapi: '3.1.0', info: { title: 'Test', version: '1' },
    paths: { '/numbers': { get: operation('integer') }, '/names': { get: operation('string') } },
  };
  await assert.rejects(createOpenAPISpecFromDocument(document), {
    name: 'ContractLoadError', message: /GET \/names: duplicate operationId lookup/,
  });

  document.paths['/names'].get.operationId = 'lookupName';
  const spec = await createOpenAPISpecFromDocument(document);
  const validator = new OpenAPIValidator(spec);
  const parser = new OpenAPIRequestParser(spec);
  const exchange = path => ({
    request: parser.parse({ method: 'GET', path, query: { q: 'alice' } }),
    response: { status: 200, body: json('alice') },
  });
  assert.equal(spec.getOperation('GET', '/numbers').operationId, 'lookup');
  assert.equal(new OpenAPIRequestParser(spec).parse({ method: 'GET', path: '/names' }).operation.operationId, 'lookupName');
  const numbers = validator.validate(exchange('/numbers'));
  const generator = new OpenAPIResponseGenerator(spec);
  assert.equal(typeof generator.generate(exchange('/numbers').request).body, 'number');
  assert.equal(typeof generator.generate(exchange('/names').request).body, 'string');
  assert.equal(numbers.request.ok, false);
  assert.equal(numbers.response.ok, false);
  assert.equal(validator.validate(exchange('/names')).ok, true);
});
