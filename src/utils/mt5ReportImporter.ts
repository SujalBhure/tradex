import * as XLSX from 'xlsx';
import { Trade } from '../types/trading';
import {
  calculateMargin,
  calculateRiskRewardRatio,
  getFundingPipsDefaultLeverage,
  getLotSize,
} from './tradingCalculations';

export interface MT5ImportResult {
  isMT5: boolean;
  trades: Trade[];
  format?: 'html' | 'xlsx' | 'csv';
  skipped?: number;
}

const KNOWN_SUFFIXES = ['.raw', '.pro', '.std', '.ecn', '.zero', '.cash', '.mini', '.micro', '.stp', '.m', '.i', '.c', '.r', '.z', '.a', '.b', '#'];
const FX_CODES = new Set(['EUR', 'GBP', 'USD', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD', 'SEK', 'NOK', 'SGD', 'MXN', 'ZAR', 'TRY', 'PLN', 'HKD']);

export function normalizeMT5Symbol(raw: string): string {
  let sym = String(raw || '').trim();
  if (!sym) return '';
  // Strip trailing broker suffixes while preserving core symbol case-insensitively
  const lower = sym.toLowerCase();
  for (const sfx of KNOWN_SUFFIXES) {
    if (lower.endsWith(sfx) && sym.length > sfx.length + 2) {
      sym = sym.slice(0, sym.length - sfx.length);
      break;
    }
  }
  // Common trailing single lowercase 'm'/'c' on 6-letter FX/metal pairs like EURUSDm or XAUUSDc
  if (sym.length === 7 && /^[A-Z]{6}[a-z]$/.test(sym)) {
    sym = sym.slice(0, 6);
  }
  const upper = sym.toUpperCase().replace(/\s+/g, '');
  // Map common aliases cleanly
  if (upper === 'GOLD') return 'XAUUSD';
  if (upper === 'SILVER') return 'XAGUSD';
  if (upper === 'NDX100' || upper === 'USTEC' || upper === 'NAS100.CASH') return 'NAS100';
  if (upper === 'US30.CASH' || upper === 'DJ30' || upper === 'WS30') return 'US30';
  if (upper === 'US500' || upper === 'US500.CASH' || upper === 'SPX500.CASH') return 'SPX500';
  if (upper === 'DE40' || upper === 'DAX40' || upper === 'GER40.CASH') return 'GER40';
  if (upper === 'WTI' || upper === 'XTIUSD') return 'USOIL';
  // Keep 6-letter FX pairs without slashes
  if (upper.length === 7 && upper[3] === '/' && FX_CODES.has(upper.slice(0, 3)) && FX_CODES.has(upper.slice(4, 7))) {
    return upper.slice(0, 3) + upper.slice(4, 7);
  }
  return upper;
}

function parseMT5Number(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  const s = String(raw ?? '')
    .replace(/\u00a0/g, '')
    .replace(/\s+/g, '')
    .replace(/[$€£₹]/g, '')
    .trim();
  if (!s || s === '-' || s === '—') return NaN;
  // Handle European decimal comma (e.g. "1234,56") vs US thousands comma ("1,234.56")
  if (s.includes(',') && s.includes('.')) {
    return Number(s.replace(/,/g, ''));
  }
  if (s.includes(',') && !s.includes('.')) {
    const parts = s.split(',');
    if (parts.length === 2 && parts[1].length <= 5) {
      return Number(`${parts[0]}.${parts[1]}`);
    }
    return Number(s.replace(/,/g, ''));
  }
  // Volume strings like "0.05 / 0.05" (Orders table) -> take first number
  if (s.includes('/')) {
    return Number(s.split('/')[0]);
  }
  return Number(s);
}

function parseMT5Date(raw: unknown): string | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 25000) {
    // Excel serial date
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  const s = String(raw).trim();
  if (!s) return undefined;
  // MT5 standard format: YYYY.MM.DD HH:MM:SS or YYYY.MM.DD HH:MM
  const mt5Match = s.match(/^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (mt5Match) {
    const [, y, mo, da, h = '00', mi = '00', se = '00'] = mt5Match;
    const d = new Date(
      Number(y),
      Number(mo) - 1,
      Number(da),
      Number(h),
      Number(mi),
      Number(se)
    );
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  const fallback = new Date(s);
  return Number.isNaN(fallback.getTime()) ? undefined : fallback.toISOString();
}

function decodeMT5Buffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  }
  // Heuristic: UTF-16LE without BOM has null bytes every odd index in the header
  let nulls = 0;
  const sampleLen = Math.min(bytes.length, 200);
  for (let i = 1; i < sampleLen; i += 2) {
    if (bytes[i] === 0) nulls++;
  }
  if (sampleLen > 20 && nulls > sampleLen * 0.25) {
    return new TextDecoder('utf-16le').decode(bytes);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function buildMT5Trade(params: {
  ticket: string;
  symbolRaw: string;
  sideRaw: string;
  lots: number;
  entryPrice: number;
  exitPrice?: number;
  stopLoss?: number;
  target?: number;
  openedAt?: string;
  closedAt?: string;
  commission: number;
  swap: number;
  profit?: number;
  comment?: string;
}): Trade | null {
  const symbol = normalizeMT5Symbol(params.symbolRaw);
  const sideLower = params.sideRaw.toLowerCase().trim();
  const side: 'long' | 'short' | null = sideLower.includes('buy') || sideLower === 'long'
    ? 'long'
    : sideLower.includes('sell') || sideLower === 'short'
    ? 'short'
    : null;

  if (!symbol || !side || !Number.isFinite(params.lots) || params.lots <= 0) return null;
  if (!Number.isFinite(params.entryPrice) || params.entryPrice <= 0) return null;

  const contractSize = getLotSize(symbol, 'mt5');
  const quantity = Number((params.lots * contractSize).toFixed(6));
  const leverage = getFundingPipsDefaultLeverage(symbol, false);
  const margin = calculateMargin(quantity, params.entryPrice, leverage, symbol, 'mt5');
  // Exact MT5 accounting: negative commission/swap = cost deducted, positive swap credit reduces cost
  const fees = Number((-(Number(params.commission || 0) + Number(params.swap || 0))).toFixed(2));
  const hasExit = params.exitPrice !== undefined && Number.isFinite(params.exitPrice) && params.exitPrice > 0;
  const isClosed = hasExit && !!params.closedAt;
  const cleanTicket = String(params.ticket || '').replace(/\s+/g, '') || `${symbol}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const id = `mt5_${cleanTicket}`;

  const trade: Trade = {
    id,
    tradeGroupId: id,
    broker: 'mt5',
    ticket: cleanTicket,
    symbol,
    side,
    lots: Number(params.lots.toFixed(6)),
    quantity,
    entryPrice: params.entryPrice,
    exitPrice: hasExit ? params.exitPrice : undefined,
    leverage,
    capitalUsed: Number(margin.toFixed(2)),
    margin: Number(margin.toFixed(2)),
    fees,
    status: isClosed ? 'closed' : 'open',
    openedAt: params.openedAt || new Date().toISOString(),
    closedAt: isClosed ? params.closedAt : undefined,
    stopLoss: params.stopLoss && params.stopLoss > 0 ? params.stopLoss : undefined,
    target: params.target && params.target > 0 ? params.target : undefined,
    notes: params.comment?.trim() ? params.comment.trim() : `MT5 #${cleanTicket}`,
  };

  if (isClosed && Number.isFinite(params.profit)) {
    trade.grossPnl = Number((params.profit as number).toFixed(2));
    trade.netPnl = Number((trade.grossPnl - fees).toFixed(2));
    trade.roi = margin > 0 ? Number(((trade.netPnl / margin) * 100).toFixed(2)) : 0;
  }

  trade.riskRewardRatio = calculateRiskRewardRatio(trade);
  return trade;
}

function normHeader(h: unknown): string {
  return String(h ?? '')
    .toLowerCase()
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isMT5PositionsHeader(cells: string[]): boolean {
  const joined = cells.map(normHeader);
  return (
    joined.includes('symbol') &&
    joined.includes('type') &&
    (joined.includes('volume') || joined.includes('lots')) &&
    (joined.includes('position') || joined.includes('ticket') || joined.includes('order'))
  );
}

/**
 * Parse a normalized 2D row matrix (from HTML table, Excel sheet, or CSV rows).
 * Targets the MT5 "Positions" section first (1 exact row per closed trade), plus "Open Positions" if present.
 */
function parseMT5Rows(rows: string[][]): { isMT5: boolean; trades: Trade[] } {
  const positionTrades: Trade[] = [];
  const dealTrades: Trade[] = [];
  let sawMT5Header = false;
  let section: 'none' | 'positions' | 'open_positions' | 'orders' | 'deals' = 'none';
  let colMap: Record<string, number[]> | null = null;

  const stopKeywords = new Set(['orders', 'deals', 'working orders', 'results', 'summary', 'total', 'balance:', 'credit facility:']);

  const buildColMap = (hdr: string[]) => {
    const map: Record<string, number[]> = {};
    hdr.forEach((raw, idx) => {
      const h = normHeader(raw);
      if (!h) return;
      if (!map[h]) map[h] = [];
      map[h].push(idx);
    });
    return map;
  };

  const getCol = (map: Record<string, number[]>, names: string[], occurrence = 0): number => {
    for (const n of names) {
      const list = map[n];
      if (list && list[occurrence] !== undefined) return list[occurrence];
    }
    return -1;
  };

  const dealIns: Array<{
    ticket: string;
    symbol: string;
    side: string;
    lots: number;
    entryPrice: number;
    openedAt: string;
    commission: number;
    comment?: string;
  }> = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;
    const firstNonEmpty = row.map(normHeader).find((c) => c.length > 0) || '';
    const nonEmptyCount = row.filter((c) => normHeader(c).length > 0).length;

    // Detect section banner rows (usually 1 cell like "Positions", "Open Positions", "Orders", "Deals")
    if (nonEmptyCount <= 2) {
      if (firstNonEmpty === 'positions' || firstNonEmpty === 'closed positions') {
        section = 'positions';
        colMap = null;
        continue;
      }
      if (firstNonEmpty === 'open positions') {
        section = 'open_positions';
        colMap = null;
        continue;
      }
      if (firstNonEmpty === 'orders' || firstNonEmpty === 'working orders') {
        section = 'orders';
        colMap = null;
        continue;
      }
      if (firstNonEmpty === 'deals') {
        section = 'deals';
        colMap = null;
        continue;
      }
      if (stopKeywords.has(firstNonEmpty)) {
        section = 'none';
        colMap = null;
        continue;
      }
    }

    // Detect header row inside Positions / Open Positions / Deals / standalone CSV
    if (isMT5PositionsHeader(row)) {
      const norm = row.map(normHeader);
      // Avoid mistaking the "Orders" header (has "State" + no "Profit" + no "Commission")
      if (norm.includes('state') && !norm.includes('profit')) {
        section = 'orders';
        colMap = null;
        continue;
      }
      sawMT5Header = true;
      colMap = buildColMap(row);
      if (section === 'none') {
        if (norm.includes('direction')) {
          section = 'deals';
        } else {
          section = 'positions';
        }
      }
      continue;
    }

    if (!colMap) continue;
    if (section !== 'positions' && section !== 'open_positions' && section !== 'deals') continue;

    // Skip totals/summary rows
    if (firstNonEmpty.startsWith('total') || firstNonEmpty.startsWith('balance') || firstNonEmpty.startsWith('floating')) {
      if (section === 'positions' || section === 'open_positions') {
        section = 'none';
        colMap = null;
      }
      continue;
    }

    const symIdx = getCol(colMap, ['symbol']);
    const typeIdx = getCol(colMap, ['type']);
    const volIdx = getCol(colMap, ['volume', 'lots', 'lot']);
    if (symIdx < 0 || typeIdx < 0 || volIdx < 0) continue;

    const symbolRaw = row[symIdx] || '';
    const typeRaw = row[typeIdx] || '';
    const typeLow = typeRaw.toLowerCase().trim();
    if (!symbolRaw.trim() || (!typeLow.includes('buy') && !typeLow.includes('sell'))) continue;
    // Skip pending order types (buy limit, sell stop, etc.)
    if (typeLow.includes('limit') || typeLow.includes('stop')) continue;

    const lots = parseMT5Number(row[volIdx]);
    if (!Number.isFinite(lots) || lots <= 0) continue;

    if (section === 'deals') {
      const dirIdx = getCol(colMap, ['direction']);
      const dir = dirIdx >= 0 ? normHeader(row[dirIdx]) : '';
      const timeIdx = getCol(colMap, ['time', 'open time']);
      const priceIdx = getCol(colMap, ['price', 'open price']);
      const commIdx = getCol(colMap, ['commission', 'comm']);
      const swapIdx = getCol(colMap, ['swap']);
      const profIdx = getCol(colMap, ['profit', 'pnl']);
      const ticketIdx = getCol(colMap, ['deal', 'order', 'position', 'ticket']);
      const commentIdx = getCol(colMap, ['comment']);
      const price = parseMT5Number(row[priceIdx]);
      const commission = commIdx >= 0 ? parseMT5Number(row[commIdx]) || 0 : 0;
      const swap = swapIdx >= 0 ? parseMT5Number(row[swapIdx]) || 0 : 0;
      const profit = profIdx >= 0 ? parseMT5Number(row[profIdx]) : NaN;
      const openedAt = parseMT5Date(row[timeIdx]) || new Date().toISOString();
      const ticket = ticketIdx >= 0 ? String(row[ticketIdx] || '') : '';
      const comment = commentIdx >= 0 ? String(row[commentIdx] || '') : '';
      const sym = normalizeMT5Symbol(symbolRaw);

      if (dir === 'in') {
        dealIns.push({ ticket, symbol: sym, side: typeLow, lots, entryPrice: price, openedAt, commission, comment });
      } else if (dir === 'out' || dir === 'in/out' || dir === 'out by') {
        // Match opposite-side open deal FIFO
        const matchIdx = dealIns.findIndex((d) => d.symbol === sym && d.side !== typeLow);
        if (matchIdx >= 0) {
          const opener = dealIns.splice(matchIdx, 1)[0];
          const t = buildMT5Trade({
            ticket: ticket || opener.ticket,
            symbolRaw: sym,
            sideRaw: opener.side,
            lots: Math.min(lots, opener.lots),
            entryPrice: opener.entryPrice,
            exitPrice: price,
            openedAt: opener.openedAt,
            closedAt: openedAt,
            commission: opener.commission + commission,
            swap,
            profit: Number.isFinite(profit) ? profit : undefined,
            comment: comment || opener.comment,
          });
          if (t) dealTrades.push(t);
        }
      }
      continue;
    }

    // Positions / Open Positions table
    const ticketIdx = getCol(colMap, ['position', 'ticket', 'order']);
    const openTimeIdx = getCol(colMap, ['open time', 'time'], 0);
    const closeTimeIdx = getCol(colMap, ['close time'], 0) >= 0 ? getCol(colMap, ['close time'], 0) : getCol(colMap, ['time'], 1);
    const openPriceIdx = getCol(colMap, ['open price', 'price'], 0);
    const closePriceIdx = getCol(colMap, ['close price'], 0) >= 0 ? getCol(colMap, ['close price'], 0) : getCol(colMap, ['price'], 1);
    const slIdx = getCol(colMap, ['s / l', 's/l', 'sl', 'stop loss']);
    const tpIdx = getCol(colMap, ['t / p', 't/p', 'tp', 'take profit', 'target']);
    const commIdx = getCol(colMap, ['commission', 'comm']);
    const swapIdx = getCol(colMap, ['swap']);
    const profIdx = getCol(colMap, ['profit', 'pnl', 'realised p&l', 'realized p&l']);
    const commentIdx = getCol(colMap, ['comment']);

    const entryPrice = parseMT5Number(row[openPriceIdx]);
    const exitPriceRaw = section === 'positions' && closePriceIdx >= 0 ? parseMT5Number(row[closePriceIdx]) : NaN;
    const stopLoss = slIdx >= 0 ? parseMT5Number(row[slIdx]) : NaN;
    const target = tpIdx >= 0 ? parseMT5Number(row[tpIdx]) : NaN;
    const commission = commIdx >= 0 ? parseMT5Number(row[commIdx]) || 0 : 0;
    const swap = swapIdx >= 0 ? parseMT5Number(row[swapIdx]) || 0 : 0;
    const profit = profIdx >= 0 ? parseMT5Number(row[profIdx]) : NaN;
    const openedAt = parseMT5Date(row[openTimeIdx]);
    const closedAt = section === 'positions' && closeTimeIdx >= 0 ? parseMT5Date(row[closeTimeIdx]) : undefined;
    const ticket = ticketIdx >= 0 ? String(row[ticketIdx] || '') : '';
    const comment = commentIdx >= 0 ? String(row[commentIdx] || '') : '';

    // Avoid duplicating Deals-paired trades when Positions already parsed cleanly
    const t = buildMT5Trade({
      ticket,
      symbolRaw,
      sideRaw: typeLow,
      lots,
      entryPrice,
      exitPrice: Number.isFinite(exitPriceRaw) && exitPriceRaw > 0 ? exitPriceRaw : undefined,
      stopLoss: Number.isFinite(stopLoss) && stopLoss > 0 ? stopLoss : undefined,
      target: Number.isFinite(target) && target > 0 ? target : undefined,
      openedAt,
      closedAt,
      commission,
      swap,
      profit: section === 'positions' && Number.isFinite(profit) ? profit : undefined,
      comment,
    });
    if (t) positionTrades.push(t);
  }

  return {
    isMT5: sawMT5Header,
    trades: positionTrades.length > 0 ? positionTrades : dealTrades,
  };
}

function parseHTMLToRows(html: string): string[][] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const rows: string[][] = [];
  doc.querySelectorAll('tr').forEach((tr) => {
    const cells: string[] = [];
    tr.querySelectorAll('th, td').forEach((cell) => {
      const el = cell as HTMLElement;
      const cls = (el.getAttribute('class') || '').toLowerCase();
      const style = (el.getAttribute('style') || '').toLowerCase().replace(/\s+/g, '');
      // MT5 HTML reports insert <td class="hidden"> comment cells inside Position rows
      if (cls.includes('hidden') || style.includes('display:none')) return;
      cells.push((el.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim());
    });
    if (cells.some((c) => c.length > 0)) {
      rows.push(cells);
    }
  });
  return rows;
}

function parseCSVToRows(text: string): string[][] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const sample = lines.slice(0, 10).join('\n');
  const delim =
    (sample.match(/;/g)?.length || 0) > (sample.match(/,/g)?.length || 0)
      ? ';'
      : (sample.match(/\t/g)?.length || 0) > (sample.match(/,/g)?.length || 0)
      ? '\t'
      : ',';
  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delim && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };
  return lines.map(splitLine);
}

