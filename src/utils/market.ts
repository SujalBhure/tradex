import type { BrokerId, MarketType } from '../types/trading';
export type { MarketType };

export const CRYPTO_SYMBOLS = ['BTC', 'ETH', 'SOL', 'XAUTUSD', 'SILVER'] as const;

export const MARKET_LABELS: Record<MarketType, string> = {
  crypto: 'Crypto',
  forex: 'Forex',
  metals: 'Metals',
  stocks: 'Indian Stocks',
  fno: 'F&O',
  commodities: 'Commodities',
  currency: 'Currency',
  indices: 'Indices',
};

export const MARKET_SYMBOLS: Record<MarketType, readonly string[]> = {
  crypto: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'BTC', 'ETH', 'SOL', 'XAUTUSD', 'SILVER'],
  forex: ['EURUSD', 'GBPUSD', 'USDJPY', 'GBPJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURJPY'],
  metals: ['XAUUSD', 'XAGUSD', 'XAUTUSD', 'GOLD', 'SILVER'],
  stocks: ['RELIANCE', 'HDFCBANK', 'ICICIBANK', 'INFY', 'TCS', 'SBIN', 'TATASTEEL', 'ITC', 'LT', 'BHARTIARTL'],
  fno: ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTYNXT50', 'SENSEX'],
  commodities: ['GOLDM', 'GOLD', 'SILVERM', 'SILVER', 'CRUDEOIL', 'NATURALGAS', 'COPPER'],
  currency: ['USDINR', 'EURINR', 'GBPINR', 'JPYINR'],
  indices: ['NAS100', 'US30', 'SPX500', 'GER40', 'NIFTY50', 'BANKNIFTY'],
};

export const BROKER_LABELS: Record<BrokerId, string> = {
  manual: 'Manual Entry',
  mt5: 'MetaTrader 5 (MT5)',
  delta_india: 'Delta Exchange India',
  zerodha: 'Zerodha (Kite)',
  dhan: 'Dhan',
  upstox: 'Upstox',
  fyers: 'Fyers',
  angel_one: 'Angel One',
  groww: 'Groww',
  binance: 'Binance',
  bybit: 'Bybit',
  coindcx: 'CoinDCX',
  coinswitch: 'CoinSwitch PRO',
  bitunix: 'Bitunix',
  oanda: 'OANDA',
  other: 'Other Broker',
};

export const INDIAN_BROKERS: BrokerId[] = ['zerodha', 'dhan', 'upstox', 'fyers', 'angel_one', 'groww'];
export const CRYPTO_EXCHANGES: BrokerId[] = ['delta_india', 'binance', 'bybit', 'coindcx', 'coinswitch', 'bitunix'];
export const FOREX_BROKERS: BrokerId[] = ['mt5', 'oanda', 'other'];

export const getSymbolsForMarket = (market?: MarketType): string[] => {
  if (!market) return [...CRYPTO_SYMBOLS];
  return [...(MARKET_SYMBOLS[market] || CRYPTO_SYMBOLS)];
};

export const detectMarketFromSymbol = (symbol: string): MarketType => {
  const s = (symbol || '').toUpperCase().replace(/[\/\-\s_]/g, '');
  if (/^(XAU|XAG|GOLD|SILVER)(?!T)/.test(s)) return 'metals';
  if (/^(EUR|GBP|USD|JPY|AUD|NZD|CAD|CHF){2}$/.test(s)) {
    return s.endsWith('INR') ? 'currency' : 'forex';
  }
  if (/^(NIFTY|BANKNIFTY|FINNIFTY|MIDCPNIFTY|NIFTYNXT50|SENSEX)/.test(s)) return 'fno';
  if (/^(NAS100|US30|SPX500|GER40|UK100|NDX|DJI|US500)/.test(s)) return 'indices';
  if (/^(CRUDEOIL|NATURALGAS|COPPER|ZINC|GOLDM|SILVERM|NG)/.test(s)) return 'commodities';
  if (/(USDT|USDC|BUSD|PERP)$/.test(s) || /^(BTC|ETH|SOL|BNB|XRP|DOGE|ADA|AVAX|LINK|XAUT)/.test(s)) {
    return 'crypto';
  }
  return 'stocks';
};

export const isSymbolInMarket = (_symbol: string, _market?: MarketType): boolean => true;

export const getDefaultCurrencyForMarket = (market?: MarketType): 'USD' | 'INR' => {
  if (market === 'stocks' || market === 'fno' || market === 'commodities' || market === 'currency') {
    return 'INR';
  }
  return 'USD';
};

export const isUsdMarket = (market?: MarketType): boolean => getDefaultCurrencyForMarket(market) === 'USD';
