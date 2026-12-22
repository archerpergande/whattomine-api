const { createStub } = require('../src');

test('normalizes the method and matcher headers without changing caller input', () => {
  const matcher = { headers: { 'X-Token': 'value' }, body: { name: 'original' } };
  const stub = createStub('get', '/op', { response: { status: 200 } }, matcher);

  expect(stub.method).toBe('GET');
  expect(stub.path).toBe('/op');
  expect(stub.match).toEqual({ headers: { 'x-token': 'value' }, body: { name: 'original' } });
  expect(matcher.headers).toEqual({ 'X-Token': 'value' });

  matcher.body.name = 'changed';
  expect(stub.match.body.name).toBe('original');
});

test('copies response behavior without validating its status', () => {
  const behavior = {
    response: { status: 200.5, body: { value: 'original' } },
    raw: true,
    delayMs: 5,
  };
  const stub = createStub('POST', '/op', behavior);

  expect(stub.respond).toEqual(behavior);

  behavior.response.body.value = 'changed';
  expect(stub.respond.response.body.value).toBe('original');
});