export async function parseMT5ReportFile(file: File): Promise<MT5ImportResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const buffer = await file.arrayBuffer();

  if (ext === 'html' || ext === 'htm') {
    const text = decodeMT5Buffer(buffer);
    const rows = parseHTMLToRows(text);
    const { isMT5, trades } = parseMT5Rows(rows);
    return { isMT5: isMT5 || text.toLowerCase().includes('trade history report') || text.toLowerCase().includes('metatrader'), trades, format: 'html' };
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const wb = XLSX.read(buffer, { type: 'array' });
    const allTrades: Trade[] = [];
    let sawMT5 = false;
    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' });
      const strRows = matrix.map((r) => (Array.isArray(r) ? r.map((c) => (c === null || c === undefined ? '' : String(c))) : []));
      const res = parseMT5Rows(strRows);
      if (res.isMT5) sawMT5 = true;
      allTrades.push(...res.trades);
    }
    return { isMT5: sawMT5, trades: allTrades, format: 'xlsx' };
  }

  if (ext === 'csv' || ext === 'txt') {
    const text = decodeMT5Buffer(buffer);
    const rows = parseCSVToRows(text);
    const { isMT5, trades } = parseMT5Rows(rows);
    return { isMT5, trades, format: 'csv' };
  }

  return { isMT5: false, trades: [] };
}

export function deduplicateMT5Trades(incoming: Trade[], existing: Trade[]): { unique: Trade[]; skipped: number } {
  const existingTickets = new Set<string>();
  const existingIds = new Set<string>();
  for (const t of existing) {
    existingIds.add(t.id);
    if (t.ticket) existingTickets.add(t.ticket);
    if (t.id.startsWith('mt5_')) existingTickets.add(t.id.slice(4));
  }
  const unique: Trade[] = [];
  let skipped = 0;
  for (const t of incoming) {
    const tkt = t.ticket || (t.id.startsWith('mt5_') ? t.id.slice(4) : '');
    if (existingIds.has(t.id) || (tkt && existingTickets.has(tkt))) {
      skipped++;
    } else {
      unique.push(t);
      existingIds.add(t.id);
      if (tkt) existingTickets.add(tkt);
    }
  }
  return { unique, skipped };
}
