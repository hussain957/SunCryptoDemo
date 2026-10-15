# Public Market-Data API Reference

Base URL: `https://fpa.suncrypto.in`

All endpoints are **public** (no auth) unless noted. All responses are JSON.

---

## Health & System

### `GET /api/health`
Health check for load balancers / uptime monitors.

**Response 200:**
```json
{
  "status": "ok",
  "timestamp": "2026-10-07T00:00:00.000Z",
  "uptime": 12345.67
}
```

### `GET /`
Root welcome.

**Response 200:**
```json
{
  "service": "snc-futures-api",
  "status": "active",
  "version": "1.0.0"
}
```

### `GET /health`
Root health check (same as `/api/health`).

**Response 200:**
```json
{ "status": "ok" }
```

---

## Order Book

### `GET /api/orderbook`
List currently-active symbols.

**Response 200:**
```json
{ "symbols": ["BTCUSDT", "ETHUSDT", "SOLUSDT"] }
```

### `GET /api/orderbook/:symbol?depth=50`
Get the order book for a symbol. Auto-activates the symbol on first request.

**Query params:**
| Param | Default | Description |
|---|---|---|
| `depth` | `50` | Number of price levels, `1..500` |

**Response 200:**
```json
{
  "symbol": "BTCUSDT",
  "lastUpdateId": 11721671401717,
  "eventTime": 1730000000000,
  "transactionTime": 1730000000000,
  "seq": 12345,
  "bids": [["67000.00", "0.50000000"]],
  "asks": [["67000.50", "0.30000000"]]
}
```

**Response 202** (still activating):
```json
{
  "symbol": "BTCUSDT",
  "status": "activating",
  "hint": "first snapshot in flight, retry in a moment"
}
```

### `GET /api/orderbook/status`
Ingestion health.

**Response 200** (all live) / **503** (not synced):
```json
{ "healthy": true, "ingestors": [] }
```

### `DELETE /api/orderbook/:symbol`
Stop all streams for a symbol.

**Response 200:**
```json
{ "symbol": "BTCUSDT", "removed": true }
```

---

## Ticker

### `GET /api/ticker`
List active ticker symbols.

**Response 200:**
```json
{ "symbols": ["BTCUSDT", "ETHUSDT", "SOLUSDT"] }
```

### `GET /api/ticker/:symbol?type=ticker`
Get the latest ticker for a symbol.

**Query params:**
| Param | Default | Description |
|---|---|---|
| `type` | `ticker` | `ticker`, `miniTicker`, or `bookTicker` |

**Response 200:**
```json
{
  "symbol": "BTCUSDT",
  "type": "ticker",
  "seq": 12345,
  "data": {
    "lastPrice": "67000.00",
    "priceChange": "150.00",
    "priceChangePercent": "0.22",
    "volume": "1234.567",
    "highPrice": "67500.00",
    "lowPrice": "66500.00",
    "openPrice": "66850.00"
  }
}
```

**Response 202** (activating):
```json
{
  "symbol": "BTCUSDT",
  "type": "ticker",
  "status": "activating",
  "hint": "first ticker event in flight, retry in a moment"
}
```

### `GET /api/ticker/status`
Ingestion health. **200** / **503**.

### `DELETE /api/ticker/:symbol`
Stop all streams for a symbol.

---

## Trade

### `GET /api/trade`
List active trade symbols.

**Response 200:**
```json
{ "symbols": ["BTCUSDT", "ETHUSDT", "SOLUSDT"] }
```

### `GET /api/trade/:symbol?type=aggTrade&limit=50`
Get recent trades for a symbol.

**Query params:**
| Param | Default | Description |
|---|---|---|
| `type` | `aggTrade` | `aggTrade` or `trade` |
| `limit` | `50` | Number of trades, `1..500` |

**Response 200:**
```json
{
  "symbol": "BTCUSDT",
  "type": "aggTrade",
  "count": 50,
  "trades": [
    { "price": "67000.00", "quantity": "0.5", "time": 1730000000000 }
  ]
}
```

**Response 202** (activating).

### `GET /api/trade/status`
Ingestion health. **200** / **503**.

### `DELETE /api/trade/:symbol`
Stop all streams for a symbol.

---

## Kline (Candlesticks)

### `GET /api/kline`
List active kline symbols.

**Response 200:**
```json
{ "symbols": ["BTCUSDT", "ETHUSDT", "SOLUSDT"] }
```

### `GET /api/kline/:symbol`
List active intervals for a symbol.

**Response 200:**
```json
{ "symbol": "BTCUSDT", "intervals": ["1m", "5m", "1h"] }
```

