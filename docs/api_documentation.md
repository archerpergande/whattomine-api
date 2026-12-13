# WhatToMine API Documentation

Base URL: `https://whattomine.com/api/v1`

## API Authorization

To access the API endpoints, you need to include your API token for authorization. There are two ways to include your token:

### Authorization Header

Include the following header in your HTTP request:

```text
Authorization: Token <your_api_token>
```

### Query Parameter

Alternatively, you can include your API token as a query parameter in the URL:

```text
?api_token=<your_api_token>
```

Replace `<your_api_token>` with your actual API token.
Note: The Authorization header method is preferred for security reasons, especially when making POST requests.

## Rate Limiting

API requests are subject to monthly rate limits based on your subscription plan. Every API response includes headers to help you track your usage:

### Rate Limit Headers

- **X-RateLimit-Limit**: Your monthly request limit
- **X-RateLimit-Used**: Number of requests made this month
- **X-RateLimit-Remaining**: Number of requests remaining this month

**Example response headers**

```text
X-RateLimit-Limit: 10000
X-RateLimit-Used: 150
X-RateLimit-Remaining: 9850
```

## Error responses

The service may return additional status codes. See [OpenAPI limitations](../spec/openapi_limitations.md) for live test coverage.

### 401 Unauthorized

Sending a request with a missing or invalid API token returns HTTP `401`. Responses omit the rate-limit headers.

```json
{"error":"unauthorized"}
```

### 402 Payment Required

Sending a business account exclusive request returns HTTP `402`.

```json
{"error":"business subscription required"}
```

### 429 Too Many Requests

Exceeding the monthly request quota returns HTTP `429`.

**Example status and headers** (illustrative values for an exhausted monthly quota):

```http
HTTP/1.1 429 Too Many Requests
X-RateLimit-Limit: 10000
X-RateLimit-Used: 10000
X-RateLimit-Remaining: 0
```

The API documentation does not specify a response body for this status.

## Calculation Endpoint

### `GET /calculate`

Calculate mining profitability based on provided parameters.

This endpoint provides a shorthand syntax for passing in per-algorithm settings, so that they fit within the request URL limits. See the POST version for a more machine-friendly format.

#### Request Parameters

- **cost**: Electricity cost (optional)
- **fee**: Pool fee in percent, 0-100, deducted from rewards and revenue. When omitted, each coin’s own default_fee applies
- **Algorithm parameters**: Format `{algorithm_name}={power}|{hashrate}{unit}|{fee}`, where the optional fee overrides the global one for that algorithm

**Example**

```text
https://whattomine.com/api/v1/calculate?cost=0.1&lrev2=1500|145M&eth=2000|100G
```

**Example with a 1% pool fee everywhere, except 0.5% on Ethash**

```text
https://whattomine.com/api/v1/calculate?cost=0.1&fee=1&lrev2=1500|145M&eth=2000|100G|0.5
```

#### Response

Returns a list of coins with their profitability metrics based on the input parameters.

### `POST /calculate`

Calculate mining profitability based on provided parameters.

#### Request Parameters

- **cost**: Electricity cost (float)
- **fee**: Pool fee in percent, 0-100, deducted from rewards and revenue. When omitted, each coin’s own default_fee applies
- **settings**: Array of algorithm settings, each accepting an optional fee that overrides the global one for that algorithm

**Example request body**

```text
{
  "cost": 0.1,
  "fee": 1,
  "settings": [
    {
      "algorithm": "sha256",
      "power": 3500,
      "hashrate": 110000000000000,
      "fee": 0.5
    },
  ]
}
```

#### Response

Returns a list of coins with their profitability metrics based on the input parameters.

```json
[
  {
    "id": 1,
    "tag": "BTC",
    "name": "Bitcoin",
    "estimated_rewards": "0.03116",
    "estimated_rewards24": "0.02996",
    "btc_revenue": "0.03115865",
    "btc_revenue24": "0.02996024",
    "revenue": "121.18",
    "revenue24": "116.52",
    "profit": "112.78",
    "profit24": "108.12"
  }
]
```

## Algorithms Endpoint

### `GET /algorithms`

Retrieve a list of supported mining algorithms.

#### Request Parameters

None required.

#### Response

Returns a list of available mining algorithms.

