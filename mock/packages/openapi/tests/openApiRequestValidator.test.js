const { OpenAPIRequestValidator } = require('../src');
const { loadValidatorFixture } = require('./fixtures');

const ok = { ok: true, reason: null };
let parse, requests;

beforeAll(async () => {
  const fixture = await loadValidatorFixture();
  parse = fixture.parse;
  requests = new OpenAPIRequestValidator(fixture.spec);
});

describe('request validation', () => {
  test('reports a backend exception as a validation failure', () => {
    const validateRequest = jest.fn(() => {
      throw new Error('Request schema unavailable');
    });
    const validator = new OpenAPIRequestValidator({ backend: { validator: { validateRequest } } });

    expect(validator.validateRequest(parse())).toEqual({
      ok: false, reason: 'Error: Request schema unavailable',
    });
  });

  test('passes normalized headers and the original payload to the matched route', () => {
    const validateRequest = jest.fn().mockReturnValue({ valid: true });
    const validator = new OpenAPIRequestValidator({ backend: { validator: { validateRequest } } });
    const request = parse({
      method: 'POST', headers: { 'Content-Type': 'application/json' }, query: { pageSize: '2' }, body: 3,
    });

    expect(validator.validateRequest(request)).toEqual(ok);
    expect(validateRequest).toHaveBeenCalledWith({
      method: 'POST', path: '/items/4', headers: { 'content-type': 'application/json' },
      query: { pageSize: '2' }, body: 3,
    }, 'POST /items/{id}');
    expect(request.httpRequest.headers).toEqual({ 'Content-Type': 'application/json' });
  });

  test('validates numeric query fields without changing the original strings', () => {
    const request = parse({ query: { limit: '2' } });
    expect(requests.validateRequest(request)).toEqual(ok);
    expect(request.httpRequest.query.limit).toBe('2');
  });

  test.each([
    [{ path: '/items/bad' }, /id/],
    [{ query: { limit: '0' } }, /limit/],
    [{ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: -1 }, /minimum|>=/],
  ])('explains invalid input %p', (input, reason) => {
    expect(requests.validateRequest(parse(input))).toEqual({ ok: false, reason: expect.stringMatching(reason) });
  });
});
