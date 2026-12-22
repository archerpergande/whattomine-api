const { OpenAPIValidator } = require('../src');
const { loadValidatorFixture, item } = require('./fixtures');

const ok = { ok: true, reason: null };
let parse, validator;

beforeAll(async () => {
  const fixture = await loadValidatorFixture();
  parse = fixture.parse;
  validator = new OpenAPIValidator(fixture.spec);
});

test('exchange reports keep independent diagnostics even when both sides fail', () => {
  const request = parse({ path: '/items/bad' });
  const response = item({ body: undefined });
  const incoming = validator.validateRequest(request);
  const outgoing = validator.validateResponse(request, response);
  expect(incoming.ok).toBe(false);
  expect(outgoing.ok).toBe(false);
  expect(validator.validate({ request, response })).toEqual({
    ok: false, reason: [incoming.reason, outgoing.reason].join('\n'), request: incoming, response: outgoing,
  });
  expect(validator.validate({ request, response: item() }).response).toEqual(ok);
});