### `GET /api/kline/:symbol/:interval?limit=100`
Get klines for a symbol + interval.

**Query params:**
| Param | Default | Description |
|---|---|---|
| `limit` | `100` | Number of candles, `1..500` |

**Valid intervals:** `1m, 3m, 5m, 15m, 30m, 1h, 2h, 4h, 6h, 8h, 12h, 1d, 3d, 1w, 1M`

**Response 200:**
```json
{
  "symbol": "BTCUSDT",
  "interval": "1m",
  "count": 100,
  "klines": [
    {
      "openTime": 1730000000000,
      "open": "67000.00",
      "high": "67500.00",
      "low": "66500.00",
      "close": "67200.00",
      "volume": "123.45",
      "closeTime": 1730000060000
    }
  ]
}
```

`klines` is returned **oldest-first** (the current in-progress candle is last).

**Response 202** (activating — first backfill still in flight, retry in a moment).

**Response 400** (invalid interval or symbol format):
```json
{ "error": "invalid interval", "interval": "abc", "valid": ["1m","3m","5m","15m","30m","1h","2h","4h","6h","8h","12h","1d","3d","1w","1M"] }
```

**Response 404** (unknown symbol — not a PERPETUAL/TRADING pair on the venue):
```json
{ "error": "unknown symbol", "symbol": "FAKEUSDT", "interval": "15m" }
```

**Response 503** (exchangeInfo cache still warming up right after a restart):
```json
{ "status": "warming_up", "symbol": "BTCUSDT", "interval": "1m", "hint": "exchangeInfo cache still loading, retry in a moment" }
```

### `GET /api/kline/status`
Ingestion health. **200** / **503**.

### `DELETE /api/kline/:symbol/:interval?`
Stop all intervals (or one interval) for a symbol.

---

## Funding Rate

### `GET /api/funding`
List active funding symbols (USDT only; INR are derived, not separate workers).

**Response 200:**
```json
{ "symbols": ["BTCUSDT", "ETHUSDT", "SOLUSDT"] }
```

### `GET /api/funding/status`
Ingestion health. **200** (all live) / **503**.

### `GET /api/funding/:symbol`
Get the current funding rate for a symbol (USDT or INR). Auto-activates ingestion on first request.

**Response 200:**
```json
{
  "symbol": "BTCUSDT",
  "snapshot": {
    "symbol": "BTCUSDT",
    "markPrice": "60000.00",
    "indexPrice": "59990.00",
    "estimatedSettlePrice": "59995.00",
    "fundingRate": "0.0001",
    "interestRate": "0.0000",
    "nextFundingTime": 1730000000000,
    "eventTime": 1730000000000
  },
  "metadata": {
    "symbol": "BTCUSDT",
    "fundingIntervalHours": 8,
    "fetchedAt": 1730000000000
  },
  "inrSnapshot": {
    "symbol": "BTCINR",
    "markPrice": "6000000.00",
    "indexPrice": "5999000.00",
    "estimatedSettlePrice": "5999500.00",
    "fundingRate": "0.0001",
    "interestRate": "0.0000",
    "nextFundingTime": 1730000000000
  },
  "seq": 1,
  "ts": 1730000000000
}
```

Notes:
- `fundingRate` / `interestRate` are percentages and are **not** INR-converted; only the mark/index/settle prices are converted for INR symbols.
- `inrSnapshot` is present only for USDT symbols (derived INR view).

**Response 202** (activating — first snapshot in flight, retry in a moment):
```json
{ "symbol": "BTCUSDT", "status": "activating", "hint": "first funding snapshot in flight, retry in a moment" }
```

**Response 400** (invalid symbol).

### `GET /api/funding/:symbol/info`
Funding interval + cap/floor metadata.

**Response 200:**
```json
{
  "symbol": "BTCUSDT",
  "fundingIntervalHours": 8,
  "adjustedFundingRateCap": "0.00300",
  "adjustedFundingRateFloor": "-0.00300",
  "fetchedAt": 1730000000000
}
```

### `GET /api/funding/:symbol/history?limit=100`
Funding rate history. INR symbols are translated to their USDT twin for the Binance call.

**Query params:**
| Param | Default | Description |
|---|---|---|
| `limit` | `100` | Number of entries, `1..1000` |
| `startTime` | — | Start time (ms) |
| `endTime` | — | End time (ms) |

**Response 200:**
```json
{
  "symbol": "BTCUSDT",
  "entries": [
    { "symbol": "BTCUSDT", "fundingRate": "0.0001", "fundingTime": 1730000000000, "markPrice": "60000.00" }
  ]
}
```

