import * as XLSX from 'xlsx';
import type { Trade } from '../../types/trading';
import { detectMarketFromSymbol } from '../../utils/market';
import { getContractMultiplier } from '../../utils/contractSpecs';
import { calculateRiskRewardRatio } from '../../utils/tradingCalculations';

export interface MT5ParseResult {
  trades: Trade[];
  accountNumber?: string;
  accountName?: string;
  brokerName?: string;
  currency?: string;
  skippedDuplicates: number;
  sourceFormat: 'html' | 'csv' | 'xlsx';
}

const cleanNum = (raw: string | number | undefined | null): number => {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (!raw) return 0;
  const normalized = String(raw).replace(/\u00a0/g, '').replace(/\s+/g, '').replace(/,/g, '');
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? n : 0;
};

const parseMT5Date = (raw: string | undefined | null): string => {
  if (!raw) return new Date().toISOString();
  const s = String(raw).trim();
  // MT5 format: "2026.12.29 14:32:10"
  const m = s.match(/(\d{4})[.\-\/](\d{2})[.\-\/](\d{2})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4] || '00'}:${m[5] || '00'}:${m[6] || '00'}Z`;
    const d = new Date(iso);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  const fallback = new Date(s);
  return isNaN(fallback.getTime()) ? new Date().toISOString() : fallback.toISOString();
};

const decodeMT5Buffer = async (file: File): Promise<string> => {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  // MT5 HTML reports are very often UTF-16LE with BOM (FF FE)
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(buf);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(buf);
  }
  // Check for interleaved null bytes (BOM-less UTF-16LE)
  if (bytes.length >= 10 && bytes[1] === 0 && bytes[3] === 0 && bytes[5] === 0) {
    return new TextDecoder('utf-16le').decode(buf);
  }
  return new TextDecoder('utf-8').decode(buf);
};

export async function parseMT5File(
  file: File,
  existingTickets: Set<string>,
  accountId?: string
): Promise<MT5ParseResult> {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  if (ext === 'htm' || ext === 'html') {
    const html = await decodeMT5Buffer(file);
    return parseMT5Html(html, existingTickets, accountId);
  }

  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', raw: false });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) throw new Error('Empty MT5 file.');
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], { defval: '' });
  return parseMT5Rows(rows, existingTickets, ext === 'csv' ? 'csv' : 'xlsx', accountId);
}

export function parseMT5Html(
  html: string,
  existingTickets: Set<string>,
  accountId?: string
): MT5ParseResult {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const rows = Array.from(doc.querySelectorAll('tr'));

  let accountNumber: string | undefined;
  let accountName: string | undefined;
  let brokerName: string | undefined;
  let currency: string | undefined;

  let section: 'none' | 'positions' | 'deals' | 'orders' = 'none';
  let headerCells: string[] = [];
  const rawTrades: Trade[] = [];
  let skippedDuplicates = 0;

  for (const row of rows) {
    const cells = Array.from(row.querySelectorAll('th, td')).map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim());
    if (cells.length === 0) continue;
    const joined = cells.join(' ').trim();

    if (/^Name:/i.test(cells[0]) && cells[1]) accountName = cells[1];
    if (/^Account:/i.test(cells[0]) && cells[1]) {
      accountNumber = cells[1].split(/\s+/)[0];
      const curMatch = cells[1].match(/\(([A-Z]{3})/);
      if (curMatch) currency = curMatch[1];
    }
    if (/^Company:/i.test(cells[0]) && cells[1]) brokerName = cells[1];

    if (/^Positions$/i.test(joined)) {
      section = 'positions';
      headerCells = [];
      continue;
    }
    if (/^Deals$/i.test(joined)) {
      section = 'deals';
      headerCells = [];
      continue;
    }
    if (/^Orders$/i.test(joined) || /^Open Positions$/i.test(joined)) {
      section = 'orders';
      headerCells = [];
      continue;
    }

    if (section === 'positions') {
      if (headerCells.length === 0 && cells.some((c) => /position/i.test(c) || /symbol/i.test(c))) {
        headerCells = cells.map((c) => c.toLowerCase());
        continue;
      }
      if (cells.length < 10) continue;
      // Standard MT5 Positions row:
      // Time | Position | Symbol | Type | [hidden?] | Volume | Price | S/L | T/P | Time | Price | Commission | Swap | Profit
      const nonEmptyTypeIdx = cells.findIndex((c, i) => i >= 2 && i <= 5 && /^(buy|sell)$/i.test(c));
      if (nonEmptyTypeIdx === -1) continue;

      const openTime = cells[0];
      const ticket = cells[1] || '';
      const symbol = (cells[2] || '').toUpperCase().trim();
      const side: 'long' | 'short' = /sell/i.test(cells[nonEmptyTypeIdx]) ? 'short' : 'long';

      // Extract trailing numeric columns cleanly after Type
      const afterType = cells.slice(nonEmptyTypeIdx + 1).filter((c) => c !== '');
      if (afterType.length < 8) continue;

      const lots = cleanNum(afterType[0]);
      const entryPrice = cleanNum(afterType[1]);
      const sl = cleanNum(afterType[2]);
      const tp = cleanNum(afterType[3]);
      const closeTime = afterType[4];
      const exitPrice = cleanNum(afterType[5]);
      const commission = cleanNum(afterType[6]);
      const swap = cleanNum(afterType[7]);
      const profit = afterType[8] !== undefined ? cleanNum(afterType[8]) : 0;

      if (!symbol || entryPrice <= 0 || lots <= 0) continue;
      if (ticket && existingTickets.has(ticket)) {
        skippedDuplicates++;
        continue;
      }

      const market = detectMarketFromSymbol(symbol);
      const multiplier = getContractMultiplier(symbol, market, 'mt5');
      const quantity = lots * multiplier;
      const netPnl = profit + commission + swap;
      const margin = (quantity * entryPrice) / 100; // standard 1:100 FX leverage estimate
      const tradeId = ticket ? `mt5_pos_${ticket}` : crypto.randomUUID();

      const trade: Trade = {
        id: tradeId,
        tradeGroupId: tradeId,
        accountId,
        broker: 'mt5',
        market,
        currency: (currency === 'INR' || currency === 'EUR' || currency === 'GBP' ? currency : 'USD'),
        ticket,
        symbol,
        side,
        lots,
        quantity,
        entryPrice,
        exitPrice: exitPrice > 0 ? exitPrice : undefined,
        stopLoss: sl > 0 ? sl : undefined,
        target: tp > 0 ? tp : undefined,
        leverage: 100,
        capitalUsed: margin,
        margin,
        fees: Math.abs(commission),
        commission,
        swap,
        grossPnl: profit,
        netPnl,
        roi: margin > 0 ? (netPnl / margin) * 100 : 0,
        status: exitPrice > 0 ? 'closed' : 'open',
        openedAt: parseMT5Date(openTime),
        closedAt: exitPrice > 0 ? parseMT5Date(closeTime) : undefined,
        tags: ['MT5'],
        notes: brokerName ? `Imported from MT5 (${brokerName})` : 'Imported from MT5 report',
      };
      trade.riskRewardRatio = calculateRiskRewardRatio(trade);
      rawTrades.push(trade);
    }
  }

  return {
    trades: rawTrades,
    accountNumber,
    accountName,
    brokerName,
    currency: currency || 'USD',
    skippedDuplicates,
    sourceFormat: 'html',
  };
}

function parseMT5Rows(
  rows: Record<string, unknown>[],
  existingTickets: Set<string>,
  sourceFormat: 'csv' | 'xlsx',
  accountId?: string
): MT5ParseResult {
  const trades: Trade[] = [];
  let skippedDuplicates = 0;

  const pick = (row: Record<string, unknown>, keys: string[]): string => {
    for (const k of keys) {
      for (const rk of Object.keys(row)) {
        if (rk.toLowerCase().trim() === k.toLowerCase()) {
          const val = row[rk];
          if (val !== undefined && val !== null && String(val).trim() !== '') return String(val).trim();
        }
      }
    }
    return '';
  };

  for (const row of rows) {
    const symbol = pick(row, ['Symbol', 'Item', 'Pair', 'Instrument']).toUpperCase();
    if (!symbol) continue;
    const type = pick(row, ['Type', 'Direction', 'Action', 'Side']).toLowerCase();
    if (type.includes('balance') || type.includes('credit') || type.includes('deposit')) continue;
    const side: 'long' | 'short' = /sell|short/.test(type) ? 'short' : 'long';

    const ticket = pick(row, ['Position', 'Ticket', 'Order', 'Deal', 'ID']);
    if (ticket && existingTickets.has(ticket)) {
      skippedDuplicates++;
      continue;
    }

    const lots = cleanNum(pick(row, ['Volume', 'Lots', 'Size', 'Qty']));
    const entryPrice = cleanNum(pick(row, ['OpenPrice', 'Open Price', 'Price', 'Entry', 'Entry Price']));
    if (lots <= 0 || entryPrice <= 0) continue;

    const exitPrice = cleanNum(pick(row, ['ClosePrice', 'Close Price', 'Exit', 'Exit Price']));
    const sl = cleanNum(pick(row, ['S / L', 'S/L', 'SL', 'StopLoss', 'Stop Loss']));
    const tp = cleanNum(pick(row, ['T / P', 'T/P', 'TP', 'TakeProfit', 'Target']));
    const commission = cleanNum(pick(row, ['Commission', 'Comm', 'Fee', 'Fees']));
    const swap = cleanNum(pick(row, ['Swap', 'Rollover']));
    const profit = cleanNum(pick(row, ['Profit', 'PnL', 'Net P&L', 'Realised P&L']));
    const magic = cleanNum(pick(row, ['Magic', 'MagicNumber', 'Magic Number']));
    const comment = pick(row, ['Comment', 'Notes']);
    const openTime = pick(row, ['OpenTime', 'Open Time', 'Time', 'Date']);
    const closeTime = pick(row, ['CloseTime', 'Close Time']);

    const market = detectMarketFromSymbol(symbol);
    const quantity = lots * getContractMultiplier(symbol, market, 'mt5');
    const netPnl = profit + commission + swap;
    const margin = (quantity * entryPrice) / 100;
    const tradeId = ticket ? `mt5_pos_${ticket}` : crypto.randomUUID();

    const trade: Trade = {
      id: tradeId,
      tradeGroupId: tradeId,
      accountId,
      broker: 'mt5',
      market,
      currency: 'USD',
      ticket: ticket || undefined,
      magicNumber: magic > 0 ? Math.round(magic) : undefined,
      symbol,
      side,
      lots,
      quantity,
      entryPrice,
      exitPrice: exitPrice > 0 ? exitPrice : undefined,
      stopLoss: sl > 0 ? sl : undefined,
      target: tp > 0 ? tp : undefined,
      leverage: 100,
      capitalUsed: margin,
      margin,
      fees: Math.abs(commission),
      commission,
      swap,
      grossPnl: profit,
      netPnl,
      roi: margin > 0 ? (netPnl / margin) * 100 : 0,
      status: exitPrice > 0 || closeTime ? 'closed' : 'open',
      openedAt: parseMT5Date(openTime),
      closedAt: exitPrice > 0 || closeTime ? parseMT5Date(closeTime || openTime) : undefined,
      tags: ['MT5'],
      notes: comment || 'Imported from MT5 CSV/XLSX',
    };
    trade.riskRewardRatio = calculateRiskRewardRatio(trade);
    trades.push(trade);
  }

  return { trades, skippedDuplicates, sourceFormat };
}

/**
 * Ready-to-compile MetaTrader 5 Expert Advisor that exports closed positions
 * to a clean TradeX-compatible CSV file inside MQL5/Files/.
 */
export const MT5_EXPORTER_MQ5_SOURCE = `//+------------------------------------------------------------------+
//|                                          TradeX_MT5_Exporter.mq5 |
//|     Exports closed MT5 history to MQL5/Files/tradex_mt5.csv      |
//+------------------------------------------------------------------+
#property copyright "TradeX"
#property version   "1.00"
#property strict

