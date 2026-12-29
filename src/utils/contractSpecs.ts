import type { BrokerId, MarketType } from '../types/trading';

/**
 * Unified contract sizes across Crypto, MT5 Forex/Metals/Indices, and NSE/MCX.
 * Note: Delta Exchange India crypto perps have smaller lot multipliers than standard MT5 FX/metals.
 */
export const FOREX_CONTRACT_SPECS: Record<string, { contractSize: number; pipSize: number; quoteCurrency: string; label: string }> = {
  XAUUSD: { contractSize: 100, pipSize: 0.1, quoteCurrency: 'USD', label: 'Gold (XAU/USD)' },
  XAGUSD: { contractSize: 5000, pipSize: 0.01, quoteCurrency: 'USD', label: 'Silver (XAG/USD)' },
  EURUSD: { contractSize: 100000, pipSize: 0.0001, quoteCurrency: 'USD', label: 'EUR/USD' },
  GBPUSD: { contractSize: 100000, pipSize: 0.0001, quoteCurrency: 'USD', label: 'GBP/USD' },
  AUDUSD: { contractSize: 100000, pipSize: 0.0001, quoteCurrency: 'USD', label: 'AUD/USD' },
  NZDUSD: { contractSize: 100000, pipSize: 0.0001, quoteCurrency: 'USD', label: 'NZD/USD' },
  USDCAD: { contractSize: 100000, pipSize: 0.0001, quoteCurrency: 'CAD', label: 'USD/CAD' },
  USDCHF: { contractSize: 100000, pipSize: 0.0001, quoteCurrency: 'CHF', label: 'USD/CHF' },
  USDJPY: { contractSize: 100000, pipSize: 0.01, quoteCurrency: 'JPY', label: 'USD/JPY' },
  GBPJPY: { contractSize: 100000, pipSize: 0.01, quoteCurrency: 'JPY', label: 'GBP/JPY' },
  EURJPY: { contractSize: 100000, pipSize: 0.01, quoteCurrency: 'JPY', label: 'EUR/JPY' },
  NAS100: { contractSize: 1, pipSize: 1, quoteCurrency: 'USD', label: 'NASDAQ 100' },
  US30: { contractSize: 1, pipSize: 1, quoteCurrency: 'USD', label: 'Dow Jones 30' },
  SPX500: { contractSize: 1, pipSize: 0.1, quoteCurrency: 'USD', label: 'S&P 500' },
  GER40: { contractSize: 1, pipSize: 1, quoteCurrency: 'EUR', label: 'DAX 40' },
};

/**
 * NSE F&O lot sizes (updated for Jan 2026 NSE/FAOP/70616 revisions; users can override manually).
 */
export const NSE_FNO_LOT_SIZES: Record<string, { lotSize: number; label: string }> = {
  NIFTY: { lotSize: 75, label: 'Nifty 50 (NIFTY)' },
  BANKNIFTY: { lotSize: 30, label: 'Bank Nifty (BANKNIFTY)' },
  FINNIFTY: { lotSize: 65, label: 'Fin Nifty (FINNIFTY)' },
  MIDCPNIFTY: { lotSize: 120, label: 'Midcap Select (MIDCPNIFTY)' },
  NIFTYNXT50: { lotSize: 25, label: 'Nifty Next 50 (NIFTYNXT50)' },
  SENSEX: { lotSize: 20, label: 'Sensex (SENSEX)' },
  CUSTOM: { lotSize: 1, label: 'Stock / Custom Lot' },
};

export const CRYPTO_FEE_PROFILES: Record<string, { makerPct: number; takerPct: number; gstPct: number; label: string }> = {
  delta_india: { makerPct: 0.02, takerPct: 0.05, gstPct: 18, label: 'Delta Exchange India' },
  binance: { makerPct: 0.02, takerPct: 0.05, gstPct: 0, label: 'Binance Futures' },
  bybit: { makerPct: 0.02, takerPct: 0.055, gstPct: 0, label: 'Bybit' },
  bitunix: { makerPct: 0.02, takerPct: 0.06, gstPct: 0, label: 'Bitunix' },
  okx: { makerPct: 0.02, takerPct: 0.05, gstPct: 0, label: 'OKX' },
  bitget: { makerPct: 0.02, takerPct: 0.06, gstPct: 0, label: 'Bitget' },
  mexc: { makerPct: 0.0, takerPct: 0.02, gstPct: 0, label: 'MEXC' },
  coindcx: { makerPct: 0.025, takerPct: 0.075, gstPct: 18, label: 'CoinDCX' },
  coinswitch: { makerPct: 0.02, takerPct: 0.06, gstPct: 18, label: 'CoinSwitch PRO' },
  mudrex: { makerPct: 0.02, takerPct: 0.07, gstPct: 18, label: 'Mudrex' },
  zebpay: { makerPct: 0.05, takerPct: 0.1, gstPct: 18, label: 'Zebpay' },
};

