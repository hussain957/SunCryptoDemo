import axios from 'axios';
import { AppState, AppStateStatus } from 'react-native';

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
  openInterest?: string;
}

export interface FundingData {
  symbol: string;
  markPrice: string;
  indexPrice: string;
  fundingRate: string;
  nextFundingTime: number;
  openInterest?: string;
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
  pricePrecision?: string | number;
  quantityPrecision?: string | number;
}

// In-memory cache for dynamic precision per contract
export const CONTRACT_PRECISION_MAP: Record<string, { pricePrecision: number; quantityPrecision: number }> = {
  BTCINR: { pricePrecision: 2, quantityPrecision: 3 },
  BTCUSDT: { pricePrecision: 1, quantityPrecision: 3 },
  ETHINR: { pricePrecision: 2, quantityPrecision: 3 },
  ETHUSDT: { pricePrecision: 2, quantityPrecision: 3 },
  SOLINR: { pricePrecision: 2, quantityPrecision: 2 },
  SOLUSDT: { pricePrecision: 2, quantityPrecision: 2 },
  DOGEINR: { pricePrecision: 5, quantityPrecision: 0 },
  DOGEUSDT: { pricePrecision: 5, quantityPrecision: 0 },
};

export function updateContractPrecisions(contracts: ContractInfo[]) {
  if (!Array.isArray(contracts)) return;
  contracts.forEach((c) => {
    if (c.name) {
      CONTRACT_PRECISION_MAP[c.name.toUpperCase()] = {
        pricePrecision: c.pricePrecision !== undefined && c.pricePrecision !== null
          ? parseInt(String(c.pricePrecision), 10)
          : (CONTRACT_PRECISION_MAP[c.name.toUpperCase()]?.pricePrecision ?? 2),
        quantityPrecision: c.quantityPrecision !== undefined && c.quantityPrecision !== null
          ? parseInt(String(c.quantityPrecision), 10)
          : (CONTRACT_PRECISION_MAP[c.name.toUpperCase()]?.quantityPrecision ?? 3),
      };
    }
  });
}

// Get currency symbol ('₹' for INR symbols, '$' for USDT/USD)
export function getCurrencySign(symbol?: string): string {
  if (!symbol) return '$';
  return symbol.toUpperCase().endsWith('INR') ? '₹' : '$';
}

