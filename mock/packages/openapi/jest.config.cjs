module.exports = {
  ...require('../../jest.base.config.cjs'),
  displayName: 'openapi',
  coverageThreshold: {
    global: { branches: 95, functions: 95, lines: 95, statements: 95 },
  },
};
