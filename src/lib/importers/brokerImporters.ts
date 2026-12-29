import * as XLSX from 'xlsx';
import type { BrokerId, MarketType, Trade } from '../../types/trading';
import { BROKER_LABELS, detectMarketFromSymbol, getDefaultCurrencyForMarket } from '../../utils/market';
import { calculateMargin, calculatePnL, calculateRiskRewardRatio, getLotSize } from '../../utils/tradingCalculations';
import { getContractMultiplier } from '../../utils/contractSpecs';
import { parseMT5File } from './mt5Importer';

export interface BrokerImportResult {
  detectedBroker: BrokerId;
  detectedLabel: string;
  trades: Trade[];
  skippedDuplicates: number;
}

const num = (v: unknown): number => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (!v) return 0;
  const cleaned = String(v).replace(/[₹$,\s]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
};

const pick = (row: Record<string, unknown>, aliases: string[]): string => {
  const entries = Object.entries(row);
  for (const a of aliases) {
    const low = a.toLowerCase();
    for (const [k, v] of entries) {
      if (k.toLowerCase().trim() === low && v !== undefined && v !== null && String(v).trim() !== '') {
        return String(v).trim();
      }
    }
  }
  return '';
};

export function detectBrokerFromHeaders(headers: string[], fileName = ''): BrokerId {
  const h = headers.map((s) => s.toLowerCase().trim()).join(' | ');
  const f = fileName.toLowerCase();

  if (f.endsWith('.htm') || f.endsWith('.html') || h.includes('magic') || (h.includes('ticket') && h.includes('swap'))) return 'mt5';
  if (h.includes('trade_id') && h.includes('order_execution_time') && h.includes('tradingsymbol')) return 'zerodha';
  if (h.includes('client_id') && h.includes('custom_symbol') || h.includes('dhan')) return 'dhan';
  if (h.includes('trading symbol') && h.includes('instrument token')) return 'upstox';
  if (h.includes('fy_token') || h.includes('fyers')) return 'fyers';
  if (h.includes('scrip name') || h.includes('angel')) return 'angel_one';
  if (h.includes('execution date and time') || h.includes('groww')) return 'groww';
  if (h.includes('product_symbol') || h.includes('delta') || h.includes('realised p&l')) return 'delta_india';
  if (h.includes('realized profit') && h.includes('position side')) return 'binance';
  if (h.includes('execfee') || h.includes('closedpnl')) return 'bybit';
  if (h.includes('coindcx')) return 'coindcx';
  if (h.includes('coinswitch')) return 'coinswitch';
  if (h.includes('bitunix')) return 'bitunix';
  return 'manual';
}

export async function parseUniversalBrokerFile(
  file: File,
  existingIds: Set<string>,
  overrideBroker?: BrokerId,
  accountId?: string
): Promise<BrokerImportResult> {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  if (ext === 'htm' || ext === 'html') {
    const res = await parseMT5File(file, existingIds, accountId);
    return {
      detectedBroker: 'mt5',
      detectedLabel: BROKER_LABELS.mt5,
      trades: res.trades,
      skippedDuplicates: res.skippedDuplicates,
    };
  }

  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', raw: false });
  const sheet = wb.SheetNames[0];
  if (!sheet) throw new Error('File has no sheets.');
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheet], { defval: '' });
  if (rows.length === 0) throw new Error('No trade rows found.');

  const headers = Object.keys(rows[0] || {});
  const detectedBroker = overrideBroker || detectBrokerFromHeaders(headers, file.name);

  if (detectedBroker === 'mt5') {
    const res = await parseMT5File(file, existingIds, accountId);
    return {
      detectedBroker: 'mt5',
      detectedLabel: BROKER_LABELS.mt5,
      trades: res.trades,
      skippedDuplicates: res.skippedDuplicates,
    };
  }

  const trades = mapRowsToTrades(rows, detectedBroker, existingIds, accountId);
  return {
    detectedBroker,
    detectedLabel: BROKER_LABELS[detectedBroker],
    trades,
    skippedDuplicates: 0,
  };
}

export function parsePastedRows(text: string, broker: BrokerId = 'manual', accountId?: string): Trade[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const wb = XLSX.read(trimmed, { type: 'string' });
  const sheet = wb.SheetNames[0];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheet], { defval: '' });
  return mapRowsToTrades(rows, broker, new Set(), accountId);
}

