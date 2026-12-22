const express = require('express');
const { useContainer } = require('routing-controllers');
const { StubController } = require('../../../src/api/controllers/stubController');
const { MockController } = require('../../../src/api/controllers/mockController');
const { loadControlRoutes } = require('../../../src/loaders/controlRoutesLoader');

jest.mock('routing-controllers', () => ({
  ...jest.requireActual('routing-controllers'), useContainer: jest.fn(), useExpressServer: jest.fn(),
}));

test('resolves controllers from the request app even after another server has initialized', () => {
  const first = express();
  const second = express();
  loadControlRoutes(first, {});
  loadControlRoutes(second, {});
  const [container] = useContainer.mock.calls.at(-1);
  const action = { request: { app: first } };
  expect(container.get(StubController, action)).toBe(first.locals.stubController);
  expect(container.get(MockController, action)).toBe(first.locals.mockController);
  expect(container.get(StubController, action)).not.toBe(second.locals.stubController);
  expect(container.get(Object, action)).toBeUndefined();
});
