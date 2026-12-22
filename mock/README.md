# OpenAPI stub server

Run `npm --prefix mock3 ci` and `npm --prefix mock3 start` on Node.js 24. The server listens on `http://127.0.0.1:4012`; use `GET /_mock/health` for readiness. Set `MOCK_SPEC` to load another OpenAPI document or `MOCK_STRICT=true` to return 501 for unstubbed requests.

SDK requests are routed and validated against the loaded OpenAPI document. A matching stub supplies the response; otherwise, the server uses a documented example or generated response when available.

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

Use an OpenAPI path template, such as `/gpus/{id}/history`. An optional `match` object selects requests by path parameters, query, headers, or body. More specific matches take priority; ties go to the newest stub. Omit `count` for unlimited uses. Registration response validation is advisory.

| Control request | Result |
| --- | --- |
| `GET /_mock/health` | Returns `{"status":"ok"}` |
| `POST /_mock/stubs` | Register a stub and return its ID |
| `GET /_mock/stubs` | List registered IDs |
| `GET /_mock/stubs/:id` | Inspect a stub |
| `DELETE /_mock/stubs/:id` | Remove a stub |
| `POST /_mock/stubs/clear` | Remove all stubs |

Run `npm --prefix mock3 test` for the workspace package tests and HTTP integration suite. The integration tests start the CLI on an ephemeral loopback port and use the control endpoints to configure each mock.
