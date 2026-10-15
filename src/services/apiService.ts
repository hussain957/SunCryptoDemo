import axios from 'axios';

// Centralized SunCrypto Futures API Service for React Native
export const API_BASE_URL = 'https://fpa.suncrypto.in';
export const WS_BASE_URL = 'wss://fpa.suncrypto.in/ws/public';

// Pre-configured Axios instance
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  },
});

export interface OrderBookLevel {
  p: string; // price
  s: string; // size
  d: number; // depth percent (0-100)
  total?: string;
}

export interface TickerData {
  symbol: string;
  lastPrice: string;
  priceChange: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
  quoteVolume: string;
}

export interface FundingData {
  symbol: string;
  markPrice: string;
  indexPrice: string;
  fundingRate: string;
  nextFundingTime: number;
}

export interface TradeItem {
  id: string | number;
  price: string;
  size: string;
  time: string;
  isBuy: boolean;
}

export interface KlineItem {
  time: number;
  closeTime?: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ContractInfo {
  name: string;
  contractName: string;
  slug?: string;
  tags?: string[];
  makerFee?: number;
  takerFee?: number;
  maxLeverage?: string;
  market?: string;
  depthGrouping?: string[];
  iconUrl?: string;
}

// Get currency symbol ('₹' for INR symbols, '$' for USDT/USD)
export function getCurrencySign(symbol?: string): string {
  if (!symbol) return '$';
  return symbol.toUpperCase().endsWith('INR') ? '₹' : '$';
}

// Format prices dynamically based on magnitude and currency locale (INR vs USDT)
export function formatSymbolPrice(val: number | string, symbol?: string): string {
  const num = typeof val === 'string' ? parseFloat(val) : val;
  if (isNaN(num)) return typeof val === 'string' ? val : '0.00';

  const isINR = symbol ? symbol.toUpperCase().endsWith('INR') : false;

  let decimals = 2;
  if (num < 0.01) {
    decimals = 6;
  } else if (num < 1) {
    decimals = 4;
  } else if (num < 10) {
    decimals = 3;
  } else {
    decimals = 2;
  }

  const fixed = num.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');

  let formattedInt = intPart;
  if (isINR) {
    // Indian Lakh/Crore system: e.g. 79,78,709
    const lastThree = intPart.slice(-3);
    const rest = intPart.slice(0, -3);
    formattedInt = rest
      ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree
      : lastThree;
  } else {
    // International / Western system: e.g. 83,372.30
    formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
}

// Format quantity / volume cleanly
export function formatQuantity(val: number | string): string {
  const num = typeof val === 'string' ? parseFloat(val) : val;
  if (isNaN(num)) return '0.00';
  if (num >= 1000) return num.toFixed(1);
  if (num >= 1) return num.toFixed(3);
  return num.toFixed(4);
}

// 1. Available symbols
export async function fetchAvailableSymbols(): Promise<string[]> {
  try {
    // Primary: fetch available symbols from /api/ticker
    const res = await apiClient.get('/api/ticker');
    const json = res.data;
    if (json && Array.isArray(json.symbols) && json.symbols.length > 0) {
      return json.symbols;
    }
  } catch (err) {
    console.warn('Error fetching available symbols from /api/ticker:', err);
  }

  try {
    // Dynamic fallback: fetch from /v1/exchange/contracts
    const contracts = await fetchContracts();
    if (contracts && contracts.length > 0) {
      return contracts.map((c) => c.name);
    }
  } catch (err) {
    console.warn('Error fetching symbols from contracts fallback:', err);
  }

  return [];
}

// 2. Contracts enriched info
export async function fetchContracts(market?: string): Promise<ContractInfo[]> {
  try {
    const url = market ? `/v1/exchange/contracts?market=${market}` : '/v1/exchange/contracts';
    const res = await apiClient.get(url);
    const json = res.data;
    if (json && Array.isArray(json.contracts)) {
      return json.contracts;
    }
  } catch (err) {
    console.warn('Error fetching contracts:', err);
  }
  return [];
}

// 3. REST helper to fetch orderbook snapshot
export async function fetchOrderBook(symbol = 'BTCUSDT', depth = 20): Promise<{ bids: OrderBookLevel[]; asks: OrderBookLevel[]; lastPrice?: string }> {
  try {
    const res = await apiClient.get(`/api/orderbook/${symbol}?depth=${depth}`);
    const json = res.data;
    if (json && Array.isArray(json.bids) && Array.isArray(json.asks)) {
      let maxQty = 1;
      let bidTotal = 0;
      const parsedBids = json.bids.map(([p, s]: [string, string]) => {
        const qty = parseFloat(s) || 0;
        bidTotal += qty;
        if (qty > maxQty) maxQty = qty;
        return { p, s, qty, total: bidTotal.toFixed(3) };
      });

      let askTotal = 0;
      const parsedAsks = json.asks.map(([p, s]: [string, string]) => {
        const qty = parseFloat(s) || 0;
        askTotal += qty;
        if (qty > maxQty) maxQty = qty;
        return { p, s, qty, total: askTotal.toFixed(3) };
      });

      const bids: OrderBookLevel[] = parsedBids.map((b: any) => ({
        p: formatSymbolPrice(b.p, symbol),
        s: formatQuantity(b.s),
        d: Math.min(Math.round((b.qty / maxQty) * 100), 100),
        total: b.total,
      }));

      const asks: OrderBookLevel[] = parsedAsks.map((a: any) => ({
        p: formatSymbolPrice(a.p, symbol),
        s: formatQuantity(a.s),
        d: Math.min(Math.round((a.qty / maxQty) * 100), 100),
        total: a.total,
      }));

      return { bids, asks };
    }
  } catch (err) {
    console.warn('Error fetching orderbook REST:', err);
  }
  return { bids: [], asks: [] };
}

// 4. REST Ticker
export async function fetchTicker(symbol = 'BTCUSDT'): Promise<TickerData | null> {
  try {
    const res = await apiClient.get(`/api/ticker/${symbol}?type=ticker`);
    const json = res.data;
    const d = (json && json.data && json.data.data) || (json && json.data) || json;
    if (d && d.lastPrice) {
      return {
        symbol: d.symbol || symbol,
        lastPrice: d.lastPrice,
        priceChange: d.priceChange || '0.00',
        priceChangePercent: d.priceChangePercent || '0.00',
        highPrice: d.highPrice || '0.00',
        lowPrice: d.lowPrice || '0.00',
        volume: d.volume || '0.00',
        quoteVolume: d.quoteVolume || '0.00',
      };
    }
  } catch (err) {
    console.warn('Error fetching ticker REST:', err);
  }
  return null;
}

// 5. REST Batch Tickers
export async function fetchTickersBatch(symbols: string[]): Promise<Record<string, TickerData>> {
  const map: Record<string, TickerData> = {};
  await Promise.all(
    symbols.map(async (s) => {
      const t = await fetchTicker(s);
      if (t) map[s] = t;
    })
  );
  return map;
}

// 6. REST Funding
export async function fetchFunding(symbol = 'BTCUSDT'): Promise<FundingData | null> {
  try {
    const res = await apiClient.get(`/api/funding/${symbol}`);
    const json = res.data;
    if (json && json.snapshot) {
      return {
        symbol: json.symbol || symbol,
        markPrice: json.snapshot.markPrice || '0',
        indexPrice: json.snapshot.indexPrice || '0',
        fundingRate: json.snapshot.fundingRate || '0.0001',
        nextFundingTime: json.snapshot.nextFundingTime || Date.now() + 8 * 3600 * 1000,
      };
    }
  } catch (err) {
    console.warn('Error fetching funding REST:', err);
  }
  return null;
}

// 7. REST Recent Trades
export async function fetchRecentTrades(symbol = 'BTCUSDT', limit = 30): Promise<TradeItem[]> {
  try {
    const res = await apiClient.get(`/api/trade/${symbol}?type=aggTrade&limit=${limit}`);
    const json = res.data;
    if (json && Array.isArray(json.trades)) {
      return json.trades.map((t: any) => {
        const d = new Date(t.tradeTime || t.time || Date.now());
        const time = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`;
        return {
          id: t.aggTradeId || t.tradeId || Math.random(),
          price: formatSymbolPrice(t.price, symbol),
          size: formatQuantity(t.quantity || t.qty || '0'),
          time,
          isBuy: !t.isBuyerMaker,
        };
      });
    }
  } catch (err) {
    console.warn('Error fetching trades REST:', err);
  }
  return [];
}

// 8. REST Klines
export async function fetchKlines(symbol = 'BTCUSDT', interval = '1h', limit = 60): Promise<KlineItem[]> {
  try {
    const res = await apiClient.get(`/api/kline/${symbol}/${interval}?limit=${limit}`);
    const json = res.data;
    if (json && Array.isArray(json.klines) && json.klines.length > 0) {
      return json.klines.map((k: any) => ({
        time: k.openTime || k.time,
        closeTime: k.closeTime,
        open: parseFloat(k.open),
        high: parseFloat(k.high),
        low: parseFloat(k.low),
        close: parseFloat(k.close),
        volume: parseFloat(k.volume || '0'),
      }));
    }
    // Handle lazy aggregator activation on first request
    if (json && json.status === 'activating') {
      await new Promise((resolve) => setTimeout(() => resolve(null), 1000));
      const retryRes = await apiClient.get(`/api/kline/${symbol}/${interval}?limit=${limit}`);
      const retryJson = retryRes.data;
      if (retryJson && Array.isArray(retryJson.klines)) {
        return retryJson.klines.map((k: any) => ({
          time: k.openTime || k.time,
          closeTime: k.closeTime,
          open: parseFloat(k.open),
          high: parseFloat(k.high),
          low: parseFloat(k.low),
          close: parseFloat(k.close),
          volume: parseFloat(k.volume || '0'),
        }));
      }
    }
  } catch (err) {
    console.warn('Error fetching klines REST:', err);
  }
  return [];
}

// 9. REST Contract Details
export async function fetchContractDetails(symbol = 'BTCUSDT'): Promise<any | null> {
  try {
    const res = await apiClient.get(`/v1/exchange/contracts?symbol=${symbol}`);
    const json = res.data;
    if (json && Array.isArray(json.contracts) && json.contracts.length > 0) {
      return json.contracts[0];
    }
  } catch (err) {
    console.warn('Error fetching contract details:', err);
  }
  return null;
}

// 10. Dedicated WebSocket Manager for Single Symbol (Trade & Charts screens)
export class FuturesWebSocket {
  private ws: WebSocket | null = null;
  private symbol: string;
  private onOrderBookUpdate?: (bids: OrderBookLevel[], asks: OrderBookLevel[]) => void;
  private onTickerUpdate?: (ticker: TickerData) => void;
  private onFundingUpdate?: (funding: FundingData) => void;
  private onTradeUpdate?: (trade: TradeItem) => void;
  private onKlineUpdate?: (kline: KlineItem) => void;
  private klineInterval: string;
  private isDestroyed = false;

  constructor(
    symbol = 'BTCUSDT',
    callbacks?: {
      onOrderBook?: (bids: OrderBookLevel[], asks: OrderBookLevel[]) => void;
      onTicker?: (ticker: TickerData) => void;
      onFunding?: (funding: FundingData) => void;
      onTrade?: (trade: TradeItem) => void;
      onKline?: (kline: KlineItem) => void;
      klineInterval?: string;
    }
  ) {
    this.symbol = symbol;
    this.onOrderBookUpdate = callbacks?.onOrderBook;
    this.onTickerUpdate = callbacks?.onTicker;
    this.onFundingUpdate = callbacks?.onFunding;
    this.onTradeUpdate = callbacks?.onTrade;
    this.onKlineUpdate = callbacks?.onKline;
    this.klineInterval = callbacks?.klineInterval || '1h';
    this.connect();
  }

  private connect() {
    if (this.isDestroyed) return;
    try {
      this.ws = new WebSocket(WS_BASE_URL);

      this.ws.onopen = () => {
        // Subscribe to depth, ticker, funding, trade, kline
        this.send({
          type: 'subscribe',
          channel: 'depth',
          symbol: this.symbol,
          params: { depth: 20 },
        });

        this.send({
          type: 'subscribe',
          channel: 'ticker',
          symbol: this.symbol,
          params: { type: 'ticker' },
        });

        this.send({
          type: 'subscribe',
          channel: 'funding',
          symbol: this.symbol,
        });

        this.send({
          type: 'subscribe',
          channel: 'trade',
          symbol: this.symbol,
          params: { type: 'aggTrade' },
        });

        this.send({
          type: 'subscribe',
          channel: 'kline',
          symbol: this.symbol,
          params: { interval: this.klineInterval, limit: 50 },
        });
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.handleMessage(msg);
        } catch (e) {
          // ignore
        }
      };

      this.ws.onerror = () => { };

      this.ws.onclose = () => {
        if (!this.isDestroyed) {
          setTimeout(() => this.connect(), 3000);
        }
      };
    } catch (e) {
      if (!this.isDestroyed) {
        setTimeout(() => this.connect(), 3000);
      }
    }
  }

  private send(data: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  private handleMessage(msg: any) {
    if (!msg || !msg.type) return;

    // Depth snapshot or update
    if (msg.type === 'depthSnapshot' || msg.type === 'depthUpdate') {
      const data = msg.data || msg;
      if (data && data.bids && data.asks) {
        let maxQty = 1;
        let bidTotal = 0;
        const parsedBids = data.bids.slice(0, 15).map(([p, s]: [string, string]) => {
          const qty = parseFloat(s) || 0;
          bidTotal += qty;
          if (qty > maxQty) maxQty = qty;
          return { p, s, qty, total: bidTotal.toFixed(3) };
        });

        let askTotal = 0;
        const parsedAsks = data.asks.slice(0, 15).map(([p, s]: [string, string]) => {
          const qty = parseFloat(s) || 0;
          askTotal += qty;
          if (qty > maxQty) maxQty = qty;
          return { p, s, qty, total: askTotal.toFixed(3) };
        });

        const bids: OrderBookLevel[] = parsedBids.map((b: any) => ({
          p: formatSymbolPrice(b.p, this.symbol),
          s: formatQuantity(b.s),
          d: Math.min(Math.round((b.qty / maxQty) * 100), 100),
          total: b.total,
        }));

        const asks: OrderBookLevel[] = parsedAsks.map((a: any) => ({
          p: formatSymbolPrice(a.p, this.symbol),
          s: formatQuantity(a.s),
          d: Math.min(Math.round((a.qty / maxQty) * 100), 100),
          total: a.total,
        }));

        this.onOrderBookUpdate?.(bids, asks);
      }
    }

    // Ticker snapshot or update
    if (msg.type === 'tickerSnapshot' || msg.type === 'tickerUpdate') {
      const d = (msg.data && msg.data.data) || msg.data;
      if (d && d.lastPrice) {
        this.onTickerUpdate?.({
          symbol: d.symbol || this.symbol,
          lastPrice: d.lastPrice,
          priceChange: d.priceChange || '0.00',
          priceChangePercent: d.priceChangePercent || '0.00',
          highPrice: d.highPrice || '0.00',
          lowPrice: d.lowPrice || '0.00',
          volume: d.volume || '0.00',
          quoteVolume: d.quoteVolume || '0.00',
        });
      }
    }

    // Funding snapshot or update
    if (msg.type === 'fundingSnapshot' || msg.type === 'fundingUpdate') {
      const f = (msg.data && msg.data.snapshot) || msg.data;
      if (f && f.markPrice) {
        this.onFundingUpdate?.({
          symbol: f.symbol || this.symbol,
          markPrice: f.markPrice,
          indexPrice: f.indexPrice,
          fundingRate: f.fundingRate,
          nextFundingTime: f.nextFundingTime,
        });
      }
    }

    // Trade snapshot or update
    if ((msg.type === 'tradeUpdate' || msg.type === 'tradeSnapshot') && msg.data) {
      const tradeList = Array.isArray(msg.data.trades) ? msg.data.trades : Array.isArray(msg.data) ? msg.data : [msg.data];
      tradeList.forEach((t: any) => {
        if (!t.price) return;
        const d = new Date(t.tradeTime || t.time || Date.now());
        const time = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`;
        this.onTradeUpdate?.({
          id: t.aggTradeId || t.tradeId || Math.random(),
          price: formatSymbolPrice(t.price, this.symbol),
          size: formatQuantity(t.quantity || t.qty || '0'),
          time,
          isBuy: !t.isBuyerMaker,
        });
      });
    }

    // Kline update
    if (msg.type === 'klineUpdate' && msg.data) {
      const k = msg.data.current || (msg.data.open !== undefined ? msg.data : null);
      if (k) {
        this.onKlineUpdate?.({
          time: k.openTime || k.time,
          closeTime: k.closeTime,
          open: parseFloat(k.open),
          high: parseFloat(k.high),
          low: parseFloat(k.low),
          close: parseFloat(k.close),
          volume: parseFloat(k.volume || '0'),
        });
      }
    }
  }

  public destroy() {
    this.isDestroyed = true;
    if (this.ws) {
      try {
        this.ws.close();
      } catch (e) { }
      this.ws = null;
    }
  }
}

// 11. Multi-Ticker WebSocket Manager (For Markets & Home screens)
export class MultiTickerWebSocket {
  private ws: WebSocket | null = null;
  private symbols: string[] = [];
  private onTickerUpdate: (ticker: TickerData) => void;
  private isDestroyed = false;

  constructor(symbols: string[], onTickerUpdate: (ticker: TickerData) => void) {
    this.symbols = symbols;
    this.onTickerUpdate = onTickerUpdate;
    this.connect();
  }

  private connect() {
    if (this.isDestroyed || this.symbols.length === 0) return;
    try {
      this.ws = new WebSocket(WS_BASE_URL);

      this.ws.onopen = () => {
        // Subscribe each symbol to ticker channel (respecting rate limits)
        this.symbols.forEach((symbol, index) => {
          setTimeout(() => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN && !this.isDestroyed) {
              this.ws.send(JSON.stringify({
                type: 'subscribe',
                channel: 'ticker',
                symbol,
                params: { type: 'ticker' },
              }));
            }
          }, index * 100);
        });
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'tickerSnapshot' || msg.type === 'tickerUpdate') {
            const d = (msg.data && msg.data.data) || msg.data;
            if (d && d.lastPrice) {
              this.onTickerUpdate({
                symbol: d.symbol || msg.symbol,
                lastPrice: d.lastPrice,
                priceChange: d.priceChange || '0.00',
                priceChangePercent: d.priceChangePercent || '0.00',
                highPrice: d.highPrice || '0.00',
                lowPrice: d.lowPrice || '0.00',
                volume: d.volume || '0.00',
                quoteVolume: d.quoteVolume || '0.00',
              });
            }
          }
        } catch (e) {
          // ignore
        }
      };

      this.ws.onerror = () => { };

      this.ws.onclose = () => {
        if (!this.isDestroyed) {
          setTimeout(() => this.connect(), 3000);
        }
      };
    } catch (e) {
      if (!this.isDestroyed) {
        setTimeout(() => this.connect(), 3000);
      }
    }
  }

  public updateSymbols(newSymbols: string[]) {
    this.symbols = newSymbols;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.symbols.forEach((symbol, index) => {
        setTimeout(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN && !this.isDestroyed) {
            this.ws.send(JSON.stringify({
              type: 'subscribe',
              channel: 'ticker',
              symbol,
              params: { type: 'ticker' },
            }));
          }
        }, index * 100);
      });
    }
  }

  public destroy() {
    this.isDestroyed = true;
    if (this.ws) {
      try {
        this.ws.close();
      } catch (e) { }
      this.ws = null;
    }
  }
}

