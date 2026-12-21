const { OpenAPIRequestParser, OpenAPIResponseValidator } = require('../src');
const { loadResponses, loadValidatorFixture, item } = require('./fixtures');

const ok = { ok: true, reason: null };
let parse, responses;

beforeAll(async () => {
  const fixture = await loadValidatorFixture();
  parse = fixture.parse;
  responses = new OpenAPIResponseValidator(fixture.spec);
});

describe('response validation', () => {
  test('rejects invalid HTTP status codes even with a default response', async () => {
    const spec = await loadResponses({ default: { description: 'Fallback' } });
    const request = new OpenAPIRequestParser(spec).parse({ method: 'GET', path: '/items/4' });
    const validator = new OpenAPIResponseValidator(spec);

    for (const status of [99, 200.5, 600]) {
      expect(validator.validateResponse(request, { status })).toEqual({
        ok: false, reason: `Undocumented response status: ${status}`,
      });
    }
    expect(validator.validateResponse(request, { status: 599 })).toEqual(ok);
  });

  test('reports an undocumented status when the operation lacks a response map', () => {
    const request = parse();
    delete request.operation.responses;
    expect(responses.validateResponse(request, item())).toEqual({
      ok: false, reason: 'Undocumented response status: 200',
    });
  });

  test('accepts an empty 404 response and rejects an undocumented body', () => {
    expect(responses.validateResponse(parse(), { status: 404 })).toEqual(ok);
    expect(responses.validateResponse(parse(), { status: 404, body: null })).toEqual({
      ok: false, reason: 'Error: Unsupported body media type: application/json',
    });
  });

  test('still validates headers when the documented media type has no schema', async () => {
    const spec = await loadResponses({
      200: {
        description: 'Free-form JSON',
        headers: { 'X-Count': { required: true, schema: { type: 'integer' } } },
        content: { 'application/json': {} },
      },
    });
    const request = new OpenAPIRequestParser(spec).parse({ method: 'GET', path: '/items/4' });
    const validator = new OpenAPIResponseValidator(spec);
    expect(validator.validateResponse(request, item())).toEqual(ok);
    expect(validator.validateResponse(request, item({ headers: {} }))).toEqual({
      ok: false, reason: expect.stringMatching(/x-count/i),
    });
  });

  test('accepts extra headers and normalizes media type case and parameters', () => {
    const headers = { 'X-COUNT': '1', 'Content-Type': 'Application/JSON; charset=utf-8', 'X-Trace': 'abc' };
    expect(responses.validateResponse(parse(), item({ headers }))).toEqual(ok);
  });

  test.each([
    [{ headers: {} }, /x-count/i],
    [{ body: { id: 'invalid' } }, /id/],
    [{ body: undefined }, /Missing body/],
    [{ body: null }, /object/],
    [{ headers: { 'Content-Type': 'text/plain' } }, /Unsupported body media type: text\/plain/],
    [{ headers: { 'Content-Type': ['application/json', 'text/plain'] } }, /Conflicting Content-Type/],
    [{ status: 418 }, /Undocumented response status: 418/],
  ])('rejects %p with a diagnostic', (changes, reason) => {
    expect(responses.validateResponse(parse(), item(changes))).toEqual({
      ok: false, reason: expect.stringMatching(reason),
    });
  });

  test.each([['GET', 204], ['GET', 304], ['HEAD', 200]])('%s %i requires an omitted body', (method, status) => {
    const request = parse({ method });
    expect(responses.validateResponse(request, { status })).toEqual(ok);
    expect(responses.validateResponse(request, { status, body: null })).toEqual({
      ok: false, reason: 'Response must have no body',
    });
  });
});
