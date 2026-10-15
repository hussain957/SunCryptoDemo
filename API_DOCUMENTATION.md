# SunCrypto Futures API & WebSocket Documentation

This document provides a comprehensive reference for all REST HTTP APIs and WebSocket streams available on the **SunCrypto Futures API** (`snc-futures-api`) service.

---

## 🌐 Server Base URLs

| Environment | REST API Base URL | WebSocket URL |
| :--- | :--- | :--- |
| **Production Server** | `https://fpa.suncrypto.in` | `wss://fpa.suncrypto.in/ws/public` |
| **Local Development** | `http://localhost:5000` | `ws://localhost:5000/ws/public` |

---

## 📌 General Conventions

### Symbol Representation
- Both **USDT-quoted** and **INR-quoted** contracts are supported (e.g., `BTCUSDT`, `ETHUSDT`, `BTCINR`, `ETHINR`).
- Symbols are case-insensitive in request parameters and automatically converted to uppercase.
- For INR pairs (`*INR`), the backend maps directly to the underlying USDT contract from venue sources, applying dynamic real-time USDT/INR currency conversion.

### Auto-Activation / Cold-Start Lifecycle (HTTP 202)
- When a symbol is requested for the very first time via REST or WebSocket, the system activates the underlying multiplexed upstream streams on demand.
- If the first data snapshot is still being buffered, endpoints respond with an **`HTTP 202 Accepted`**:
  ```json
  {
    "symbol": "BTCUSDT",
    "status": "activating",
    "hint": "first snapshot in flight, retry in a moment"
  }
  ```
- Subsequent calls immediately return **`HTTP 200 OK`** with full market data.

---

## 📑 Table of Contents

- [1. Exchange & Contract Information](#1-exchange--contract-information)
  - [GET /v1/exchange/contracts](#get-v1exchangecontracts) *(Primary for UI)*
  - [GET /v1/exchange/exchangeInfo](#get-v1exchangeexchangeinfo)
  - [GET /api/exchangeinfo](#get-apiexchangeinfo)
  - [GET /api/exchangeinfo/:symbol](#get-apiexchangeinfosymbol)
  - [GET /api/exchangeinfo/status](#get-apiexchangeinfostatus)
- [2. Order Book (Market Depth)](#2-order-book-market-depth)
  - [GET /api/orderbook/:symbol](#get-apiorderbooksymbol)
  - [GET /api/orderbook](#get-apiorderbook)
  - [GET /api/orderbook/status](#get-apiorderbookstatus)
  - [DELETE /api/orderbook/:symbol](#delete-apiorderbooksymbol)
- [3. Ticker & 24hr Price Statistics](#3-ticker--24hr-price-statistics)
  - [GET /api/ticker/:symbol](#get-apitickersymbol)
  - [GET /api/ticker](#get-apiticker)
  - [GET /api/ticker/status](#get-apitickerstatus)
  - [DELETE /api/ticker/:symbol](#delete-apitickersymbol)
- [4. Trades & Aggregated Trades](#4-trades--aggregated-trades)
  - [GET /api/trade/:symbol](#get-apitradesymbol)
  - [GET /api/trade](#get-apitrade)
  - [GET /api/trade/status](#get-apitradestatus)
  - [DELETE /api/trade/:symbol](#delete-apitradesymbol)
- [5. Candlesticks (K-Lines)](#5-candlesticks-k-lines)
  - [GET /api/kline/:symbol/:interval](#get-apiklinesymbolinterval)
  - [GET /api/kline/:symbol](#get-apiklinesymbol)
  - [GET /api/kline](#get-apikline)
  - [GET /api/kline/status](#get-apiklinestatus)
  - [DELETE /api/kline/:symbol/:interval?](#delete-apiklinesymbolinterval)
- [6. Funding Rate & Mark Price](#6-funding-rate--mark-price)
  - [GET /api/funding/:symbol](#get-apifundingsymbol)
  - [GET /api/funding/:symbol/info](#get-apifundingsymbolinfo)
  - [GET /api/funding/:symbol/history](#get-apifundingsymbolhistory)
  - [GET /api/funding/:symbol/premium](#get-apifundingsymbolpremium)
  - [GET /api/funding](#get-apifunding)
  - [GET /api/funding/status](#get-apifundingstatus)
- [7. System & Diagnostic APIs](#7-system--diagnostic-apis)
  - [GET /api/health](#get-apihealth)
  - [GET /api/](#get-api)
  - [GET /api/symbol/:symbol/status](#get-apisymbolsymbolstatus)
- [8. Admin APIs (Internal Only)](#8-admin-apis-internal-only)
  - [GET /api/admin/rate/USDTINR](#get-apiadminrateusdtinr)
  - [PUT /api/admin/rate/USDTINR](#put-apiadminrateusdtinr)
  - [DELETE /api/admin/rate/USDTINR](#delete-apiadminrateusdtinr)
- [9. WebSocket API (Public Streams)](#9-websocket-api-public-streams)
  - [Connection & Protocol Rules](#connection--protocol-rules)
  - [Message Types & Lifecycle](#message-types--lifecycle)
  - [Channel 1: depth (Order Book)](#channel-1-depth-order-book)
  - [Channel 2: ticker (24hr / Mini / Book Ticker)](#channel-2-ticker-24hr--mini--book-ticker)
  - [Channel 3: trade ( AggTrades)](#channel-3-trade-trades--aggtrades)
  - [Channel 4: kline (Candlesticks)](#channel-4-kline-candlesticks)
  - [Channel 5: funding (Funding Rate & Mark Price)](#channel-5-funding-funding-rate--mark-price)