export const getContractMultiplier = (symbol: string, market?: MarketType, broker?: BrokerId): number => {
  const clean = (symbol || '').toUpperCase().replace(/[\/\-\s_]/g, '');

  if (broker === 'mt5' || broker === 'oanda' || market === 'forex' || market === 'metals' || market === 'indices') {
    if (FOREX_CONTRACT_SPECS[clean]) return FOREX_CONTRACT_SPECS[clean].contractSize;
    if (clean.startsWith('XAU')) return 100;
    if (clean.startsWith('XAG')) return 5000;
    if (/^[A-Z]{6}$/.test(clean)) return 100000;
  }

  if (market === 'fno') {
    const key = Object.keys(NSE_FNO_LOT_SIZES).find((k) => k !== 'CUSTOM' && clean.startsWith(k));
    if (key) return NSE_FNO_LOT_SIZES[key].lotSize;
  }

  if (market === 'commodities') {
    if (clean.startsWith('GOLDM')) return 10;
    if (clean.startsWith('GOLD')) return 100;
    if (clean.startsWith('SILVERM')) return 5;
    if (clean.startsWith('SILVER')) return 30;
    if (clean.startsWith('CRUDEOIL')) return 100;
    if (clean.startsWith('NATURALGAS')) return 1250;
    if (clean.startsWith('COPPER')) return 2500;
  }

  return 1;
};

export interface BrokerageBreakdown {
  grossPnl: number;
  brokerage: number;
  stt: number;
  exchangeCharges: number;
  sebiCharges: number;
  stampDuty: number;
  gst: number;
  totalCharges: number;
  netPnl: number;
  currency: 'INR' | 'USD';
}

export interface BrokerageInput {
  market: 'equity_intraday' | 'equity_delivery' | 'fno_futures' | 'fno_options' | 'currency' | 'commodity' | 'crypto_futures' | 'forex_spot';
  broker: string;
  side: 'long' | 'short';
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  orderType?: 'maker' | 'taker';
  forexCommissionPerLot?: number;
}

export function calculateBrokerageCharges(input: BrokerageInput): BrokerageBreakdown {
  const { market, broker, side, entryPrice, exitPrice, quantity, orderType = 'taker', forexCommissionPerLot = 7 } = input;
  const qty = Math.max(0, quantity);
  const buyPrice = side === 'long' ? entryPrice : exitPrice;
  const sellPrice = side === 'long' ? exitPrice : entryPrice;
  const buyTurnover = buyPrice * qty;
  const sellTurnover = sellPrice * qty;
  const totalTurnover = buyTurnover + sellTurnover;
  const grossPnl = (sellPrice - buyPrice) * qty;

  if (market === 'crypto_futures') {
    const profile = CRYPTO_FEE_PROFILES[broker] || CRYPTO_FEE_PROFILES.delta_india;
    const rate = (orderType === 'maker' ? profile.makerPct : profile.takerPct) / 100;
    const brokerage = totalTurnover * rate;
    const gst = brokerage * (profile.gstPct / 100);
    const totalCharges = brokerage + gst;
    return {
      grossPnl,
      brokerage,
      stt: 0,
      exchangeCharges: 0,
      sebiCharges: 0,
      stampDuty: 0,
      gst,
      totalCharges,
      netPnl: grossPnl - totalCharges,
      currency: 'USD',
    };
  }

  if (market === 'forex_spot') {
    // Quantity expressed in lots
    const brokerage = qty * forexCommissionPerLot;
    return {
      grossPnl,
      brokerage,
      stt: 0,
      exchangeCharges: 0,
      sebiCharges: 0,
      stampDuty: 0,
      gst: 0,
      totalCharges: brokerage,
      netPnl: grossPnl - brokerage,
      currency: 'USD',
    };
  }

  let brokerage = 0;
  let stt = 0;
  let exchangeCharges = 0;
  let stampDuty = 0;
  const sebiCharges = totalTurnover * 0.000001; // ₹10 per crore

  const flat20 = Math.min(20, buyTurnover * 0.0003) + Math.min(20, sellTurnover * 0.0003);

  switch (market) {
    case 'equity_intraday':
      brokerage = broker === 'groww' || broker === 'dhan' ? Math.min(20, buyTurnover * 0.0005) + Math.min(20, sellTurnover * 0.0005) : flat20;
      stt = sellTurnover * 0.00025;
      exchangeCharges = totalTurnover * 0.0000297;
      stampDuty = buyTurnover * 0.00003;
      break;
    case 'equity_delivery':
      brokerage = broker === 'zerodha' || broker === 'dhan' ? 0 : Math.min(20, buyTurnover * 0.001) + Math.min(20, sellTurnover * 0.001);
      stt = totalTurnover * 0.001;
      exchangeCharges = totalTurnover * 0.0000297;
      stampDuty = buyTurnover * 0.00015;
      break;
    case 'fno_futures':
      brokerage = flat20;
      stt = sellTurnover * 0.0002;
      exchangeCharges = totalTurnover * 0.0000173;
      stampDuty = buyTurnover * 0.00002;
      break;
    case 'fno_options':
      brokerage = 40; // ₹20 buy + ₹20 sell
      stt = sellTurnover * 0.001;
      exchangeCharges = totalTurnover * 0.0003503;
      stampDuty = buyTurnover * 0.00003;
      break;
    case 'currency':
      brokerage = 40;
      stt = 0;
      exchangeCharges = totalTurnover * 0.0000035;
      stampDuty = buyTurnover * 0.000001;
      break;
    case 'commodity':
      brokerage = flat20;
      stt = sellTurnover * 0.0001; // CTT
      exchangeCharges = totalTurnover * 0.000021;
      stampDuty = buyTurnover * 0.00002;
      break;
  }

  const gst = (brokerage + exchangeCharges + sebiCharges) * 0.18;
  const totalCharges = brokerage + stt + exchangeCharges + sebiCharges + stampDuty + gst;

  return {
    grossPnl,
    brokerage,
    stt,
    exchangeCharges,
    sebiCharges,
    stampDuty,
    gst,
    totalCharges,
    netPnl: grossPnl - totalCharges,
    currency: 'INR',
  };
}