// Format prices with exact pricePrecision (default 2 decimals) and proper commas
export function formatSymbolPrice(val: number | string, symbol?: string): string {
  if (val === undefined || val === null || val === '') return '--';
  const str = String(val).trim();
  const num = parseFloat(str);
  if (isNaN(num)) return str;

  const symKey = symbol ? symbol.toUpperCase() : '';
  const isINR = symKey.endsWith('INR');

  // Precision from contract specs, fallback to 2 (or higher if coin price < 1 so it doesn't show 0.00)
  let precision = CONTRACT_PRECISION_MAP[symKey]?.pricePrecision;
  if (precision === undefined) {
    if (num < 0.001) precision = 6;
    else if (num < 0.1) precision = 4;
    else if (num < 1) precision = 3;
    else precision = 2;
  }
  const fixedStr = num.toFixed(precision);

  const parts = fixedStr.split('.');
  const intPart = parts[0];
  const decPart = parts[1];

  const isNegative = intPart.startsWith('-');
  const cleanInt = isNegative ? intPart.slice(1) : intPart;

  let formattedInt = cleanInt;
  if (isINR) {
    // Indian Lakh/Crore system: e.g. 79,78,709
    const lastThree = cleanInt.slice(-3);
    const rest = cleanInt.slice(0, -3);
    formattedInt = rest
      ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree
      : lastThree;
  } else {
    // Western system: e.g. 83,372
    formattedInt = cleanInt.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  if (isNegative) formattedInt = '-' + formattedInt;

  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
}

// Format quantity with exact quantityPrecision (default 3 decimals) or K/M/B/T if large
export function formatQuantity(val: number | string, symbol?: string): string {
  if (val === undefined || val === null || val === '') return '0';
  const num = typeof val === 'string' ? parseFloat(val) : Number(val);
  if (isNaN(num)) return typeof val === 'string' ? val : '0';

  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';

  if (abs >= 1e12) {
    const v = (abs / 1e12).toFixed(2).replace(/\.?0+$/, '');
    return `${sign}${v}T`;
  }
  if (abs >= 1e9) {
    const v = (abs / 1e9).toFixed(2).replace(/\.?0+$/, '');
    return `${sign}${v}B`;
  }
  if (abs >= 1e6) {
    const v = (abs / 1e6).toFixed(2).replace(/\.?0+$/, '');
    return `${sign}${v}M`;
  }
  if (abs >= 1e3) {
    const v = (abs / 1e3).toFixed(2).replace(/\.?0+$/, '');
    return `${sign}${v}K`;
  }

  // Smaller than 1,000: format with exact contract quantityPrecision (default 3)
  const symKey = symbol ? symbol.toUpperCase() : '';
  const precision = CONTRACT_PRECISION_MAP[symKey]?.quantityPrecision ?? 3;
  return `${sign}${abs.toFixed(precision)}`;
}

// 1. Available symbols
export async function fetchAvailableSymbols(): Promise<string[]> {
  try {
    // Primary: fetch available symbols from /api/ticker
    const res = await apiClient.get('/api/ticker');
    // console.log('res------', res);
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
export async function fetchContracts(market?: string, sort?: string): Promise<ContractInfo[]> {
  try {
    const params = new URLSearchParams();
    if (market) params.append('market', market);
    if (sort) {
      // Map 'topgainers' / 'topgainer', 'toplosers' / 'toploser', 'volume'
      const sortParam =
        sort === 'topgainer' ? 'topgainers' :
          sort === 'toploser' ? 'toplosers' :
            sort;
      params.append('sort', sortParam);
    }
    const qs = params.toString();
    const url = qs ? `/v1/exchange/contracts?${qs}` : '/v1/exchange/contracts';
    const res = await apiClient.get(url);
    const json = res.data;

    // Only log topgainers, toplosers, and volume data
    if (sort === 'topgainers' || sort === 'topgainer' || sort === 'toplosers' || sort === 'toploser' || sort === 'volume') {
      console.log(`=== [CONTRACTS DATA: ${sort.toUpperCase()}] ===`, {
        url,
        count: json?.contracts?.length || 0,
        contracts: json?.contracts,
      });
    }

    if (json && Array.isArray(json.contracts)) {
      updateContractPrecisions(json.contracts);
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
    console.log(`[ORDERBOOK API raw symbol=${symbol}]:`, json);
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
        s: formatQuantity(b.s, symbol),
        d: Math.min(Math.round((b.qty / maxQty) * 100), 100),
        total: b.total,
      }));

      const asks: OrderBookLevel[] = parsedAsks.map((a: any) => ({
        p: formatSymbolPrice(a.p, symbol),
        s: formatQuantity(a.s, symbol),
        d: Math.min(Math.round((a.qty / maxQty) * 100), 100),
        total: a.total,
      }));

      console.log(`[ORDERBOOK API parsed symbol=${symbol} bids=${bids.length} asks=${asks.length}]:`, { topBid: bids[0], topAsk: asks[0] });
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
    const snap = json?.snapshot || json;
    console.log(`[FUNDING API raw symbol=${symbol}]:`, json);
    if (snap) {
      const oi = snap.openInterest != null ? String(snap.openInterest) : undefined;
      console.log(`[FUNDING API openInterest symbol=${symbol}]:`, oi);
      return {
        symbol: json?.symbol || symbol,
        markPrice: snap.markPrice || '0',
        indexPrice: snap.indexPrice || '0',
        fundingRate: snap.fundingRate || '0.0001',
        nextFundingTime: snap.nextFundingTime || Date.now() + 8 * 3600 * 1000,
        openInterest: oi,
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
    console.log('[TRADES API RESPONSE raw]:', json);
    if (json && Array.isArray(json.trades)) {
      const parsed = json.trades.map((t: any) => {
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
      console.log('[TRADES API Parsed trades count]:', parsed.length, parsed);
      return parsed;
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
      console.log('retryJson', retryJson);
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

// 10. REST Open Interest (OI) from own SunCrypto API
export async function fetchOpenInterest(symbol = 'BTCUSDT'): Promise<{ openInterest: string; notionalValue?: string } | null> {
  try {
    const res = await apiClient.get(`/api/ticker/${symbol}?type=ticker`);
    const d = (res.data && res.data.data && res.data.data.data) || (res.data && res.data.data) || res.data;
    if (d && (d.openInterest || d.oi)) {
      return {
        openInterest: String(d.openInterest || d.oi),
      };
    }
  } catch (err) {
    // Not provided by server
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
  private onTradesUpdate?: (trades: TradeItem[]) => void;
  private onKlineUpdate?: (kline: KlineItem) => void;
  private klineInterval: string;
  private isDestroyed = false;
  private reconnectTimer: any = null;
  private pingTimer: any = null;
  private appStateSubscription: any = null;
  private retryDelay = 2000;

  constructor(
    symbol = 'BTCUSDT',
    callbacks?: {
      onOrderBook?: (bids: OrderBookLevel[], asks: OrderBookLevel[]) => void;
      onTicker?: (ticker: TickerData) => void;
      onFunding?: (funding: FundingData) => void;
      onTrade?: (trade: TradeItem) => void;
      onTrades?: (trades: TradeItem[]) => void;
      onKline?: (kline: KlineItem) => void;
      klineInterval?: string;
    }
  ) {
    this.symbol = symbol;
    this.onOrderBookUpdate = callbacks?.onOrderBook;
    this.onTickerUpdate = callbacks?.onTicker;
    this.onFundingUpdate = callbacks?.onFunding;
    this.onTradeUpdate = callbacks?.onTrade;
    this.onTradesUpdate = callbacks?.onTrades;
    this.onKlineUpdate = callbacks?.onKline;
    this.klineInterval = callbacks?.klineInterval || '1h';

    // Auto-reconnect when user brings app back from background / unlocks screen
    this.appStateSubscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active' && !this.isDestroyed) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
          this.reconnect();
        }
      }
    });

    this.connect();
  }

  private connect() {
    if (this.isDestroyed) return;
    this.clearTimers();

    try {
      this.ws = new WebSocket(WS_BASE_URL);

      this.ws.onopen = () => {
        if (this.isDestroyed) {
          this.ws?.close();
          return;
        }
        this.retryDelay = 2000; // Reset retry backoff on successful connect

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

        // Keep-alive heartbeat ping every 25 seconds
        this.startHeartbeat();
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
        this.stopHeartbeat();
        if (!this.isDestroyed) {
          this.scheduleReconnect();
        }
      };
    } catch (e) {
      if (!this.isDestroyed) {
        this.scheduleReconnect();
      }
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN && !this.isDestroyed) {
        try {
          if (typeof (this.ws as any).ping === 'function') {
            (this.ws as any).ping();
          }
        } catch (e) { }
      }
    }, 25000);
  }

  private stopHeartbeat() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private clearTimers() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopHeartbeat();
  }

  private scheduleReconnect() {
    this.clearTimers();
    if (this.isDestroyed) return;
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, this.retryDelay);
    this.retryDelay = Math.min(this.retryDelay * 1.5, 10000);
  }

  public reconnect() {
    if (this.isDestroyed) return;
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch (e) { }
      this.ws = null;
    }
    this.connect();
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
      console.log(`[ORDERBOOK WS raw type=${msg.type}]:`, data);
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
          s: formatQuantity(b.s, this.symbol),
          d: Math.min(Math.round((b.qty / maxQty) * 100), 100),
          total: b.total,
        }));

        const asks: OrderBookLevel[] = parsedAsks.map((a: any) => ({
          p: formatSymbolPrice(a.p, this.symbol),
          s: formatQuantity(a.s, this.symbol),
          d: Math.min(Math.round((a.qty / maxQty) * 100), 100),
          total: a.total,
        }));

        console.log(`[ORDERBOOK WS parsed bids=${bids.length} asks=${asks.length}]:`, { topBid: bids[0], topAsk: asks[0] });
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
          openInterest: d.openInterest || d.oi || undefined,
        });
      }
    }

    // Funding snapshot or update
    if (msg.type === 'fundingSnapshot' || msg.type === 'fundingUpdate') {
      const f = (msg.data && msg.data.snapshot) || msg.data;
      console.log(`[FUNDING WS raw type=${msg.type}]:`, msg.data);
      if (f && f.markPrice) {
        const oi = f.openInterest != null ? String(f.openInterest) : undefined;
        console.log(`[FUNDING WS openInterest type=${msg.type}]:`, oi);
        this.onFundingUpdate?.({
          symbol: f.symbol || this.symbol,
          markPrice: f.markPrice,
          indexPrice: f.indexPrice,
          fundingRate: f.fundingRate,
          nextFundingTime: f.nextFundingTime,
          openInterest: oi,
        });
      }
    }

    // Trade snapshot or update
    if ((msg.type === 'tradeUpdate' || msg.type === 'tradeSnapshot') && msg.data) {
      console.log(`[TRADES WS MESSAGE raw type=${msg.type}]:`, msg.data);
      const tradeList = Array.isArray(msg.data.trades) ? msg.data.trades : Array.isArray(msg.data) ? msg.data : [msg.data];
      const parsedTrades: TradeItem[] = [];
      tradeList.forEach((t: any) => {
        if (!t.price) return;
        const d = new Date(t.tradeTime || t.time || Date.now());
        const time = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`;
        const item: TradeItem = {
          id: t.aggTradeId || t.tradeId || `${Date.now()}-${Math.random()}`,
          price: formatSymbolPrice(t.price, this.symbol),
          size: formatQuantity(t.quantity || t.qty || '0'),
          time,
          isBuy: !t.isBuyerMaker,
        };
        parsedTrades.push(item);
        console.log('[TRADES WS Single Trade item]:', item);
        this.onTradeUpdate?.(item);
      });
      if (parsedTrades.length > 0 && this.onTradesUpdate) {
        console.log('[TRADES WS Batch Trades count]:', parsedTrades.length, parsedTrades);
        this.onTradesUpdate(parsedTrades);
      }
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
    this.clearTimers();
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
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
  private reconnectTimer: any = null;
  private pingTimer: any = null;
  private appStateSubscription: any = null;
  private retryDelay = 2000;

  constructor(symbols: string[], onTickerUpdate: (ticker: TickerData) => void) {
    this.symbols = symbols;
    this.onTickerUpdate = onTickerUpdate;

    // Auto-reconnect when user brings app back from background / unlocks screen
    this.appStateSubscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active' && !this.isDestroyed) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
          this.reconnect();
        }
      }
    });

    this.connect();
  }

  private connect() {
    if (this.isDestroyed || this.symbols.length === 0) return;
    this.clearTimers();

    try {
      this.ws = new WebSocket(WS_BASE_URL);

      this.ws.onopen = () => {
        if (this.isDestroyed) {
          this.ws?.close();
          return;
        }
        this.retryDelay = 2000; // Reset retry backoff on successful connect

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
          }, index * 60);
        });

        // Heartbeat keep-alive every 25 seconds
        this.startHeartbeat();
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
        this.stopHeartbeat();
        if (!this.isDestroyed) {
          this.scheduleReconnect();
        }
      };
    } catch (e) {
      if (!this.isDestroyed) {
        this.scheduleReconnect();
      }
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN && !this.isDestroyed) {
        try {
          if (typeof (this.ws as any).ping === 'function') {
            (this.ws as any).ping();
          }
        } catch (e) { }
      }
    }, 25000);
  }

  private stopHeartbeat() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private clearTimers() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopHeartbeat();
  }

  private scheduleReconnect() {
    this.clearTimers();
    if (this.isDestroyed) return;
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, this.retryDelay);
    this.retryDelay = Math.min(this.retryDelay * 1.5, 10000);
  }

  public reconnect() {
    if (this.isDestroyed) return;
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch (e) { }
      this.ws = null;
    }
    this.connect();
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
        }, index * 60);
      });
    }
  }

  public destroy() {
    this.isDestroyed = true;
    this.clearTimers();
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch (e) { }
      this.ws = null;
    }
  }
}

