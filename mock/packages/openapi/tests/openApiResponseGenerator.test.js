const { OpenAPIRequestParser, OpenAPIResponseGenerator } = require('../src');
const { loadResponses } = require('./fixtures');

function json(example) {
  return { description: 'JSON', content: { 'application/json': { example } } };
}

async function setup(responses) {
  const spec = await loadResponses(responses);
  const request = new OpenAPIRequestParser(spec).parse({ method: 'GET', path: '/items/4' });
  const generator = new OpenAPIResponseGenerator(spec);
  return status => generator.generate(request, status);
}

test.each([
  [429, 'limited'],
  [403, 'denied'],
  [503, 'unexpected'],
])('selects the most specific fixture for %i and keeps the requested status', async (status, body) => {
  const generate = await setup({ 429: json('limited'), '4XX': json('denied'), default: json('unexpected') });
  expect(generate(status)).toEqual({ status, headers: { 'Content-Type': 'application/json' }, body });
});

test.each([false, 0, '', null])('preserves explicit JSON example %p', async example => {
  const generate = await setup({ 200: json(example) });
  expect(generate()).toHaveProperty('body', example);
});

test('prefers JSON, copies nested examples and stringifies example headers', async () => {
  const generate = await setup({
    200: {
      description: 'Result',
      headers: {
        'X-Remaining': { example: 0, schema: { type: 'integer' } },
        'X-Optional': { schema: { type: 'string' } },
      },
      content: {
        'text/plain': { example: 'GPU' },
        'application/json': { example: { tags: ['GPU'] } },
      },
    },
  });
  generate().body.tags.push('ASIC');
  expect(generate()).toEqual({
    status: 200, headers: { 'X-Remaining': '0', 'Content-Type': 'application/json' },
    body: { tags: ['GPU'] },
  });
});

test('distinguishes a status-only response from an unavailable fixture', async () => {
  const generate = await setup({
    200: { description: 'No example or schema', content: { 'application/json': {} } },
    202: { description: 'Accepted' },
  });
  expect(generate(200)).toBeUndefined();
  expect(generate(202)).toEqual({ status: 202 });
  expect(generate(404)).toBeUndefined();
});

test('uses the schema when no media example exists', async () => {
  const generate = await setup({
    200: { description: 'Count', content: { 'application/json': { schema: { type: 'integer' } } } },
  });
  expect(Number.isInteger(generate().body)).toBe(true);
});

test.each([
  ['text/plain', 42, '42'],
  ['application/problem+json', { detail: 'busy' }, { detail: 'busy' }],
])('serializes %s appropriately', async (type, example, body) => {
  const generate = await setup({ 503: { description: 'Busy', content: { [type]: { example } } } });
  expect(generate(503)).toEqual({ status: 503, headers: { 'Content-Type': type }, body });
});

test('chooses a concrete status when only a range is documented', async () => {
  const generate = await setup({ '2XX': json('ok') });
  expect(generate()).toMatchObject({ status: 200, body: 'ok' });
});

test('uses the first declared range when the backend returns NaN', async () => {
  const generate = await setup({ '4XX': json('invalid'), '5XX': json('unavailable') });
  expect(generate()).toEqual({
    status: 400, headers: { 'Content-Type': 'application/json' }, body: 'invalid',
  });
});

test('returns only the status for an empty content map', async () => {
  const generate = await setup({ 202: { description: 'Accepted', content: {} } });
  expect(generate()).toEqual({ status: 202 });
});

test('omits the body and headers for HEAD even when the backend supplies a fixture', () => {
  const backend = { mockResponseForOperation: jest.fn().mockReturnValue({ status: 200, mock: 'ignored' }) };
  const generator = new OpenAPIResponseGenerator({ backend });
  const operation = { method: 'head', path: '/items', responses: { 200: json('ignored') } };
  expect(generator.generate({ operation })).toEqual({ status: 200 });
});

test('does not invent a response when the operation has no response definitions', () => {
  const backend = { mockResponseForOperation: jest.fn().mockReturnValue({ status: 200 }) };
  const generator = new OpenAPIResponseGenerator({ backend });
  const operation = { method: 'get', path: '/items' };
  expect(generator.generate({ operation })).toBeUndefined();
});

test('keeps the media type when the optional headers field is explicitly undefined', () => {
  const backend = { mockResponseForOperation: jest.fn().mockReturnValue({ status: 200 }) };
  const generator = new OpenAPIResponseGenerator({ backend });
  const responses = { 200: { ...json('ok'), headers: undefined } };
  const operation = { method: 'get', path: '/items', responses };
  expect(generator.generate({ operation })).toEqual({
    status: 200, headers: { 'Content-Type': 'application/json' }, body: 'ok',
  });
});

test.each([204, 304])('suppresses even a documented example for %i', async status => {
  const generate = await setup({ [status]: json('ignored') });
  expect(generate(status)).toEqual({ status });
});