### `GET /api/funding/:symbol/premium`
Passthrough to Binance `premiumIndex`. Activates ingestion as a side effect.

**Response 200:**
```json
{
  "symbol": "BTCUSDT",
  "markPrice": "60000.00",
  "indexPrice": "59990.00",
  "estimatedSettlePrice": "59995.00",
  "fundingRate": "0.0001",
  "interestRate": "0.0000",
  "nextFundingTime": 1730000000000,
  "eventTime": 1730000000000
}
```

---

## Exchange Info (Contracts)

### `GET /api/exchangeInfo`
Returns the full stored contract document.

**Response 200:**
```json
{
  "markets": ["INR", "USDT"],
  "contracts": [
    {
      "name": "BTCINR",
      "contractName": "Bitcoin",
      "makerFee": 0.05,
      "takerFee": 0.1,
      "filters": [],
      "maintenanceMarginConfig": []
    }
  ]
}
```

If nothing imported yet:
```json
{ "markets": [], "contracts": [] }
```

### `GET /api/exchangeInfo/:name`
Get a single contract (name is case-insensitive).

**Response 200:** the stored contract JSON.

**Response 404:**
```json
{ "error": "Contract not found" }
```

---

## Exchange Info (Raw Binance-shaped)

### `GET /api/exchangeinfo`
Full raw exchangeInfo snapshot (symbols, assets, rate limits).

**Response 200:**
```json
{
  "exchangeFilters": [],
  "rateLimits": [],
  "serverTime": 1730000000000,
  "assets": [],
  "symbols": [],
  "timezone": "UTC",
  "fetchedAt": 1730000000000,
  "hasInrDerived": true
}
```

**Response 202** (still warming up).

### `GET /api/exchangeinfo/:symbol`
Get a single symbol's raw info.

**Response 200:** the symbol object.

**Response 404:**
```json
{ "error": "symbol not found in exchangeInfo", "symbol": "BTCINR" }
```

### `GET /api/exchangeinfo/status`
Ingestion health. **200** / **503**.

---

## v1 Exchange (Enriched Contracts)

### `GET /v1/exchange/contracts?market=INR&symbol=BTCINR`
Enriched contract format for trading UIs.

**Query params:**
| Param | Description |
|---|---|
| `market` | `INR` or `USDT` |
| `symbol` | e.g. `BTCINR` |

**Response 200:**
```json
{
  "markets": ["INR", "USDT"],
  "contracts": [
    {
      "name": "BTCINR",
      "contractName": "Bitcoin",
      "slug": "bitcoin",
      "tags": ["PoW", "Crypto"],
      "makerFee": 0.05,
      "takerFee": 0.1,
      "maxLeverage": "150",
      "depthGrouping": ["0.1", "1", "10"],
      "iconUrl": "https://...",
      "market": "INR"
    }
  ],
  "generatedAt": 1730000000000,
  "usdtInrRate": 86.5
}
```

**Response 202** (still warming up).

### `GET /v1/exchange/exchangeInfo`
Binance-shaped passthrough (same as `/api/exchangeinfo`).

---

## Admin — Contract Import

### `POST /api/admin/contracts/import`
Fetches the contract list from `CONTRACTS_SOURCE_URL`, cleans it, and stores it in Redis.

**Request body (all optional):**
```json
{
  "dropMatching": "zzvendor",
  "dryRun": true,
  "prune": false
}
```

| Field | Type | Description |
|---|---|---|
| `dropMatching` | string | Word to strip from contracts (case-insensitive) |
| `dryRun` | boolean | If `true`, writes nothing — just reports |
| `prune` | boolean | If `true`, deletes contracts no longer in source |

**Response 200:**
```json
{
  "dryRun": true,
  "written": false,
  "count": 12,
  "added": ["BTCINR"],
  "changed": ["ETHINR"],
  "removedFromSource": [],
  "pruned": [],
  "droppedFields": ["BTCINR.supportUrl"],
  "iconUrlBlanked": 12,
  "updatedAt": 1791203508888
}
```

**Error responses:**
| Status | When |
|---|---|
| `400` | Invalid source (missing `contracts`, duplicate name, etc.) |
| `409` | Another import is already running |
| `502` | Source fetch failed / non-200 / non-JSON |

---

## WebSocket

### `wss://fpa.suncrypto.in/ws/public`
Live streaming gateway for real-time market data.

---

### 1. Connect

```
wss://fpa.suncrypto.in/ws/public
```

**Limits:**
- Max connections per IP: `10` (default)
- Max subscriptions per client: `40`
- Subscribe rate limit: `5` msgs/sec (burst up to 10)
- Slow-client drop: if send buffer exceeds 1 MB, connection is terminated

