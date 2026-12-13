# OpenAPI specification limitations

The [OpenAPI specification](openapi.yaml) uses the [public WhatToMine API documentation](https://whattomine.com/api-docs) for successful response examples (`200`) and monthly rate limiting (`429`). All other response codes currently included in the specification come from live API tests. The public documentation does not specify their status codes or error bodies.

| Status | Live observation | Coverage |
| --- | --- | --- |
| `401 Unauthorized` | Both a missing token and an invalid token returned `{"error":"unauthorized"}`. | Tested on `GET /algorithms`. The specification reuses this response across authenticated operations. Other operations were not individually tested for `401`. |
| `402 Payment Required` | A valid non-Business token returned `{"error":"business subscription required"}`. | Tested on both `GET /coins/{id}/stats_history` and `GET /nicehash/{id}/stats_history`. |

Successful access to the two Business-exclusive endpoints has not been tested with a Business account. Their `200` schemas and examples come from the public documentation. Only the subscription denial was verified live for these endpoints.

**The live API may return additional status codes that this specification does not cover.**

## Further testing with a Business API key

When a Business key is available, run the following checks on both statistics history endpoints. Use an active coin ID from `GET /coins`. For NiceHash, use the ID of a result tagged `NICEHASH` from `POST /calculate`.

| Check | Request and evidence to collect |
| --- | --- |
| Successful access and default dates | Omit both dates. Verify the status and response schema, then compare the returned range with the documented defaults of 30 days ago through yesterday, taking the available range into account. Record `min_date` and `max_date` for the boundary checks. |
| Daily records and precision | Request a short interval known to contain data. Check the entry identity, dates, and whether numeric values arrive as JSON strings. Compare the SDK's parsed decimals with the original strings for coin `difficulty` and `nethash`, and NiceHash `speed` and `price`. |
| Date boundaries | Request a known day with identical start and end dates to check inclusivity. Then test each date parameter on its own. Extend a range past each available boundary and compare the effective dates and daily records with the documented clamping behavior. |
| Invalid dates | Send a reversed range and a malformed date in separate requests using a direct HTTP client so SDK validation cannot mask the server response. Record whether each returns an error, an empty result, or an adjusted range. |
| Unknown ID | Repeat a successful request with only the ID changed to an unused positive integer. Record the status and body, including any empty success response. |

For each live case, record the method, path, date parameters, HTTP status, content type, rate-limit headers, and response body. Keep the key and authorization header out of captures. Use sanitized results to update the specification and offline tests once the behavior is verified.
