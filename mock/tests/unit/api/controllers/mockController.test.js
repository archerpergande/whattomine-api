const { MockController } = require('../../../../src/api/controllers/mockController');

test('reports a healthy server', () => {
  expect(new MockController().getHealth()).toEqual({ status: 'ok' });
});
