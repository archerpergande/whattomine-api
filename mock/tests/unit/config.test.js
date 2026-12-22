const { loadServerOptions, resolveSettings } = require('../../src/config');

test('strict validation and optional stubs are independent defaults', () => {
  expect(loadServerOptions({})).toEqual({ validation: 'strict', requireStub: false });
  expect(loadServerOptions({ MOCK_VALIDATION: 'loose', MOCK_REQUIRE_STUB: 'true', MOCK_SPEC: 'api.yaml' }))
    .toEqual({ validation: 'loose', requireStub: true, spec: 'api.yaml' });
});

test('the deprecated strict option affects only stub requirements and explicit settings win', () => {
  expect(loadServerOptions({ MOCK_STRICT: 'true' })).toMatchObject({ validation: 'strict', requireStub: true });
  expect(loadServerOptions({ MOCK_STRICT: 'true', MOCK_REQUIRE_STUB: 'false' }).requireStub).toBe(false);
  expect(resolveSettings({ strict: true, requireStub: false }).requireStub).toBe(false);
});

test.each(['MOCK_VALIDATION', 'MOCK_REQUIRE_STUB', 'MOCK_STRICT'])('rejects invalid %s', key => {
  expect(() => loadServerOptions({ [key]: 'invalid' })).toThrow(key);
});

test('rejects a non-boolean programmatic requirement', () => {
  expect(() => resolveSettings({ requireStub: 'false' })).toThrow('requireStub');
});
