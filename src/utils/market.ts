import { BrokerType } from '../types/trading';

export type MarketType = 'crypto';

export const CRYPTO_SYMBOLS = ['BTC', 'ETH', 'SOL', 'XAUTUSD', 'SILVER'] as const;

export const MT5_SYMBOLS = [
  'XAUUSD',
  'XAGUSD',
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'GBPJPY',
  'EURJPY',
  'AUDUSD',
  'USDCAD',
  'USDCHF',
  'NZDUSD',
  'NAS100',
  'US30',
  'SPX500',
  'GER40',
  'USOIL',
  'BTCUSD',
  'ETHUSD',
  'SOLUSD',
] as const;

export const getSymbolsForMarket = (_market?: MarketType): string[] => [...CRYPTO_SYMBOLS];

export const getSymbolsForBroker = (broker: BrokerType = 'delta'): string[] =>
  broker === 'mt5' ? [...MT5_SYMBOLS] : [...CRYPTO_SYMBOLS];

export const isSymbolInMarket = (_symbol: string, _market?: MarketType): boolean => true;