---

### 2. Subscribe

Send a JSON message:

```json
{
  "type": "subscribe",
  "channel": "depth",
  "symbol": "BTCUSDT",
  "params": { "depth": 100 }
}
```

| Field | Type | Description |
|---|---|---|
| `type` | string | `"subscribe"` |
| `channel` | string | `depth`, `ticker`, `trade`, `kline`, or `funding` |
| `symbol` | string | Trading pair, case-insensitive (e.g. `BTCUSDT`, `BTCINR`) |
| `params` | object | Channel-specific (see below) |

**Confirmation:**
```json
{
  "type": "subscribed",
  "channel": "depth",
  "symbol": "BTCUSDT",
  "subject": "md.depth.BTCUSDT"
}
```

**Then a snapshot** (initial state):
```json
{
  "type": "depthSnapshot",
  "symbol": "BTCUSDT",
  "data": { "symbol": "BTCUSDT", "bids": [], "asks": [], "lastUpdateId": 0 }
}
```

**Then live updates:**
```json
{
  "type": "depthUpdate",
  "symbol": "BTCUSDT",
  "data": { "bids": [["67000.00", "0.5"]], "asks": [] }
}
```

---

### 3. Channels & params

#### `depth` — Order book
```json
{ "type": "subscribe", "channel": "depth", "symbol": "BTCUSDT", "params": { "depth": 100 } }
```
- `params.depth`: `1..500` (optional, default 100)
- Snapshot: `depthSnapshot` | Updates: `depthUpdate`

#### `ticker` — Ticker
```json
{ "type": "subscribe", "channel": "ticker", "symbol": "BTCUSDT", "params": { "type": "ticker" } }
```
- `params.type`: `ticker`, `miniTicker`, or `bookTicker` (default `ticker`)
- Snapshot: `tickerSnapshot` | Updates: `tickerUpdate`

#### `trade` — Trades
```json
{ "type": "subscribe", "channel": "trade", "symbol": "BTCUSDT", "params": { "type": "aggTrade" } }
```
- `params.type`: `aggTrade` or `trade` (default `aggTrade`)
- Snapshot: `tradeSnapshot` | Updates: `tradeUpdate`

#### `kline` — Candlesticks
```json
{ "type": "subscribe", "channel": "kline", "symbol": "BTCUSDT", "params": { "interval": "1m", "limit": 100 } }
```
- `params.interval`: `1m, 3m, 5m, 15m, 30m, 1h, 2h, 4h, 6h, 8h, 12h, 1d, 3d, 1w, 1M` (**required**)
- `params.limit`: `1..500` (optional, default 100)
- Snapshot: `klineSnapshot` | Updates: `klineUpdate`

The `klineSnapshot` `data` includes both:
- `klines` — candles **oldest-first** (up to `limit`), and
- `current` / `closed` — the legacy fields (unchanged).

#### `funding` — Funding rate
```json
{ "type": "subscribe", "channel": "funding", "symbol": "BTCUSDT" }
```
- `symbol`: `BTCUSDT` (USDT) or `BTCINR` (INR-converted view)
- Snapshot: `fundingSnapshot` | Updates: `fundingUpdate`

The `fundingSnapshot` / `fundingUpdate` `data` is the same `FundingRateRender` shape as `GET /api/funding/:symbol` (with `snapshot`, `metadata`, `inrSnapshot`, `seq`, `ts`).

---

### 4. Unsubscribe

```json
{
  "type": "unsubscribe",
  "channel": "depth",
  "symbol": "BTCUSDT",
  "params": { "depth": 100 }
}
```

---

### 5. Error messages

```json
{ "type": "error", "message": "unknown channel \"depth\"" }
{ "type": "error", "message": "subscribe rate limit exceeded, slow down" }
{ "type": "error", "message": "subscription limit reached" }
{ "type": "error", "message": "invalid JSON" }
```

---

### 6. Heartbeat

The server pings every **30 seconds**. Clients should respond with a pong (the `ws` library does this automatically). If a client doesn't respond, the server terminates the connection.

---

### 7. Example (Node.js)

```js
const WebSocket = require('ws');
const ws = new WebSocket('wss://fpa.suncrypto.in/ws/public');

ws.on('open', () => {
  ws.send(JSON.stringify({
    type: 'subscribe',
    channel: 'depth',
    symbol: 'BTCUSDT',
    params: { depth: 100 },
  }));
});

ws.on('message', (raw) => {
  const msg = JSON.parse(raw.toString());
  console.log(msg.type, msg.symbol, msg.data);
});
```
