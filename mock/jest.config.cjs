module.exports = {
  ...require('./jest.base.config.cjs'),
  displayName: 'server',
  moduleNameMapper: {
    '^@whattomine/(openapi|stubs)$': '<rootDir>/packages/$1/src/index.ts',
  },
  coverageDirectory: '<rootDir>/coverage/server',
  coverageThreshold: {
    global: { branches: 95, functions: 95, lines: 95, statements: 95 },
  },
};
