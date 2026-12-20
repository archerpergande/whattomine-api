module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/**/*.test.[jt]s', '<rootDir>/**/*.spec.[jt]s'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
  transform: {
    '^.+\\.[jt]s$': ['@swc/jest', {
      jsc: {
        target: 'es2022',
        parser: { syntax: 'typescript', decorators: true },
        transform: { legacyDecorator: true },
      },
      module: { type: 'commonjs' },
    }],
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    'packages/*/src/**/*.ts',
    '!**/*.d.ts',
  ],
  coverageProvider: 'v8',
};
