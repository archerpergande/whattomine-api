module.exports = {
  testEnvironment: 'node',
  restoreMocks: true,
  moduleNameMapper: {
    '^@whattomine/(openapi|stubs)$': '<rootDir>/packages/$1/src/index.ts',
  },
  testMatch: ['<rootDir>/**/*.test.[jt]s', '<rootDir>/**/*.spec.[jt]s'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
  // Compile the ESM reference parser and the backend's dynamic import to CommonJS.
  transformIgnorePatterns: [
    '/node_modules/(?!@apidevtools/json-schema-ref-parser/|openapi-backend/refparser\\.js$)',
  ],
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