input int InpDaysBack = 90;            // Days of history to export
input int InpExportIntervalSec = 60;   // Auto-export interval (seconds)
input string InpFileName = "tradex_mt5.csv";

datetime lastExport = 0;

int OnInit()
{
   ExportHistory();
   return(INIT_SUCCEEDED);
}

void OnTick()
{
   if(TimeCurrent() - lastExport >= InpExportIntervalSec)
      ExportHistory();
}

void OnDeinit(const int reason)
{
   ExportHistory();
}

void ExportHistory()
{
   lastExport = TimeCurrent();
   datetime fromTime = TimeCurrent() - (InpDaysBack * 86400);
   if(!HistorySelect(fromTime, TimeCurrent()))
      return;

   int handle = FileOpen(InpFileName, FILE_WRITE|FILE_CSV|FILE_ANSI, ',');
   if(handle == INVALID_HANDLE)
   {
      Print("TradeX Exporter: Failed to open ", InpFileName, " err=", GetLastError());
      return;
   }

   FileWrite(handle, "Ticket","Symbol","Type","Volume","OpenTime","OpenPrice","CloseTime","ClosePrice","SL","TP","Commission","Swap","Profit","Magic","Comment");

   int total = HistoryDealsTotal();
   for(int i = 0; i < total; i++)
   {
      ulong deal = HistoryDealGetTicket(i);
      if(deal == 0) continue;
      long entry = HistoryDealGetInteger(deal, DEAL_ENTRY);
      if(entry != DEAL_ENTRY_OUT && entry != DEAL_ENTRY_OUT_BY) continue;

      long type = HistoryDealGetInteger(deal, DEAL_TYPE);
      if(type != DEAL_TYPE_BUY && type != DEAL_TYPE_SELL) continue;

      string symbol = HistoryDealGetString(deal, DEAL_SYMBOL);
      string side = (type == DEAL_TYPE_BUY) ? "sell" : "buy"; // closing deal is opposite side
      double volume = HistoryDealGetDouble(deal, DEAL_VOLUME);
      double closePrice = HistoryDealGetDouble(deal, DEAL_PRICE);
      double comm = HistoryDealGetDouble(deal, DEAL_COMMISSION);
      double swap = HistoryDealGetDouble(deal, DEAL_SWAP);
      double profit = HistoryDealGetDouble(deal, DEAL_PROFIT);
      long magic = HistoryDealGetInteger(deal, DEAL_MAGIC);
      string comment = HistoryDealGetString(deal, DEAL_COMMENT);
      datetime closeTime = (datetime)HistoryDealGetInteger(deal, DEAL_TIME);
      ulong posId = (ulong)HistoryDealGetInteger(deal, DEAL_POSITION_ID);

      FileWrite(handle,
         (string)posId, symbol, side, DoubleToString(volume, 2),
         TimeToString(closeTime, TIME_DATE|TIME_SECONDS), DoubleToString(closePrice, 5),
         TimeToString(closeTime, TIME_DATE|TIME_SECONDS), DoubleToString(closePrice, 5),
         "0", "0", DoubleToString(comm, 2), DoubleToString(swap, 2),
         DoubleToString(profit, 2), (string)magic, comment);
   }

   FileClose(handle);
   Print("TradeX Exporter: Saved ", InpFileName);
}
//+------------------------------------------------------------------+
`;

export function downloadMT5ExporterScript(): void {
  const blob = new Blob([MT5_EXPORTER_MQ5_SOURCE], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'TradeX_MT5_Exporter.mq5';
  a.click();
  URL.revokeObjectURL(url);
}
