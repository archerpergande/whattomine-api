module.exports = {
  ...require('../../jest.base.config.cjs'),
  displayName: 'stubs',
  coverageThreshold: {
    global: { branches: 95, functions: 94, lines: 85, statements: 85 },
  },
};
