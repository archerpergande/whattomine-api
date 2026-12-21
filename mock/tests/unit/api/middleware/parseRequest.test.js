const express = require('express');
const { parseRequest } = require('../../../../src/api/middleware/parseRequest');

jest.mock('express', () => {
  const read = jest.fn();
  return { text: () => read, read };
});

beforeEach(() => {
  express.read.mockImplementation((_req, _res, done) => done());
});

test('filters unsupported fields and stores the resolved request in response locals', () => {
  const req = {
    method: 'POST', path: '/items', body: '{}',
    headers: { accept: 'text/plain', absent: undefined },
    query: { page: '1', tags: ['a', 'b'], nested: {}, mixed: ['a', 1] },
  };
  const res = { locals: {} };
  const next = jest.fn();
  const parser = { parse: jest.fn(() => ({ operation: 'create' })) };
  parseRequest(parser)(req, res, next);
  expect(parser.parse).toHaveBeenCalledWith({
    method: 'POST', path: '/items', body: '{}',
    headers: { accept: 'text/plain' }, query: { page: '1', tags: ['a', 'b'] },
  });
  expect(res.locals.request).toEqual({ operation: 'create' });
  expect(next.mock.calls).toEqual([[]]);
});

test.each(['reader', 'parser'])('forwards a %s error exactly once', source => {
  const error = new Error(source);
  const parser = { parse: jest.fn(() => { throw error; }) };
  if (source === 'reader') express.read.mockImplementationOnce((_req, _res, done) => done(error));
  const next = jest.fn();
  const res = { locals: {} };
  parseRequest(parser)({ headers: {}, query: {}, body: '' }, res, next);
  expect(parser.parse).toHaveBeenCalledTimes(source === 'reader' ? 0 : 1);
  expect(next.mock.calls).toEqual([[error]]);
  expect(res.locals).toEqual({});
});