export function calculateItmExerciseCharges(params: {
  optionType: 'CE' | 'PE';
  quantity: number;
  strikePrice: number;
  settlementPrice: number;
}) {
  const { optionType, quantity, strikePrice, settlementPrice } = params;
  const intrinsicPerUnit = optionType === 'CE'
    ? Math.max(0, settlementPrice - strikePrice)
    : Math.max(0, strikePrice - settlementPrice);
  const intrinsicValue = intrinsicPerUnit * quantity;
  const settlementTurnover = settlementPrice * quantity;
  const sttExercise = settlementTurnover * 0.00125; // updated ITM exercise rate
  const brokerage = intrinsicValue > 0 ? 20 : 0;
  const sebiFee = settlementTurnover * 0.000001;
  const gst = (brokerage + sebiFee) * 0.18;
  return {
    intrinsicValue,
    sttExercise,
    brokerage,
    sebiFee,
    gst,
    total: sttExercise + brokerage + sebiFee + gst,
  };
}

export function estimateQuickTradeFee(params: {
  market: MarketType;
  broker: BrokerId;
  quantity: number;
  entryPrice: number;
  exitPrice?: number;
  orderType?: 'maker' | 'taker';
  lots?: number;
}): number {
  const { market, broker, quantity, entryPrice, exitPrice, orderType = 'taker', lots = 0 } = params;
  if (quantity <= 0 || entryPrice <= 0) return 0;

  if (market === 'forex' || market === 'metals' || market === 'indices') {
    const lotCount = lots > 0 ? lots : quantity / Math.max(1, getContractMultiplier('', market, broker));
    return Number((lotCount * 7).toFixed(2));
  }

  if (market === 'crypto') {
    const profile = CRYPTO_FEE_PROFILES[broker] || CRYPTO_FEE_PROFILES.delta_india;
    const rate = (orderType === 'maker' ? profile.makerPct : profile.takerPct) / 100;
    const notional = quantity * entryPrice + (exitPrice ? quantity * exitPrice : 0);
    const fee = notional * rate;
    return Number((fee * (1 + profile.gstPct / 100)).toFixed(4));
  }

  if (exitPrice && exitPrice > 0) {
    const bMarket = market === 'fno' ? 'fno_options' : market === 'commodities' ? 'commodity' : market === 'currency' ? 'currency' : 'equity_intraday';
    return Number(calculateBrokerageCharges({ market: bMarket, broker, side: 'long', entryPrice, exitPrice, quantity }).totalCharges.toFixed(2));
  }

  return Number((quantity * entryPrice * 0.0003).toFixed(2));
}