```text
[
  {
    "name": "Aion",
    "param_name": "eqa"
  },
  {
    "name": "Argon2d-NIM",
    "param_name": "a2n"
  },
  {
    "name": "Autolykos",
    "param_name": "al"
  },
  # ...
]
```

## Coins Endpoint

### `GET /coins`

Retrieve a list of active coins with their current statistics and exchange rates.

#### Request Parameters

None required.

#### Response

Returns a list of active coins, including their latest statistics and current exchange rates.

default_fee is the fee in percent the calculation endpoint deducts for that coin when no fee is given, derived from the coin’s luck and orphan rate.

```text
[
  {
    "id": 57,
    "tag": "ALPH",
    "name": "Alephium",
    "algorithm": "Blake3",
    "algo_param_name": "b3",
    "lagging": false,
    "testing": false,
    "default_fee": 1.0,
    "last_update": "2018-12-17T10:37:01.000Z",
    "nethash": 877038100746891,
    "last_block": 1451338,
    "difficulty": 3.508152402987565e+15,
    "difficulty24": 3.808152402987565e+15,
    "difficulty3": 3.608152402987565e+15,
    "difficulty7": 3.308152402987565e+15,
    "difficulty14": 3.408152402987565e+15,
    "difficulty30": 3.708152402987565e+15,
    "exchanges": [
      {
        "name": "Poloniex",
        "last_update": "2018-12-17T10:37:01.000Z",
        "price": 2.5e-05,
        "price24": 2.5e-05,
        "price3": 2.5e-05,
        "price7": 2.5e-05,
        "price14": 2.5e-05,
        "price30": 2.5e-05,
        "volume": 1.0
      }
    ]
  },
  # ...
]
```

### `GET /coins/{id}/stats_history`

Retrieve historical network difficulty and hashrate data for a specific coin, with one data point per day.

**Business Subscription Required.** This endpoint requires a Business subscription to access.

#### Request Parameters

- **id**: The ID of the coin (required, in URL path — same IDs as /api/v1/coins)
- **start_date**: ISO 8601 date YYYY-MM-DD (optional, defaults to 30 days ago)
- **end_date**: ISO 8601 date YYYY-MM-DD (optional, defaults to yesterday)

Dates outside the coin's available stat range are clamped to that range — no error is returned. The response includes min_date and max_date so you can discover the full range of available data for the coin.

#### Response

Returns daily difficulty and network hashrate for the coin over the requested range. Difficulty and nethash are returned as strings to preserve precision for high-scale coins (e.g. BTC's nethash exceeds JavaScript's Number.MAX_SAFE_INTEGER). Parse them with BigInt in JS, or as numeric strings in other languages.

nethash is raw hashes per second (no unit scaling).

```text
{
  "coin": {
    "id": 1,
    "tag": "BTC",
    "name": "Bitcoin"
  },
  "min_date": "2018-12-17",
  "max_date": "2025-12-31",
  "start_date": "2025-12-01",
  "end_date": "2025-12-31",
  "data": [
    {
      "date": "2025-12-01",
      "difficulty": "123456789012345.0",
      "nethash": "640000000000000000000.0"
    },
    # ...
  ]
}
```

## NiceHash

### `GET /nicehash/{id}/stats_history`

Retrieve historical NiceHash hashrate and price data for a NiceHash algorithm, with one data point per day.

**Business Subscription Required.** This endpoint requires a Business subscription to access.

#### Request Parameters

- **id**: The ID of the NiceHash entry (required, in URL path — the id of results with tag NICEHASH in /api/v1/calculate)
- **start_date**: ISO 8601 date YYYY-MM-DD (optional, defaults to 30 days ago)
- **end_date**: ISO 8601 date YYYY-MM-DD (optional, defaults to yesterday)

Dates are clamped to the available stat range the same way as for coins.

#### Response

Returns NiceHash's 24h average speed (raw hashes per second) and price (in BTC per day, as used in WhatToMine calculations) for each day. Both are returned as strings.

```text
{
  "coin": {
    "id": 1,
    "tag": "NICEHASH",
    "name": "Nicehash-Scrypt",
    "algorithm": "Scrypt"
  },
  "min_date": "2015-08-22",
  "max_date": "2025-12-31",
  "start_date": "2025-12-01",
  "end_date": "2025-12-31",
  "data": [
    {
      "date": "2025-12-01",
      "speed": "206599810318151.8",
      "price": "0.0058137657488597835"
    },
    # ...
  ]
}
```

