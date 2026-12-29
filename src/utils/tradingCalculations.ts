import { BrokerType, Trade, LotSizes, PositionCalculation } from '../types/trading';
import { deltaExchange } from '../lib/deltaExchange';

export const LOT_SIZES: LotSizes = {
  BTC: 0.001,
  ETH: 0.01,
  SOL: 1,
  XAUTUSD: 0.001,
  XAUT: 0.001,
  SILVER: 0.1,
  // Backward compatibility & aliases
  XAUUSD: 0.001,
  GOLD: 0.001,
  'BTC/USDT': 0.001,
  'ETH/USDT': 0.01,
  'SOL/USDT': 1,
  'XAUT/USDT': 0.001,
  'XAUT/USD': 0.001,
  'XAU/USD': 0.001,
  'GOLD/USDT': 0.001,
  'SILVER/USDT': 0.1,
};

export type FundingPipsAssetClass = 'forex' | 'metals' | 'indices' | 'energies' | 'crypto';

const cleanSymbol = (symbol?: string | null) =>
  String(symbol || '').toUpperCase().trim().replace(/[\/\-_]/g, '');

const FX_CURRENCIES = new Set(['EUR', 'GBP', 'USD', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD', 'SEK', 'NOK', 'SGD', 'MXN', 'ZAR', 'TRY', 'PLN', 'HKD']);

export const getFundingPipsAssetClass = (symbol?: string | null): FundingPipsAssetClass => {
  const s = cleanSymbol(symbol);
  if (!s) return 'forex';
  if (s.startsWith('XAU') || s.startsWith('XAG') || s.includes('GOLD') || s.includes('SILVER')) {
    return 'metals';
  }
  if (['US30', 'NAS100', 'NDX100', 'SPX500', 'US500', 'GER40', 'DAX40', 'UK100', 'JP225', 'FRA40', 'HK50', 'AUS200'].some((k) => s.startsWith(k))) {
    return 'indices';
  }
  if (['USOIL', 'UKOIL', 'WTI', 'BRENT', 'XTI', 'XBR', 'NGAS'].some((k) => s.startsWith(k))) {
    return 'energies';
  }
  if (['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LTC', 'AVAX', 'DOT', 'LINK', 'MATIC', 'ARB', 'OP'].some((k) => s.startsWith(k))) {
    return 'crypto';
  }
  if (s.length === 6 && FX_CURRENCIES.has(s.slice(0, 3)) && FX_CURRENCIES.has(s.slice(3, 6))) {
    return 'forex';
  }
  return 'forex';
};

export const isUsdBasePair = (symbol?: string | null): boolean => {
  const s = cleanSymbol(symbol);
  return s.length === 6 && s.startsWith('USD') && FX_CURRENCIES.has(s.slice(3, 6));
};

/** Official FundingPips 2-Step Pro default leverage by asset class (eval standard vs Swing/Swap-Free add-on) */
export const getFundingPipsDefaultLeverage = (symbol?: string | null, swapFree = false): number => {
  const cls = getFundingPipsAssetClass(symbol);
  if (cls === 'forex') return swapFree ? 30 : 100;
  if (cls === 'metals') return swapFree ? 10 : 30;
  if (cls === 'indices') return swapFree ? 5 : 20;
  if (cls === 'energies') return swapFree ? 5 : 10;
  return 2; // Crypto: 1:2 eval (1:1 on funded Master account)
};

export const getFundingPipsUnitLabel = (symbol?: string | null): string => {
  const cls = getFundingPipsAssetClass(symbol);
  if (cls === 'metals') {
    const s = cleanSymbol(symbol);
    return s.startsWith('XAG') || s.includes('SILVER') ? 'oz (5,000/lot)' : 'oz (100/lot)';
  }
  if (cls === 'indices') return 'contracts (1/lot)';
  if (cls === 'energies') return 'barrels (1,000/lot)';
  if (cls === 'crypto') return 'coins (1/lot)';
  return 'units (100,000/lot)';
};

export const getFundingPipsFeeDescription = (symbol?: string | null, swapFree = false): string => {
  const cls = getFundingPipsAssetClass(symbol);
  if (cls === 'forex' || cls === 'metals') {
    return swapFree ? '$10/lot RT (Swap-Free/Swing)' : '$5/lot RT ($2.50/side)';
  }
  if (cls === 'crypto') return '0.04% notional value';
  return '$0 commission';
};

export const FUNDING_PIPS_5K_2STEP_PRO = {
  name: 'FundingPips 5K · 2-Step Pro',
  accountSize: 5000,
  dailyLossPct: 3,
  dailyLossUsd: 150,
  maxLossPct: 6,
  maxLossUsd: 300,
  phaseTargetPct: 6,
  phaseTargetUsd: 300,
  drawdownType: 'Static',
};

/**
 * Retrieves the exact lot size / contract multiplier (1 lot = X qty).
 * - Delta Exchange: preserves original live Delta contract specs & LOT_SIZES map.
 * - MT5 (FundingPips 2-Step Pro): FX 100,000 | Gold 100 oz | Silver 5,000 oz | Indices 1 | Energies 1,000 | Crypto 1.
 */
export const getLotSize = (symbol: string, broker: BrokerType = 'delta'): number => {
  if (!symbol) return 1;
  const upper = symbol.toUpperCase().trim();
  const clean = cleanSymbol(upper);

  if (broker === 'mt5') {
    const cls = getFundingPipsAssetClass(upper);
    if (cls === 'metals') {
      return clean.startsWith('XAG') || clean.includes('SILVER') ? 5000 : 100;
    }
    if (cls === 'indices') return 1;
    if (cls === 'energies') return 1000;
    if (cls === 'crypto') return 1;
    return 100000; // Standard MT5 Forex lot
  }

  // Delta Exchange (exact original logic)
  const deltaContractVal = deltaExchange.getContractValue(upper);
  if (deltaContractVal !== undefined && deltaContractVal > 0) {
    return deltaContractVal;
  }

  if (LOT_SIZES[upper] !== undefined) {
    return LOT_SIZES[upper];
  }

  if (LOT_SIZES[clean] !== undefined) {
    return LOT_SIZES[clean];
  }

  if (upper.startsWith('XAUT') || upper.startsWith('XAU') || upper.startsWith('GOLD')) {
    return 0.001;
  }
  if (upper.startsWith('BTC')) {
    return 0.001;
  }
  if (upper.startsWith('ETH')) {
    return 0.01;
  }
  if (upper.startsWith('SILVER') || upper.startsWith('XAG')) {
    return 0.1;
  }
  if (upper.startsWith('SOL') || upper.startsWith('XRP')) {
    return 1;
  }

  return 1;
};

export const TOTAL_FEE_RATE = 0.001; // 0.1%
export const GST_RATE = 0.18; // 18%
export const USD_TO_INR_RATE = 85.7;

export const toSnakeCase = (obj: any) => {
  const newObj: any = {};
  for (const key in obj) {
    if (obj[key] === undefined) continue;
    const snakeKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    newObj[snakeKey] = obj[key];
  }
  return newObj;
};

export const toCamelCase = (obj: any) => {
  const newObj: any = {};
  for (const key in obj) {
    const camelKey = key.replace(/_([a-z])/g, (g) => g[1].toUpperCase());
    newObj[camelKey] = obj[key];
  }
  return newObj;
};

export const calculateQuantity = (lots: number, symbol: string, broker: BrokerType = 'delta'): number => {
  const lotSize = getLotSize(symbol, broker);
  return lots * lotSize;
};

export const calculateCapitalUsed = (
  quantity: number,
  entryPrice: number,
  leverage: number,
  symbol?: string,
  broker: BrokerType = 'delta'
): number => {
  return calculateMargin(quantity, entryPrice, leverage, symbol, broker);
};

export const calculateMargin = (
  quantity: number,
  entryPrice: number,
  leverage: number,
  symbol?: string,
  broker: BrokerType = 'delta'
): number => {
  if (leverage === 0) return 0;
  // For MT5 USD-base pairs (USDJPY, USDCAD, USDCHF), 1 lot notional is already $100,000 USD.
  if (broker === 'mt5' && symbol && isUsdBasePair(symbol)) {
    return quantity / leverage;
  }
  return (quantity * entryPrice) / leverage;
};

export const calculateFees = (
  quantity: number,
  entryPrice: number
): number => {
  const notionalValue = quantity * entryPrice;
  const baseFee = notionalValue * TOTAL_FEE_RATE;
  const gstOnFee = baseFee * GST_RATE;
  return baseFee + gstOnFee;
};

/**
 * Broker-aware fee calculation.
 * - delta: 0.1% + 18% GST = 0.118% of notional (or custom fee override).
 * - mt5 (FundingPips 2-Step Pro): FX/Metals $5/lot RT ($10/lot Swap-Free/Swing), Indices/Energies $0, Crypto 0.04% notional.
 */
export const calculateBrokerFees = (
  lots: number,
  quantity: number,
  entryPrice: number,
  symbol: string,
  broker: BrokerType = 'delta',
  options?: { swapFree?: boolean }
): number => {
  if (broker === 'mt5') {
    const cls = getFundingPipsAssetClass(symbol);
    if (cls === 'forex' || cls === 'metals') {
      const ratePerLot = options?.swapFree ? 10 : 5;
      return Math.max(0, lots) * ratePerLot;
    }
    if (cls === 'crypto') {
      return Math.max(0, quantity * entryPrice) * 0.0004;
    }
    return 0; // Indices & Energies
  }
  return calculateFees(quantity, entryPrice);
};

/**
 * True realized net P&L AFTER fees, safe against both legacy trades (where netPnl === grossPnl)
 * and properly saved trades (where netPnl === grossPnl - fees) with zero double-deduction.
 */
export const getTradeNetPnL = (trade: Partial<Trade>): number => {
  const fees = Number(trade.fees) || 0;
  if (typeof trade.grossPnl === 'number' && Number.isFinite(trade.grossPnl)) {
    return trade.grossPnl - fees;
  }
  return (Number(trade.netPnl) || 0) - fees;
};

export const calculatePnL = (
  trade: Partial<Trade>,
  exitPrice?: number
): { grossPnl: number; netPnl: number; roi: number } => {
  const currentExitPrice = exitPrice ?? trade.exitPrice ?? trade.entryPrice ?? 0;
  if (!trade.quantity || !trade.entryPrice || !trade.margin || trade.margin === 0) {
    return { grossPnl: 0, netPnl: 0, roi: 0 };
  }

  let grossPnl: number;
  if (trade.side === 'long') {
    grossPnl = (currentExitPrice - trade.entryPrice) * trade.quantity;
  } else {
    grossPnl = (trade.entryPrice - currentExitPrice) * trade.quantity;
  }

  // Convert quote-currency PnL to USD for MT5 USD-base pairs (e.g. USDJPY, USDCAD, USDCHF)
  if (trade.broker === 'mt5' && trade.symbol && isUsdBasePair(trade.symbol) && currentExitPrice > 0) {
    grossPnl = grossPnl / currentExitPrice;
  }

  const fees = Number(trade.fees) || 0;
  const netPnl = grossPnl - fees;
  const roi = (netPnl / trade.margin) * 100;

  return { grossPnl, netPnl, roi };
};

export const calculateRiskRewardRatio = (trade: Partial<Trade>): number => {
  const finalPrice = trade.exitPrice || trade.target;

  if (!trade.entryPrice || !trade.stopLoss || !finalPrice || trade.entryPrice === trade.stopLoss) {
    return 0;
  }

  let potentialProfit, potentialLoss;

  if (trade.side === 'long') {
    potentialProfit = finalPrice - trade.entryPrice;
    potentialLoss = trade.entryPrice - trade.stopLoss;
  } else {
    potentialProfit = trade.entryPrice - finalPrice;
    potentialLoss = trade.stopLoss - trade.entryPrice;
  }

  if (potentialLoss <= 0) {
    return 0;
  }

  return potentialProfit / potentialLoss;
};

export const calculateLiquidationPrice = (
  entryPrice: number,
  leverage: number,
  side: 'long' | 'short'
): number => {
  const marginRatio = 1 / leverage;
  const maintenanceMargin = 0.005;

  if (side === 'long') {
    return entryPrice * (1 - marginRatio + maintenanceMargin);
  } else {
    return entryPrice * (1 + marginRatio - maintenanceMargin);
  }
};

export const calculatePositionSize = (
  capitalRisk: number,
  riskPercentage: number,
  entryPrice: number,
  stopLoss: number,
  symbol: string,
  broker: BrokerType = 'delta'
): { lots: number; quantity: number; riskAmount: number } => {
  const riskAmount = (capitalRisk * riskPercentage) / 100;
  const priceRisk = Math.abs(entryPrice - stopLoss);
  const lotSize = getLotSize(symbol, broker);

  if (priceRisk === 0) {
    return { lots: 0, quantity: 0, riskAmount };
  }

  // For MT5 USD-base pairs (USDJPY, USDCAD, USDCHF), 1 unit price risk in USD is priceRisk / stopLoss
  const usdRiskPerUnit = broker === 'mt5' && isUsdBasePair(symbol) && stopLoss > 0
    ? priceRisk / stopLoss
    : priceRisk;

  const quantity = usdRiskPerUnit > 0 ? riskAmount / usdRiskPerUnit : 0;
  const lots = lotSize > 0 ? quantity / lotSize : 0;

  return { lots, quantity, riskAmount };
};

export const validateTradeInputs = (trade: Partial<Trade>): string[] => {
  const errors: string[] = [];

  if (!trade.symbol) errors.push('Symbol is required');
  if (!trade.entryPrice || trade.entryPrice <= 0) errors.push('Entry price must be greater than 0');
  if (!trade.lots || trade.lots <= 0) errors.push('Lots must be greater than 0');
  if (!trade.leverage || trade.leverage < 1 || trade.leverage > 200) {
    errors.push('Leverage must be between 1 and 200');
  }

  return errors;
};

export const formatCurrency = (amount: number, decimals: number = 2): string => {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safeAmount);
};

export const formatInr = (amount: number): string => {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safeAmount);
};

export const formatPercentage = (value: number, decimals: number = 2): string => {
  const safeValue = Number.isFinite(value) ? value : 0;
  return `${safeValue.toFixed(decimals)}%`;
};

export const formatNumber = (value: number, decimals: number = 4): string => {
  const safeValue = Number.isFinite(value) ? value : 0;
  return safeValue.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};
