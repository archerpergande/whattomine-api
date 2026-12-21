const { existsSync } = require('node:fs');
const { join } = require('node:path');
const { workspaces } = require('./package.json');

// Jest accepts thresholds only at the top level of a multi-project run.
// Each workspace enforces its own thresholds in its standalone coverage run.
const projects = [__dirname, ...workspaces.map(dir => join(__dirname, dir))]
  .filter(dir => existsSync(join(dir, 'jest.config.cjs')))
  .map(rootDir => {
    const { coverageThreshold, ...config } = require(join(rootDir, 'jest.config.cjs'));
    return { ...config, rootDir };
  });

module.exports = {
  projects,
  coverageProvider: 'v8',
  collectCoverageFrom: ['src/**/*.ts', 'packages/*/src/**/*.ts', '!**/*.d.ts'],
};