## GPUs Endpoint

### `GET /gpus`

Retrieve a list of available GPUs with their mining performance data.

#### Request Parameters

None required.

#### Response

Returns a list of GPUs with their supported algorithms, hashrates, and power consumption.

```text
[
  {
    "id": 1,
    "name": "NVIDIA GeForce RTX 4090",
    "release_date": "2022-10-12",
    "algorithms": [
      {
        "name": "Ethash",
        "hashrate": 125000000,
        "power": 350
      },
      {
        "name": "KawPow",
        "hashrate": 62000000,
        "power": 370
      }
    ]
  },
  # ...
]
```

### `GET /gpus/{gpu_id}/history`

Retrieve historical mining revenue data for a specific GPU.

**Paid Subscription Required.** This endpoint requires a paid subscription to access.

#### Request Parameters

- **gpu_id**: The ID of the GPU (required, in URL path)

- **coin_tag**: Force showing history for specific coin instead of highest daily revenue coin (optional, in URL query)

#### Response

Returns historical revenue data for the specified GPU, showing daily performance metrics.

```text
[
  {
    "coin": {
      "id": 151,
      "tag": "ETH"
    },
    "date": "2023-12-01",
    "revenue24_btc": "0.00045123",
    "revenue24_usd": "18.45"
  },
  # ...
]
```

## ASICs Endpoint

### `GET /asics`

Retrieve a list of available ASIC miners with their mining performance data.

#### Request Parameters

None required.

#### Response

Returns a list of ASIC miners with their supported algorithms, hashrates, and power consumption. Discontinued ASICs are not included. Variants of one model (different hashrate bins, eco modes, hydro versions) share manufacturer and model and differ in variant.

```text
[
  {
    "id": 1,
    "name": "Antminer S19 XP",
    "manufacturer": "Bitmain",
    "model": "Antminer S19 XP",
    "variant": null,
    "release_date": "2022-03-15",
    "algorithms": [
      {
        "name": "SHA-256",
        "hashrate": 140000000000000,
        "power": 3010
      }
    ]
  },
  # ...
]
```

### `GET /asics/{asic_id}/history`

Retrieve historical mining revenue data for a specific ASIC miner.

**Paid Subscription Required.** This endpoint requires a paid subscription to access.

#### Request Parameters

- **asic_id**: The ID of the ASIC miner (required, in URL path)

- **coin_tag**: Force showing history for specific coin instead of highest daily revenue coin (optional, in URL query)

#### Response

Returns historical revenue data for the specified ASIC miner, showing daily performance metrics.

```text
[
  {
    "coin": {
      "id": 1,
      "tag": "BTC"
    },
    "date": "2023-12-01",
    "revenue24_btc": "0.00312456",
    "revenue24_usd": "128.75"
  },
  # ...
]
```

## Custom Hardware Endpoints

Custom GPUs and ASICs are the ones you configured under My hardware. These endpoints only return hardware owned by the API key's account. Their IDs are separate from stock GPU/ASIC IDs, and history is not available for them. To calculate profitability, pass their algorithms to the settings parameter of the calculation endpoint.

### `GET /custom_gpus`

#### Request Parameters

None required.

#### Response

Returns your custom GPUs with the algorithms that have a hashrate set. Hashrate is in H/s.

```text
[
  {
    "id": 12,
    "name": "RTX 4090 undervolted",
    "manufacturer": "NVIDIA",
    "algorithms": [
      {
        "name": "KawPow",
        "hashrate": "60000000.0",
        "power": 300
      }
    ]
  },
  # ...
]
```

### `GET /custom_asics`

#### Request Parameters

None required.

#### Response

Returns your custom ASICs. based_on_asic_id is the stock ASIC it was customized from, or null when created from scratch. Hashrate is in H/s.

```text
[
  {
    "id": 7,
    "name": "Antminer S19 XP (custom)",
    "manufacturer": "Bitmain",
    "based_on_asic_id": 1,
    "algorithms": [
      {
        "name": "SHA-256",
        "hashrate": "141500000000000.0",
        "power": 2950
      }
    ]
  },
  # ...
]
```

These endpoints provide essential information for cryptocurrency mining calculations and decision-making. The API is designed to be user-friendly and provide up-to-date information on algorithms, coins, mining hardware, and profitability calculations.
