# whattomine-api

An unofficial, independently maintained OpenAPI contract for the [WhatToMine v1 API](https://whattomine.com/api-docs). SDK authors can use it to build clients and test them offline against the included response examples.

| File | Purpose |
| --- | --- |
| [OpenAPI specification](spec/openapi.yaml) | Paths, operations, authentication, parameters, schemas, and sample responses. |
| [Coverage and limitations](spec/openapi_limitations.md) | Evidence for undocumented responses, gaps in live coverage, and planned Business subscription tests. |
| [API documentation snapshot](docs/api_documentation.md) | The reference used for the documented operations and examples. |

## Using the contract

Open `spec/openapi.yaml` in an OpenAPI 3.1-compatible viewer or validator. The file uses JSON syntax, which is also valid YAML, and its component references resolve within the same document. For reproducible SDK tests, pin a commit or release tag and use its examples as fixtures.

The API base URL is `https://whattomine.com/api/v1`. Live requests require a WhatToMine API token. Send it using the `Authorization: Token <your_api_token>` header. Reading the contract and running fixture-based tests require no credentials.

## Testing an SDK with the mock server

The [mock server](https://github.com/archerpergande/whattomine-api/blob/feature/mock-server/mock/README.md) validates requests against the contract and returns example responses without a live API token. Check out `feature/mock-server` and start Docker Compose from the repository root.

```sh
docker compose -f mock/compose.yaml up --build -d --wait mock
```

Set your SDK's base URL to `http://127.0.0.1:4012` and call `GET /algorithms`. The mock serves routes directly at the root, so omit the live API's `/api/v1` prefix.

To test retry handling, register a one-use rate limit response before calling the SDK.

```sh
curl -X POST http://127.0.0.1:4012/_mock/stubs \
  -H 'Content-Type: application/json' \
  -d '{"method":"GET","path":"/algorithms","count":1,"response":{"status":429}}'
```

The next `GET /algorithms` returns HTTP 429. A retry receives the usual HTTP 200 example. Stop the server with `docker compose -f mock/compose.yaml down`.

## Maintaining the contract

Edit the specification directly. Match published response examples to the reference documentation. When recording undocumented behavior, identify the operation, subscription level where relevant, status code, and observed response in the coverage notes. Remove credentials, session cookies, and account identifiers from captures.