function mapRowsToTrades(
  rows: Record<string, unknown>[],
  broker: BrokerId,
  existingIds: Set<string>,
  accountId?: string
): Trade[] {
  const out: Trade[] = [];
  const isIndian = ['zerodha', 'dhan', 'upstox', 'fyers', 'angel_one', 'groww'].includes(broker);

  for (const row of rows) {
    const symbol = pick(row, [
      'Symbol', 'tradingsymbol', 'Trading Symbol', 'product_symbol', 'Contract', 'Scrip Name',
      'custom_symbol', 'Asset', 'Instrument', 'Pair', 'Coin', 'Stock name',
    ]).toUpperCase();
    if (!symbol) continue;

    const extId = pick(row, ['trade_id', 'order_id', 'Ticket', 'Trade ID', 'Order ID', 'execId']);
    if (extId && existingIds.has(extId)) continue;

    const sideStr = pick(row, ['Side', 'trade_type', 'Type', 'Direction', 'Transaction Type', 'Action', 'Buy/Sell', 'Position Side']).toLowerCase();
    const side: 'long' | 'short' = /sell|short/.test(sideStr) ? 'short' : 'long';

    const entryPrice = num(pick(row, [
      'Entry Price', 'Entry Price ($)', 'price', 'Avg Price', 'execPrice', 'Open Price',
      'OpenPrice', 'Buy Price', 'Entry', 'avg_price', 'Execution Price',
    ]));
    if (entryPrice <= 0) continue;

    const exitPrice = num(pick(row, ['Exit Price', 'Exit Price ($)', 'Close Price', 'ClosePrice', 'Sell Price', 'Exit']));
    const realised = num(pick(row, ['Realised P&L', 'Realized P&L', 'Realized Profit', 'closedPnl', 'Net P&L', 'Profit', 'PnL']));
    const qtyRaw = num(pick(row, ['Quantity', 'quantity', 'Qty', 'qty', 'execQty', 'filled_qty']));
    const lotsRaw = num(pick(row, ['Lots', 'lots', 'Volume']));

    const market: MarketType = isIndian
      ? (/(CE|PE|FUT|\d{5})/i.test(symbol) ? 'fno' : 'stocks')
      : detectMarketFromSymbol(symbol);

    let quantity = qtyRaw;
    let lots = lotsRaw;
    if (quantity <= 0 && lots > 0) {
      quantity = market === 'crypto' ? lots * getLotSize(symbol) : lots * getContractMultiplier(symbol, market, broker);
    } else if (quantity > 0 && lots <= 0) {
      const m = market === 'crypto' ? getLotSize(symbol) : getContractMultiplier(symbol, market, broker);
      lots = m > 0 ? quantity / m : quantity;
    } else if (quantity <= 0 && lots <= 0) {
      quantity = 1;
      lots = 1;
    }

    const leverage = Math.max(1, num(pick(row, ['Leverage', 'leverage'])) || (market === 'crypto' ? 25 : isIndian ? 5 : 100));
    const marginRaw = num(pick(row, ['Margin', 'Capital Used', 'margin']));
    const margin = marginRaw > 0 ? marginRaw : calculateMargin(quantity, entryPrice, leverage);
    const fees = num(pick(row, ['Fees', 'execFee', 'Commission', 'Brokerage', 'Charges', 'Trading Fees']));
    const sl = num(pick(row, ['Stop Loss', 'SL', 'S/L', 'stopLoss']));
    const tp = num(pick(row, ['Target', 'TP', 'T/P', 'target']));

    const openRaw = pick(row, ['Open Date', 'order_execution_time', 'Execution Date and Time', 'Date', 'Time', 'Open Time', 'trade_date', 'opened_at']);
    const closeRaw = pick(row, ['Close Date', 'Exit Date', 'Close Time', 'closed_at']);
    const openDate = openRaw ? new Date(openRaw) : new Date();
    const closeDate = closeRaw ? new Date(closeRaw) : null;
    const openedAt = !isNaN(openDate.getTime()) ? openDate.toISOString() : new Date().toISOString();
    const hasExit = exitPrice > 0 || realised !== 0;
    const closedAt = hasExit ? (closeDate && !isNaN(closeDate.getTime()) ? closeDate.toISOString() : openedAt) : undefined;

    const id = extId ? `${broker}_${extId}` : crypto.randomUUID();
    const trade: Trade = {
      id,
      tradeGroupId: id,
      accountId,
      broker,
      market,
      currency: getDefaultCurrencyForMarket(market),
      ticket: extId || undefined,
      symbol,
      side,
      lots,
      quantity,
      entryPrice,
      exitPrice: exitPrice > 0 ? exitPrice : undefined,
      stopLoss: sl > 0 ? sl : undefined,
      target: tp > 0 ? tp : undefined,
      leverage,
      capitalUsed: margin,
      margin,
      fees: Math.abs(fees),
      commission: Math.abs(fees),
      status: hasExit ? 'closed' : 'open',
      openedAt,
      closedAt,
      setup: pick(row, ['Setup', 'Strategy']) || undefined,
      emotionPre: pick(row, ['EmotionPre', 'Mood', 'Pre Mood']) || undefined,
      emotionPost: pick(row, ['EmotionPost', 'Post Mood']) || undefined,
      notes: pick(row, ['Notes', 'Comment', 'Explanation']) || `Imported via ${BROKER_LABELS[broker]} preset`,
      tags: [BROKER_LABELS[broker]],
    };

    if (trade.status === 'closed') {
      if (exitPrice > 0) {
        const pnl = calculatePnL(trade, exitPrice, { deductFees: true });
        trade.grossPnl = pnl.grossPnl;
        trade.netPnl = realised !== 0 ? realised : pnl.netPnl;
        trade.roi = margin > 0 ? ((trade.netPnl || 0) / margin) * 100 : 0;
      } else {
        trade.grossPnl = realised;
        trade.netPnl = realised;
        trade.roi = margin > 0 ? (realised / margin) * 100 : 0;
      }
    }

    trade.riskRewardRatio = calculateRiskRewardRatio(trade);
    out.push(trade);
  }
  return out;
}

export const SAMPLE_CSV_CONTENT = `Date,Symbol,Side,Quantity,Entry Price,Exit Price,Stop Loss,Fees,Setup,EmotionPre,EmotionPost,Notes
2026-12-27 10:15,XAUUSD,long,10,2640.50,2655.20,2634.00,7.00,Breakout,calm,confident,London session sweep
2026-12-27 14:30,BTCUSDT,short,0.05,98500,97200,99200,4.80,SMC FVG,patient,calm,Clean NY rejection
2026-12-28 09:45,NIFTY,long,75,24200,24285,24160,48.50,ORB,confident,confident,First 15m breakout
`;

export function downloadSampleCsv(): void {
  const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tradex_sample_trades.csv';
  a.click();
  URL.revokeObjectURL(url);
}
