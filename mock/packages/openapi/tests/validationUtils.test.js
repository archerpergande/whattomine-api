const { readPayload, toReport, wireFields } = require('../src/validator/validationUtils');

test('copies repeated header values while normalizing names', () => {
  const headers = { 'X-Tag': ['gpu', 'asic'] };
  const fields = wireFields(headers, true);
  expect(fields).toEqual({ 'x-tag': ['gpu', 'asic'] });
  fields['x-tag'].pop();
  expect(headers['X-Tag']).toEqual(['gpu', 'asic']);
});

test.each([
  ['application/json', 'application/json'],
  ['application/problem+json', 'application/*'],
  ['text/plain', '*/*'],
])('selects the most specific media range for %s', (type, mediaType) => {
  const content = { '*/*': {}, 'application/*': {}, 'application/json': {} };
  expect(readPayload(content, 'value', { 'content-type': [type, type] }, true))
    .toEqual({ value: 'value', mediaType });
});

test('defaults to JSON when several media types are documented without a Content-Type header', () => {
  const content = { 'text/plain': {}, 'application/json': {} };
  expect(readPayload(content, false, {}, true)).toEqual({ value: false, mediaType: 'application/json' });
});

test('allows an omitted optional payload but treats JSON null as a supplied body', () => {
  expect(readPayload(undefined, undefined, {}, false)).toEqual({});
  expect(() => readPayload(undefined, null, {}, false)).toThrow('Unsupported body media type: application/json');
});

test('reports unsupported schema validation for an inferred non-JSON media type', () => {
  const content = { 'text/plain': { schema: { type: 'string' } } };
  expect(() => readPayload(content, 'ok', {}, true)).toThrow(
    'Body schema validation is only supported for application/json; selected text/plain',
  );
});

test('retains diagnostic paths and supplies a fallback for empty backend errors', () => {
  expect(toReport({ valid: false, errors: [
    { instancePath: '/settings/0', message: 'invalid algorithm' },
    { instancePath: '', message: 'missing cost' },
  ] })).toEqual({ ok: false, reason: '/settings/0 invalid algorithm\nmissing cost' });
  expect(toReport({ valid: false })).toEqual({ ok: false, reason: 'OpenAPI validation failed' });
});
