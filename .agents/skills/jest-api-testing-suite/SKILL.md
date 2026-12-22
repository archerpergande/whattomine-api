---
name: jest-api-testing-suite
description: Create and structure Jest test suites for Node.js and Express REST APIs following layered unit and integration conventions (index, router, controller, service), resource-object API clients with Superagent, coverage thresholds, Husky git hooks, ESLint, and GitHub Actions CI. Use when asked to scaffold Jest tests, build REST API test suites, add Superagent integration tests, or configure CI/lint/coverage for Jest.
---

# Jest API Testing Suite

Build maintainable, layered Jest test suites for Node.js and Express REST APIs with clear unit/integration boundaries, resource-object API automation, and CI/hook enforcement.

## When to Use

- Scaffold a Jest testing suite for a new or existing Node.js or Express API.
- Organize API tests across entry, router, controller, and service layers.
- Add REST API automation tests using Jest and Superagent with reusable resource objects.
- Wire up coverage thresholds, ESLint, Husky pre-commit/pre-push hooks, and GitHub Actions workflows for Jest.

## Steps

1. Choose the suite layout based on the target:
   - Layered service/API tests: organize specs around `index.test.js`, `router.test.js`, `controller.test.js`, and `service.test.js` (or matching `*.test.js` modules) so routing, request validation, business logic, and external I/O stay isolated.
   - HTTP contract and automation tests: pair Jest with Superagent (or Supertest against an Express app instance) and resource-object helpers that encapsulate endpoints, headers, auth payloads, and response assertions.
   - Keep unit specs deterministic by mocking external clients and resetting mocks in `beforeEach` or `afterEach`.

2. Configure Jest and npm scripts:
   - Add `jest.config.js` (or `jest.config.mjs`) with explicit `testEnvironment: "node"`, `collectCoverageFrom`, and `coverageThreshold` enforcement.
   - Expose scripts in `package.json`: `test`, `test:watch`, `test:coverage`, `test:integration`, and `lint`.
   - Separate fast unit tests from live/integration API specs using file naming or Jest projects so local feedback stays fast.

3. Implement layered test files:
   - `index.test.js`: verify app startup wiring, middleware registration, error-handler attachment, and graceful shutdown/export contracts.
   - `router.test.js`: verify HTTP methods, paths, route params, and middleware ordering without executing full downstream I/O.
   - `controller.test.js`: test request parsing, status codes, response payloads, and error mapping with mocked services.
   - `service.test.js`: test domain logic, edge cases, validation errors, and repository/SDK interactions using `jest.fn()` or `jest.spyOn()`.

4. Add resource-object API automation (when testing live or mounted HTTP endpoints):
   - Create `tests/resources/<entity>.resource.js` modules exposing methods like `create`, `getById`, `update`, and `remove` built on Superagent.
   - Centralize base URL, auth token injection, and correlation headers in one client factory.
   - Assert status codes, schema/field invariants, and cleanup of synthetic test records in `afterAll` or `afterEach`.

5. Enforce quality gates with linting, Husky, and GitHub Actions:
   - Add ESLint rules for test files (including Jest globals/plugin rules) so lint checks catch leaks and unused mocks.
   - Configure Husky hooks (for example, `pre-commit` running lint/staged checks and `pre-push` running unit tests).
   - Add `.github/workflows/test.yml` to run install, lint, unit tests, and coverage checks on pull requests and pushes to main branches.

6. Verify the suite before finishing:
   - Run the unit test command and coverage report.
   - Confirm no unmocked network calls occur in unit specs and no test fixtures mutate shared state across files.

## Gotchas

- Leaking mocks across tests: always call `jest.clearAllMocks()` or `jest.restoreAllMocks()` in cleanup hooks, and avoid mutating shared fixture objects inside assertions.
- Coupling router tests to databases: mock service layers at module boundaries so routing regressions are caught without database flakiness.
- Unbounded Superagent retries or hanging handles: close servers/pools in `afterAll` and set explicit request timeouts in API automation clients.
- Overly brittle snapshots: prefer explicit status, header, and payload assertions for REST contracts; reserve snapshots for small serialized formatters.
