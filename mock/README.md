# OpenAPI stub server

Run `npm --prefix mock ci` and `npm --prefix mock start` from the repository root on Node.js 24. The server listens on `http://127.0.0.1:4012`. Use `GET /_mock/health` for readiness. Set `MOCK_SPEC` to load another OpenAPI document locally.

## Runtime settings

Edit `mock/.env` and restart with npm or recreate the Compose service with `docker compose -f mock/compose.yaml up -d mock`. The shell overrides values in the file. The defaults are `MOCK_VALIDATION=strict` and `MOCK_REQUIRE_STUB=false`.

| MOCK_VALIDATION | MOCK_REQUIRE_STUB | Incoming requests and stub responses | When no stub matches |
| --- | --- | --- | --- |
| strict | false | Validate against OpenAPI | Generate a documented response |
| strict | true | Validate against OpenAPI | Return 404 |
| loose | false | Skip OpenAPI validation | Generate a documented response for known operations, otherwise 404 |
| loose | true | Skip OpenAPI validation | Return 404 |

Strict mode rejects invalid stub registrations with HTTP 400 before storing them. It validates requests before matching, so invalid inputs do not consume stubs. Unknown paths return 404 and unsupported methods on known paths return 405. A required stub disables generation, including documented error examples. With optional stubs, a known operation without a usable fixture returns 501.

Loose mode accepts undocumented paths and methods, including templates like `PATCH /external/{id}`. Literal routes take precedence over templates. The control API still enforces the registration structure and reserves `/_mock`. Both modes load a valid contract at startup.

Programmatic callers can use `createApp({ validation: 'loose', requireStub: true })`. The deprecated `strict` option and `MOCK_STRICT` variable apply only when the corresponding new stub requirement is absent, including from `.env`. Invalid settings fail startup.

## Stubs

Register a stub with `POST /_mock/stubs`:

```json
{
  "method": "GET",
  "path": "/algorithms",
  "count": 2,
  "response": {
    "status": 429,
    "headers": { "X-RateLimit-Remaining": "0" }
  }
}
```

Use a path template such as `/gpus/{id}/history`. Each `{id}` captures one nonempty path segment. Both validation modes ignore trailing slashes and decode parameter values after splitting the path. An optional `match` object selects requests by path parameters, query, headers, or body.

Among matching stubs with uses available, the server prefers fewer path parameters, then more specific match criteria, then the newest registration. Omit `count` for unlimited uses.

| Control request | Result |
| --- | --- |
| `GET /_mock/health` | Returns `{"status":"ok"}` |
| `POST /_mock/stubs` | Register a stub and return its ID |
| `GET /_mock/stubs` | List registered IDs |
| `GET /_mock/stubs/:id` | Inspect a stub |
| `DELETE /_mock/stubs/:id` | Remove a stub |
| `POST /_mock/stubs/clear` | Remove all stubs |

## Docker

Run these commands from the repository root with Docker Compose. Only the mock server starts by default.

```sh
docker compose -f mock/compose.yaml up --build mock
```

The server listens on `http://127.0.0.1:4012`. Set `MOCK_PORT` to choose another host port.

### Run the test suite in Docker

The `test` service includes Node.js, Jest, SWC and Supertest. It runs the package, server, CLI and type checks without requiring a local Node.js installation. Rebuild after editing source, tests or the contract.

```sh
docker compose -f mock/compose.yaml run --rm --build test
docker compose -f mock/compose.yaml run --rm test npm run test:unit
docker compose -f mock/compose.yaml run --rm test npm run test:integration
docker compose -f mock/compose.yaml run --rm test npm test -w @whattomine/openapi
docker compose -f mock/compose.yaml run --rm test npm run test:coverage
```

Coverage reports persist on the host under `mock/coverage`, `mock/packages/openapi/coverage` and `mock/packages/stubs/coverage`. Each HTML report opens at `lcov-report/index.html` inside its report directory.

### Test the production image over HTTP

The `test-docker` service waits for two isolated servers, one with the default settings and one with loose validation and required stubs. Supertest checks the production image over the Compose network, including all 12 contract operations and an undocumented route. Neither test server publishes a host port. These checks run separately from `npm test` and coverage.

```sh
docker compose -f mock/compose.yaml run --rm --build test-docker
docker compose -f mock/compose.yaml rm -sf mock-test mock-test-loose
```

The second command removes the test servers left running by Compose. It leaves the regular `mock` service alone.

## Testing

Run `npm --prefix mock test` from the repository root for all Jest suites, the CLI build and the OpenAPI public type assertions. Tests run locally without API credentials.

| Command from the repository root | Scope |
| --- | --- |
| `npm --prefix mock run test:unit` | Server modules in `tests/unit`, organized like `src` |
| `npm --prefix mock run test:integration` | Supertest requests against Express, including the WhatToMine contract |
| `npm --prefix mock run test:packages` | OpenAPI and stubs workspace tests |
| `npm --prefix mock run test:server` | Server unit and integration tests |
| `npm --prefix mock run test:jest` | All in-process tests in a single Jest run |
| `npm --prefix mock run test:e2e` | Build and launch the CLI on an ephemeral loopback port |
| `npm --prefix mock run test:watch` | Watch server tests |
| `npm --prefix mock run test:types` | Workspace public type assertions |
| `npm --prefix mock run test:coverage:packages` | Independent coverage reports under each package's `coverage/` directory |
| `npm --prefix mock run test:coverage:server` | Server source coverage in `mock/coverage/server` |
| `npm --prefix mock run test:coverage` | Run package and server coverage separately and enforce each suite's thresholds |
| `npm --prefix mock run test:coverage:combined` | Combined report in `mock/coverage` without threshold enforcement |
| `npm --prefix mock run typecheck` | TypeScript checks including the OpenAPI public interface |

Run `npm test`, `npm run test:watch`, or `npm run test:coverage` inside either package. From the repository root, select a workspace with `npm --prefix mock test -w @whattomine/openapi` or `npm --prefix mock run test:coverage -w @whattomine/stubs`.

Each suite extends `jest.base.config.cjs` and sets its own coverage minimums in `jest.config.cjs`. Server and OpenAPI require 95% for every metric. Stubs requires 95% branches, 94% functions and 85% lines and statements. The reports include type-only TypeScript modules.

Jest uses SWC and resolves the workspace packages to source for in-process tests. Use `*.test.js` for these suites and `tests/e2e/*.e2e.js` for process tests. The CLI suite runs against compiled output and its child processes do not contribute to Jest coverage.
