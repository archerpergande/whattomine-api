---
name: jest-api-testing
description: Scaffold and maintain Jest API testing suites with layered unit tests and Superagent resource objects.
---

# Jest API Testing Suite Templates

## `jest.config.js`

```js
module.exports = {
  testEnvironment: 'node',
  collectCoverageFrom: ['src/**/*.js', '!src/**/*.test.js'],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
};
```

## Resource Object (`tests/resources/users.resource.js`)

```js
const request = require('superagent');

class UsersResource {
  constructor(baseUrl, token) {
    this.baseUrl = baseUrl;
    this.token = token;
  }

  list() {
    return request
      .get(`${this.baseUrl}/api/users`)
      .set('Authorization', `Bearer ${this.token}`)
      .timeout({ response: 5000, deadline: 10000 });
  }

  create(payload) {
    return request
      .post(`${this.baseUrl}/api/users`)
      .set('Authorization', `Bearer ${this.token}`)
      .send(payload)
      .timeout({ response: 5000, deadline: 10000 });
  }
}

module.exports = { UsersResource };
```

## GitHub Actions (`.github/workflows/test.yml`)

```yaml
name: Jest CI

on:
  pull_request:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: 'npm'
      - run: npm ci
      - run: npm run lint
      - run: npm run test:coverage
```
