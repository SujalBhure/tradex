import * as XLSX from 'xlsx';
import { Trade } from '../types/trading';
import { TradingNote, SelfJournalEntry } from '../types/aiJournal';
import {
  calculateRiskRewardRatio,
  calculateQuantity,
  calculateMargin,
  calculateFees,
  calculatePnL,
  getLotSize,
} from './tradingCalculations';
import { detectMarketFromSymbol } from './market';

export interface ExportDataParams {
  trades: Trade[];
  capital: number;
  notes?: TradingNote[];
  selfJournal?: SelfJournalEntry[];
  userEmail?: string | null;
  usdToInrRate?: number;
}

/**
 * Exports complete TradeX journal to a multi-sheet Microsoft Excel (.xlsx) workbook.
 */
export function exportToExcelWorkbook({ trades, capital, notes = [], selfJournal = [], userEmail }: ExportDataParams) {
  const wb = XLSX.utils.book_new();

  // 1. Trades Sheet
  const tradesData = trades.map((t, idx) => ({
    '#': idx + 1,
    'Symbol': t.symbol,
    'Market': t.market || detectMarketFromSymbol(t.symbol),
    'Broker': t.broker || 'manual',
    'Account': t.accountId || 'primary',
    'Side': t.side.toUpperCase(),
    'Status': t.status.toUpperCase(),
    'Setup': t.setup || '',
    'Lots': t.lots,
    'Quantity': t.quantity,
    'Entry Price': t.entryPrice,
    'Exit Price': t.exitPrice ?? '',
    'Stop Loss': t.stopLoss ?? '',
    'Target': t.target ?? '',
    'Leverage': `${t.leverage}x`,
    'Capital Used': t.capitalUsed,
    'Margin': t.margin,
    'Fees': t.fees,
    'Commission': t.commission ?? 0,
    'Swap': t.swap ?? 0,
    'Gross P&L': t.grossPnl ?? '',
    'Net P&L': t.netPnl ?? '',
    'ROI (%)': t.roi !== undefined ? `${t.roi.toFixed(2)}%` : '',
    'R:R Ratio': t.riskRewardRatio ? `1:${t.riskRewardRatio.toFixed(2)}` : '',
    'Pre Mood': t.emotionPre || '',
    'Post Mood': t.emotionPost || '',
    'Tags': Array.isArray(t.tags) ? t.tags.join(', ') : '',
    'Ticket': t.ticket || '',
    'Open Date': t.openedAt ? new Date(t.openedAt).toLocaleString() : '',
    'Close Date': t.closedAt ? new Date(t.closedAt).toLocaleString() : '',
    'Notes': t.notes ?? '',
    'Trade ID': t.id,
  }));

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tradesData), 'Trades');

  // 2. Summary Sheet (unique trade groups count for consistency with Dashboard)
  const uniqueGroups = new Set(trades.map((t) => t.tradeGroupId || t.id));
  const closedTrades = trades.filter((t) => t.status === 'closed');
  const winningTrades = closedTrades.filter((t) => (t.netPnl ?? 0) > 0);
  const losingTrades = closedTrades.filter((t) => (t.netPnl ?? 0) < 0);
  const totalNetPnl = closedTrades.reduce((acc, t) => acc + (t.netPnl ?? 0), 0);
  const winRate = closedTrades.length > 0 ? (winningTrades.length / closedTrades.length) * 100 : 0;
  const totalFees = trades.reduce((acc, t) => acc + (t.fees ?? 0) + Math.abs(t.commission ?? 0), 0);

  const summaryData = [
    { Metric: 'Account / User', Value: userEmail || 'Trader' },
    { Metric: 'Export Date', Value: new Date().toLocaleString() },
    { Metric: 'Current Trading Capital', Value: capital },
    { Metric: 'Total Trades (Unique Positions)', Value: uniqueGroups.size },
    { Metric: 'Total Rows (Incl. Partial Fills)', Value: trades.length },
    { Metric: 'Closed Trade Rows', Value: closedTrades.length },
    { Metric: 'Winning Trades', Value: winningTrades.length },
    { Metric: 'Losing Trades', Value: losingTrades.length },
    { Metric: 'Win Rate (%)', Value: `${winRate.toFixed(2)}%` },
    { Metric: 'Total Realized Net P&L', Value: Number(totalNetPnl.toFixed(2)) },
    { Metric: 'Total Trading Fees Paid', Value: Number(totalFees.toFixed(2)) },
  ];

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryData), 'Summary & Metrics');

  // 3. Notes Sheet
  if (notes.length > 0) {
    const notesData = notes.map((n) => ({
      Title: n.title,
      Category: n.category,
      Content: n.content,
      Symbol: n.symbol || '',
      Tags: Array.isArray(n.tags) ? n.tags.join(', ') : '',
      Pinned: n.isPinned ? 'YES' : 'NO',
      Date: n.date,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(notesData), 'Trading Notes');
  }

  // 4. Self Journal Sheet (fixed to match SelfJournalEntry schema)
  if (selfJournal.length > 0) {
    const sjData = selfJournal.map((s) => ({
      Date: s.date,
      'Pre-Market Mood': s.preMarketMood,
      'Discipline (1-10)': s.disciplineScore,
      Wins: s.wins || '',
      Struggles: s.struggles || '',
      'Post-Market Reflection': s.postMarketReflection || '',
      'Habits Checked': Array.isArray(s.habitsChecked) ? s.habitsChecked.join(', ') : '',
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sjData), 'Self Journal');
  }

  const filename = `TradeX_Journal_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(wb, filename);
}

/**
 * Full-history CSV download.
 */
export function exportTradesToCsv(trades: Trade[]): void {
  const rows = trades.map((t) => ({
    Date: t.openedAt,
    CloseDate: t.closedAt || '',
    Symbol: t.symbol,
    Market: t.market || detectMarketFromSymbol(t.symbol),
    Broker: t.broker || 'manual',
    Account: t.accountId || 'primary',
    Side: t.side,
    Status: t.status,
    Lots: t.lots,
    Quantity: t.quantity,
    EntryPrice: t.entryPrice,
    ExitPrice: t.exitPrice ?? '',
    StopLoss: t.stopLoss ?? '',
    Target: t.target ?? '',
    Leverage: t.leverage,
    Fees: t.fees,
    Commission: t.commission ?? 0,
    Swap: t.swap ?? 0,
    GrossPnL: t.grossPnl ?? '',
    NetPnL: t.netPnl ?? '',
    Setup: t.setup || '',
    EmotionPre: t.emotionPre || '',
    EmotionPost: t.emotionPost || '',
    Tags: (t.tags || []).join('|'),
    Ticket: t.ticket || '',
    Notes: t.notes || '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Trades');
  XLSX.writeFile(wb, `TradeX_Trades_${new Date().toISOString().split('T')[0]}.csv`, { bookType: 'csv' });
}

/**
 * One-click Indian Tax Export: ITR-3 Pack (Schedule CG / Speculative Intraday / Non-Speculative F&O + Fee Ledger).
 */
export function exportItr3TaxPack(trades: Trade[], usdToInrRate = 85.7): void {
  const wb = XLSX.utils.book_new();
  const closed = trades.filter((t) => t.status === 'closed');
  const toInr = (t: Trade, amount: number) => ((t.currency || 'USD') === 'INR' ? amount : amount * usdToInrRate);

  const equityIntraday = closed.filter((t) => (t.market || detectMarketFromSymbol(t.symbol)) === 'stocks');
  const fno = closed.filter((t) => ['fno', 'commodities', 'currency'].includes(t.market || detectMarketFromSymbol(t.symbol)));
  const forex = closed.filter((t) => ['forex', 'metals', 'indices'].includes(t.market || detectMarketFromSymbol(t.symbol)));

  const summarize = (label: string, bucket: Trade[]) => {
    const turnover = bucket.reduce((acc, t) => acc + Math.abs(toInr(t, t.netPnl ?? t.grossPnl ?? 0)), 0);
    const gross = bucket.reduce((acc, t) => acc + toInr(t, t.grossPnl ?? t.netPnl ?? 0), 0);
    const fees = bucket.reduce((acc, t) => acc + toInr(t, (t.fees || 0) + Math.abs(t.commission || 0)), 0);
    return {
      Segment: label,
      'Trade Count': bucket.length,
      'Absolute Turnover (INR)': Number(turnover.toFixed(2)),
      'Gross P&L (INR)': Number(gross.toFixed(2)),
      'Deductible Charges / Fees (INR)': Number(fees.toFixed(2)),
      'Net Taxable P&L (INR)': Number((gross - fees).toFixed(2)),
    };
  };

  const summary = [
    summarize('Equity / Intraday (Speculative Business)', equityIntraday),
    summarize('F&O / Commodities / Currency (Non-Speculative Business)', fno),
    summarize('Forex / Metals / Indices (Other / Foreign)', forex),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), 'ITR-3 Summary');

  const ledger = closed.map((t) => ({
    Date: t.closedAt ? t.closedAt.split('T')[0] : t.openedAt.split('T')[0],
    Symbol: t.symbol,
    Market: t.market || detectMarketFromSymbol(t.symbol),
    Broker: t.broker || 'manual',
    Side: t.side.toUpperCase(),
    Qty: t.quantity,
    Entry: t.entryPrice,
    Exit: t.exitPrice ?? '',
    Currency: t.currency || 'USD',
    'Gross P&L (INR)': Number(toInr(t, t.grossPnl ?? t.netPnl ?? 0).toFixed(2)),
    'Fees & Charges (INR)': Number(toInr(t, (t.fees || 0) + Math.abs(t.commission || 0)).toFixed(2)),
    'Net P&L (INR)': Number(toInr(t, (t.netPnl ?? t.grossPnl ?? 0)).toFixed(2)),
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ledger), 'Fee & Trade Ledger');
  XLSX.writeFile(wb, `TradeX_ITR3_TaxPack_${new Date().toISOString().split('T')[0]}.xlsx`);
}

/**
 * One-click Crypto Schedule VDA Export (Gross, Fees, Net P&L & estimated 1% TDS in INR).
 */
export function exportScheduleVdaPack(trades: Trade[], usdToInrRate = 85.7): void {
  const cryptoClosed = trades.filter(
    (t) => t.status === 'closed' && (t.market || detectMarketFromSymbol(t.symbol)) === 'crypto'
  );
  const rows = cryptoClosed.map((t) => {
    const rate = (t.currency || 'USD') === 'INR' ? 1 : usdToInrRate;
    const costInr = t.entryPrice * t.quantity * rate;
    const saleInr = (t.exitPrice ?? t.entryPrice) * t.quantity * rate;
    const feesInr = ((t.fees || 0) + Math.abs(t.commission || 0)) * rate;
    const grossInr = (t.grossPnl ?? t.netPnl ?? 0) * rate;
    const netInr = grossInr - feesInr;
    const estTdsInr = saleInr * 0.01;
    return {
      'Date of Acquisition': t.openedAt.split('T')[0],
      'Date of Transfer': (t.closedAt || t.openedAt).split('T')[0],
      Asset: t.symbol,
      Exchange: t.broker || 'manual',
      'Cost of Acquisition (INR)': Number(costInr.toFixed(2)),
      'Consideration Received (INR)': Number(saleInr.toFixed(2)),
      'Fees (INR)': Number(feesInr.toFixed(2)),
      'Gross P&L (INR)': Number(grossInr.toFixed(2)),
      'Net P&L (INR)': Number(netInr.toFixed(2)),
      'Est. 1% TDS (INR)': Number(estTdsInr.toFixed(2)),
      '30% VDA Tax Estimate (Profit Only)': Number((grossInr > 0 ? grossInr * 0.3 : 0).toFixed(2)),
    };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Schedule VDA');
  XLSX.writeFile(wb, `TradeX_Schedule_VDA_${new Date().toISOString().split('T')[0]}.xlsx`);
}

/**
 * Universal parser for .xlsx, .xls, and .csv files (including Realised P&L column).
 */
export async function parseExcelOrCsvFile(file: File, userId: string): Promise<Trade[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', raw: false });

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Workbook contains no sheets.');
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });

  if (!rows || rows.length === 0) {
    throw new Error('File has no data rows.');
  }

  const parseNumber = (val: unknown): number => {
    if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
    if (!val) return NaN;
    const str = String(val).replace(/[$,₹,]/g, '').trim();
    const num = Number(str);
    return Number.isFinite(num) ? num : NaN;
  };

  const pick = (row: Record<string, unknown>, keys: string[]): unknown => {
    for (const key of keys) {
      if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
        return row[key];
      }
    }
    return undefined;
  };

  const trades: Trade[] = [];

  for (const row of rows) {
    const symbolRaw = String(pick(row, ['Symbol', 'symbol', 'Contract', 'contract', 'Asset', 'Instrument', 'tradingsymbol']) || '').toUpperCase().trim();
    if (!symbolRaw) continue;

    const sideRaw = String(pick(row, ['Side', 'side', 'Type', 'type', 'trade_type', 'Direction']) || '').toLowerCase().trim();
    const side: 'long' | 'short' = /sell|short/.test(sideRaw) ? 'short' : 'long';

    const entryPrice = parseNumber(pick(row, ['Entry Price', 'Entry Price ($)', 'entry_price', 'entryPrice', 'Exec Price', 'price', 'Avg Price']));
    if (!Number.isFinite(entryPrice) || entryPrice <= 0) continue;

    const exitPriceRaw = parseNumber(pick(row, ['Exit Price', 'Exit Price ($)', 'exit_price', 'exitPrice']));
    const exitPrice = Number.isFinite(exitPriceRaw) && exitPriceRaw > 0 ? exitPriceRaw : undefined;

    const realisedRaw = parseNumber(pick(row, ['Realised P&L', 'Realized P&L', 'Net P&L', 'Net P&L ($)', 'PnL', 'Profit']));

    const statusRaw = String(pick(row, ['Status', 'status']) || '').toLowerCase();
    const status: 'open' | 'closed' = statusRaw.includes('closed') || !!exitPrice || Number.isFinite(realisedRaw) ? 'closed' : 'open';

    const lotsRaw = parseNumber(pick(row, ['Lots', 'lot_size', 'lots', 'Volume']));
    const qtyRaw = parseNumber(pick(row, ['Quantity', 'quantity', 'Qty', 'qty']));
    let lots = Number.isFinite(lotsRaw) && lotsRaw > 0 ? lotsRaw : 1;
    let quantity = Number.isFinite(qtyRaw) && qtyRaw > 0 ? qtyRaw : NaN;

    if (!Number.isFinite(quantity)) {
      quantity = calculateQuantity(lots, symbolRaw);
    } else if (!Number.isFinite(lotsRaw)) {
      const lotSize = getLotSize(symbolRaw);
      lots = lotSize > 0 ? quantity / lotSize : quantity;
    }

    const leverageRaw = parseNumber(pick(row, ['Leverage', 'leverage']));
    const leverage = Number.isFinite(leverageRaw) && leverageRaw > 0 ? Math.round(leverageRaw) : 25;

    const marginRaw = parseNumber(pick(row, ['Margin', 'Capital Used', 'capital_used', 'margin']));
    const margin = Number.isFinite(marginRaw) && marginRaw > 0 ? marginRaw : calculateMargin(quantity, entryPrice, leverage);

    const feesRaw = parseNumber(pick(row, ['Fees', 'Trading Fees', 'fees', 'Charges', 'Commission']));
    const fees = Number.isFinite(feesRaw) && feesRaw >= 0 ? feesRaw : calculateFees(quantity, entryPrice);

    const stopLossRaw = parseNumber(pick(row, ['Stop Loss', 'Stop Loss ($)', 'stop_loss', 'stopLoss', 'S/L']));
    const targetRaw = parseNumber(pick(row, ['Target', 'Target ($)', 'target', 'T/P']));

    const openDateRaw = pick(row, ['Open Date', 'Opened At', 'Time', 'Date', 'Entry Date', 'opened_at']);
    const parsedOpen = openDateRaw ? new Date(String(openDateRaw)) : new Date();
    const openedAt = !isNaN(parsedOpen.getTime()) ? parsedOpen.toISOString() : new Date().toISOString();

    const closeDateRaw = pick(row, ['Close Date', 'Closed At', 'Exit Date', 'closed_at']);
    const parsedClose = closeDateRaw ? new Date(String(closeDateRaw)) : null;
    const closedAt = parsedClose && !isNaN(parsedClose.getTime()) ? parsedClose.toISOString() : (status === 'closed' ? openedAt : undefined);

    const notes = String(pick(row, ['Notes', 'notes', 'Explanation', 'Comment']) || '').trim() || undefined;
    const setup = String(pick(row, ['Setup', 'setup', 'Strategy']) || '').trim() || undefined;
    const emotionPre = String(pick(row, ['EmotionPre', 'Pre Mood', 'Mood']) || '').trim() || undefined;
    const emotionPost = String(pick(row, ['EmotionPost', 'Post Mood']) || '').trim() || undefined;
    const market = detectMarketFromSymbol(symbolRaw);

    const tradeId = crypto.randomUUID();
    const newTrade: Trade & { userId?: string } = {
      id: tradeId,
      tradeGroupId: tradeId,
      userId,
      symbol: symbolRaw,
      side,
      lots,
      quantity,
      entryPrice,
      exitPrice,
      leverage,
      capitalUsed: margin,
      margin,
      fees,
      status,
      openedAt,
      closedAt,
      stopLoss: Number.isFinite(stopLossRaw) && stopLossRaw > 0 ? stopLossRaw : undefined,
      target: Number.isFinite(targetRaw) && targetRaw > 0 ? targetRaw : undefined,
      notes,
      setup,
      market,
      emotionPre,
      emotionPost,
      riskRewardRatio: 0,
    };

    if (status === 'closed') {
      if (exitPrice) {
        const pnl = calculatePnL(newTrade, exitPrice);
        newTrade.grossPnl = pnl.grossPnl;
        newTrade.netPnl = Number.isFinite(realisedRaw) ? realisedRaw : pnl.netPnl;
        newTrade.roi = pnl.roi;
      } else if (Number.isFinite(realisedRaw)) {
        newTrade.grossPnl = realisedRaw;
        newTrade.netPnl = realisedRaw;
        newTrade.roi = margin > 0 ? (realisedRaw / margin) * 100 : 0;
      }
    }

    newTrade.riskRewardRatio = calculateRiskRewardRatio(newTrade);
    trades.push(newTrade);
  }

  return trades;
}
