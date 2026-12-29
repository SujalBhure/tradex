import type { BrokerId, MarketType, Trade } from '../types/trading';
import { PRESET_EMOTIONS } from '../types/trading';
import { detectMarketFromSymbol, getDefaultCurrencyForMarket } from './market';
import { getContractMultiplier } from './contractSpecs';
import { getAIConfig } from './aiJournalStorage';

export interface ParsedTradeDraft {
  symbol?: string;
  market?: MarketType;
  side?: 'long' | 'short';
  lots?: number;
  quantity?: number;
  entryPrice?: number;
  exitPrice?: number;
  stopLoss?: number;
  target?: number;
  leverage?: number;
  emotionPre?: string;
  emotionPost?: string;
  setup?: string;
  notes?: string;
  tags?: string[];
  openedAt?: string;
  broker?: BrokerId;
}

/**
 * Deterministic one-line English + Hinglish trade parser (instant, zero API key needed).
 * Examples:
 * - "bought 0.5 lot XAUUSD at 2650 sl 2642 tp 2670 felt calm"
 * - "short 0.05 btc 98500 exit 97200 sl 99200 fomo"
 * - "nifty 24500 ce buy 75 @ 120 becha 145 confident"
 */
export function parseNaturalLanguageTrade(input: string): ParsedTradeDraft {
  const raw = input.trim();
  const low = raw.toLowerCase();
  if (!raw) return {};

  const draft: ParsedTradeDraft = { notes: raw };

  // Side detection (English + Hinglish)
  if (/\b(short|sold|sell|becha|pe\s+buy|put\s+buy)\b/.test(low)) {
    draft.side = /\bput\s+buy\b/.test(low) ? 'long' : 'short';
  } else if (/\b(long|bought|buy|kharida|liya|entered)\b/.test(low)) {
    draft.side = 'long';
  }

  // Symbol detection
  const symbolMatch = raw.match(
    /\b(XAUUSD|XAGUSD|XAUTUSD|EURUSD|GBPUSD|USDJPY|GBPJPY|AUDUSD|USDCAD|USDCHF|NZDUSD|EURJPY|NAS100|US30|SPX500|GER40|BTCUSDT|ETHUSDT|SOLUSDT|BNBUSDT|XRPUSDT|BTC|ETH|SOL|GOLDM|GOLD|SILVERM|SILVER|CRUDEOIL|NATURALGAS|BANKNIFTY|FINNIFTY|MIDCPNIFTY|NIFTYNXT50|NIFTY|SENSEX|RELIANCE|HDFCBANK|ICICIBANK|INFY|TCS|SBIN|TATASTEEL|ITC)\b/i
  );
  if (symbolMatch) {
    draft.symbol = symbolMatch[1].toUpperCase();
    draft.market = detectMarketFromSymbol(draft.symbol);
  }

  // Lots vs Quantity
  const lotMatch = low.match(/(\d+(?:\.\d+)?)\s*(?:lot|lots)\b/);
  const qtyMatch = low.match(/(?:qty|quantity|shares?|units?)\s*(\d+(?:\.\d+)?)|(?:bought|buy|short|sell|sold|long|liya)\s+(\d+(?:\.\d+)?)(?!\s*(?:lot|lots|at|@))/);
  if (lotMatch) {
    draft.lots = parseFloat(lotMatch[1]);
    if (draft.symbol) {
      draft.quantity = draft.lots * getContractMultiplier(draft.symbol, draft.market, draft.market === 'forex' || draft.market === 'metals' ? 'mt5' : undefined);
    }
  } else if (qtyMatch) {
    draft.quantity = parseFloat(qtyMatch[1] || qtyMatch[2]);
  }

  // Entry price
  const entryMatch = low.match(/(?:at|@|entry|in|price|pe)\s*[:=]?\s*[₹$]?(\d+(?:,\d+)*(?:\.\d+)?)/);
  if (entryMatch) {
    draft.entryPrice = parseFloat(entryMatch[1].replace(/,/g, ''));
  }

  // Exit price (English + Hinglish "becha" / "nikla")
  const exitMatch = low.match(/(?:exit|closed|close|out|becha|nikla|sold\s+at)\s*[:=]?\s*[₹$]?(\d+(?:,\d+)*(?:\.\d+)?)/);
  if (exitMatch) {
    draft.exitPrice = parseFloat(exitMatch[1].replace(/,/g, ''));
  }

  // Stop Loss
  const slMatch = low.match(/(?:sl|stop\s*loss|stop)\s*[:=]?\s*[₹$]?(\d+(?:,\d+)*(?:\.\d+)?)/);
  if (slMatch) {
    draft.stopLoss = parseFloat(slMatch[1].replace(/,/g, ''));
  }

  // Target
  const tpMatch = low.match(/(?:tp|target|tgt)\s*[:=]?\s*[₹$]?(\d+(?:,\d+)*(?:\.\d+)?)/);
  if (tpMatch) {
    draft.target = parseFloat(tpMatch[1].replace(/,/g, ''));
  }

  // Leverage
  const levMatch = low.match(/(\d+)\s*x\b/);
  if (levMatch) {
    draft.leverage = Math.min(500, Math.max(1, parseInt(levMatch[1], 10)));
  }

  // Emotion matching
  for (const em of PRESET_EMOTIONS) {
    if (low.includes(em.toLowerCase())) {
      draft.emotionPre = em;
      draft.emotionPost = em;
      break;
    }
  }

  // Tag hashtags (#orb #smc)
  const tags = Array.from(raw.matchAll(/#([a-zA-Z0-9_-]+)/g)).map((m) => m[1]);
  if (tags.length > 0) draft.tags = tags;

  return draft;
}

/**
 * Optional BYOK AI upgrade for one-line/Hinglish trade extraction (falls back to regex parser).
 */
export async function parseTradeWithAIOrFallback(input: string): Promise<ParsedTradeDraft> {
  const localDraft = parseNaturalLanguageTrade(input);
  const config = getAIConfig();
  if (!config?.apiKey) return localDraft;

  try {
    const prompt = `Extract a single trading journal entry from this text (may be English or Hinglish). Return ONLY valid JSON with optional keys: symbol, market (crypto|forex|metals|stocks|fno|commodities|currency|indices), side (long|short), lots, quantity, entryPrice, exitPrice, stopLoss, target, leverage, emotionPre, emotionPost, setup, tags (array), notes.\nText: "${input}"`;

    if (config.provider === 'gemini') {
      const model = config.model || 'gemini-2.0-flash';
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${config.apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      if (resp.ok) {
        const data = await resp.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const jsonStr = text.replace(/```json|```/g, '').trim();
        return { ...localDraft, ...JSON.parse(jsonStr) };
      }
    }
  } catch {
    // Graceful fallback to deterministic parser
  }
  return localDraft;
}

/**
 * Parses a broker tradebook/order screenshot via user's BYOK multimodal AI key (Gemini / OpenAI).
 */
export async function parseTradeScreenshotsWithAI(files: File[], accountId?: string): Promise<Trade[]> {
  const config = getAIConfig();
  if (!config?.apiKey) {
    throw new Error('Add a Gemini or OpenAI API key in AI Coach / Settings to extract trades from screenshots.');
  }
  if (config.provider !== 'gemini' && config.provider !== 'openai') {
    throw new Error('Screenshot parsing currently supports Gemini or OpenAI API keys. Switch provider in Settings → AI Coach.');
  }

  const fileToBase64 = (file: File): Promise<{ mime: string; data: string }> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        const [meta, data] = res.split(',');
        const mime = meta?.match(/:(.*?);/)?.[1] || file.type || 'image/png';
        resolve({ mime, data });
      };
      reader.onerror = () => reject(new Error('Failed to read image.'));
      reader.readAsDataURL(file);
    });

  const images = await Promise.all(files.slice(0, 8).map(fileToBase64));
  const instruction =
    'Read these trading orderbook/tradebook/chart screenshots. Match buys and sells for the same instrument into closed trades when possible. Return ONLY a JSON array of objects with keys: symbol, side ("long"|"short"), quantity, entryPrice, exitPrice (optional), stopLoss (optional), target (optional), fees (optional), notes (optional), openedAt (ISO string optional).';

  let rawText = '[]';
  if (config.provider === 'gemini') {
    const model = config.model || 'gemini-2.0-flash';
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${config.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: instruction },
                ...images.map((img) => ({ inline_data: { mime_type: img.mime, data: img.data } })),
              ],
            },
          ],
        }),
      }
    );
    if (!resp.ok) throw new Error(`Gemini API error (${resp.status}). Check your key.`);
    const data = await resp.json();
    rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  } else {
    const model = config.model || 'gpt-4o-mini';
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: instruction },
              ...images.map((img) => ({
                type: 'image_url',
                image_url: { url: `data:${img.mime};base64,${img.data}` },
              })),
            ],
          },
        ],
      }),
    });
    if (!resp.ok) throw new Error(`OpenAI API error (${resp.status}). Check your key.`);
    const data = await resp.json();
    rawText = data?.choices?.[0]?.message?.content || '[]';
  }

  const cleaned = rawText.replace(/```json|```/g, '').trim();
  const parsed = JSON.parse(cleaned) as Array<Record<string, unknown>>;
  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter((item) => item.symbol && Number(item.entryPrice) > 0)
    .map((item) => {
      const symbol = String(item.symbol).toUpperCase();
      const market = detectMarketFromSymbol(symbol);
      const side: 'long' | 'short' = String(item.side).toLowerCase() === 'short' ? 'short' : 'long';
      const quantity = Math.max(0.0001, Number(item.quantity) || 1);
      const entryPrice = Number(item.entryPrice);
      const exitPrice = Number(item.exitPrice) > 0 ? Number(item.exitPrice) : undefined;
      const fees = Math.max(0, Number(item.fees) || 0);
      const grossPnl = exitPrice ? (side === 'long' ? exitPrice - entryPrice : entryPrice - exitPrice) * quantity : undefined;
      const netPnl = grossPnl !== undefined ? grossPnl - fees : undefined;
      const margin = (quantity * entryPrice) / (market === 'crypto' ? 25 : 10);
      const id = crypto.randomUUID();
      return {
        id,
        tradeGroupId: id,
        accountId,
        broker: 'manual',
        market,
        currency: getDefaultCurrencyForMarket(market),
        symbol,
        side,
        lots: quantity,
        quantity,
        entryPrice,
        exitPrice,
        stopLoss: Number(item.stopLoss) > 0 ? Number(item.stopLoss) : undefined,
        target: Number(item.target) > 0 ? Number(item.target) : undefined,
        leverage: market === 'crypto' ? 25 : 10,
        capitalUsed: margin,
        margin,
        fees,
        grossPnl,
        netPnl,
        roi: netPnl !== undefined && margin > 0 ? (netPnl / margin) * 100 : undefined,
        status: exitPrice ? 'closed' : 'open',
        openedAt: item.openedAt ? new Date(String(item.openedAt)).toISOString() : new Date().toISOString(),
        closedAt: exitPrice ? new Date().toISOString() : undefined,
        notes: String(item.notes || 'Extracted from screenshot'),
        tags: ['Screenshot Import'],
      } as Trade;
    });
}

/**
 * Web Speech API helper (Chrome/Edge/Android WebView compatible).
 */
export function startVoiceDictation(
  onTranscript: (text: string) => void,
  onError: (msg: string) => void
): (() => void) | null {
  const w = window as unknown as Record<string, unknown>;
  const SpeechRec = (w.SpeechRecognition || w.webkitSpeechRecognition) as (new () => {
    lang: string;
    interimResults: boolean;
    maxAlternatives: number;
    onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
    onerror: (e: { error: string }) => void;
    start: () => void;
    stop: () => void;
  }) | undefined;

  if (!SpeechRec) {
    onError('Voice input is not supported in this browser.');
    return null;
  }

  const recognition = new SpeechRec();
  recognition.lang = 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    const text = event.results?.[0]?.[0]?.transcript || '';
    if (text) onTranscript(text);
  };
  recognition.onerror = (event) => {
    onError(`Voice error: ${event.error}`);
  };
  recognition.start();
  return () => recognition.stop();
}
