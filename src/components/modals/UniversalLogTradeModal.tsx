import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Mic, Sparkles, ChevronDown, ChevronUp, Plus, Upload, RefreshCw, AlertTriangle, Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  PRESET_EMOTIONS,
  type BrokerId,
  type FnoDetails,
  type MarketType,
  type Trade,
  type TradingAccount,
  type TradingSetup,
} from '../../types/trading';
import {
  BROKER_LABELS,
  getDefaultCurrencyForMarket,
  getSymbolsForMarket,
  isUsdMarket,
  MARKET_LABELS,
} from '../../utils/market';
import { estimateQuickTradeFee, getContractMultiplier } from '../../utils/contractSpecs';
import { calculatePropFirmFee, getPropFirm, getPropFirmModel } from '../../data/propFirms';
import { calculateMargin, calculateRiskRewardRatio, getLotSize } from '../../utils/tradingCalculations';
import { parseTradeWithAIOrFallback } from '../../utils/nlTradeParser';
import { startSmartVoiceDictation, type VoiceSessionController } from '../../utils/voiceInput';
import { compressScreenshot } from '../../utils/imageUtils';

interface UniversalLogTradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveTrade: (trade: Omit<Trade, 'id'> | Trade) => Promise<void>;
  accounts: TradingAccount[];
  activeAccountId: string;
  recentSymbols: string[];
  setups: TradingSetup[];
  usdToInrRate: number;
  editTrade?: Trade | null;
}

const MARKETS: MarketType[] = ['crypto', 'forex', 'metals', 'stocks', 'fno', 'commodities', 'currency', 'indices'];
const ALL_BROKERS: BrokerId[] = [
  'manual', 'mt5', 'delta_india', 'zerodha', 'dhan', 'upstox', 'fyers', 'angel_one', 'groww',
  'binance', 'bybit', 'coindcx', 'coinswitch', 'bitunix', 'oanda', 'other',
];

const toLocalDatetimeInput = (iso?: string): string => {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const UniversalLogTradeModal: React.FC<UniversalLogTradeModalProps> = ({
  isOpen,
  onClose,
  onSaveTrade,
  accounts,
  activeAccountId,
  recentSymbols,
  setups,
  usdToInrRate,
  editTrade,
}) => {
  const defaultAccount = accounts.find((a) => a.id === activeAccountId) || accounts[0];

  const [market, setMarket] = useState<MarketType>(defaultAccount?.market || 'crypto');
  const [accountId, setAccountId] = useState<string>(defaultAccount?.id || 'acc_default_primary');
  const [broker, setBroker] = useState<BrokerId>(defaultAccount?.broker || 'manual');
  const [openedAtLocal, setOpenedAtLocal] = useState(toLocalDatetimeInput());
  const [showTimeEdit, setShowTimeEdit] = useState(false);

  const [describeText, setDescribeText] = useState('');
  const [aiFilling, setAiFilling] = useState(false);
  const [listening, setListening] = useState<'describe' | 'note' | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<'requesting_mic' | 'listening' | 'transcribing' | 'idle'>('idle');
  const [voiceInterim, setVoiceInterim] = useState('');
  const voiceCtrlRef = useRef<VoiceSessionController | null>(null);

  const [symbol, setSymbol] = useState('');
  const [side, setSide] = useState<'long' | 'short'>('long');
  const [useLots, setUseLots] = useState(false);
  const [sizeInput, setSizeInput] = useState('1');
  const [entryPrice, setEntryPrice] = useState('');
  const [exitPrice, setExitPrice] = useState('');
  const [leverage, setLeverage] = useState(String(defaultAccount?.defaultLeverage || 25));
  const [orderType, setOrderType] = useState<'maker' | 'taker'>('taker');
  const [fxRate, setFxRate] = useState(String(usdToInrRate));

  const [showDetails, setShowDetails] = useState(false);
  const [showFno, setShowFno] = useState(false);
  const [stopLoss, setStopLoss] = useState('');
  const [target, setTarget] = useState('');
  const [setup, setSetup] = useState('');
  const [manualFees, setManualFees] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [emotionPre, setEmotionPre] = useState('');
  const [emotionPost, setEmotionPost] = useState('');
  const [customPre, setCustomPre] = useState('');
  const [customPost, setCustomPost] = useState('');
  const [notes, setNotes] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState<string | undefined>(undefined);
  const [fno, setFno] = useState<FnoDetails>({});

  const [dirty, setDirty] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const imgRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editTrade) {
      setMarket(editTrade.market || 'crypto');
      setAccountId(editTrade.accountId || defaultAccount?.id || 'acc_default_primary');
      setBroker(editTrade.broker || 'manual');
      setOpenedAtLocal(toLocalDatetimeInput(editTrade.openedAt));
      setSymbol(editTrade.symbol);
      setSide(editTrade.side);
      setUseLots(editTrade.market === 'forex' || editTrade.market === 'metals');
      setSizeInput(String(editTrade.market === 'forex' || editTrade.market === 'metals' ? editTrade.lots : editTrade.quantity));
      setEntryPrice(String(editTrade.entryPrice));
      setExitPrice(editTrade.exitPrice ? String(editTrade.exitPrice) : '');
      setLeverage(String(editTrade.leverage || 25));
      setStopLoss(editTrade.stopLoss ? String(editTrade.stopLoss) : '');
      setTarget(editTrade.target ? String(editTrade.target) : '');
      setSetup(editTrade.setup || '');
      setManualFees(editTrade.fees ? String(editTrade.fees) : '');
      setTags(editTrade.tags || []);
      setEmotionPre(editTrade.emotionPre || '');
      setEmotionPost(editTrade.emotionPost || '');
      setNotes(editTrade.notes || '');
      setScreenshotUrl(editTrade.screenshotUrl);
      setFno(editTrade.fnoDetails || {});
      setShowDetails(true);
      setShowFno(!!editTrade.fnoDetails?.strategyId || !!editTrade.fnoDetails?.strikePrice);
    } else {
      setMarket(defaultAccount?.market || 'crypto');
      setAccountId(defaultAccount?.id || 'acc_default_primary');
      setBroker(defaultAccount?.broker || 'manual');
      setOpenedAtLocal(toLocalDatetimeInput());
      setShowTimeEdit(false);
      setDescribeText('');
      setSymbol('');
      setSide('long');
      setUseLots(defaultAccount?.market === 'forex' || defaultAccount?.market === 'metals');
      setSizeInput(defaultAccount?.market === 'forex' || defaultAccount?.market === 'metals' ? '0.1' : '1');
      setEntryPrice('');
      setExitPrice('');
      setLeverage(String(defaultAccount?.defaultLeverage || 25));
      setStopLoss('');
      setTarget('');
      setSetup('');
      setManualFees('');
      setTags([]);
      setEmotionPre('');
      setEmotionPost('');
      setNotes('');
      setScreenshotUrl(undefined);
      setFno({});
      setShowDetails(false);
      setShowFno(false);
    }
    setFxRate(String(usdToInrRate));
    setDirty(false);
    setShowDiscard(false);
  }, [isOpen, editTrade, defaultAccount, usdToInrRate]);

  const markDirty = () => {
    if (!dirty) setDirty(true);
  };

  const calc = useMemo(() => {
    const size = parseFloat(sizeInput) || 0;
    const entry = parseFloat(entryPrice) || 0;
    const exit = parseFloat(exitPrice) || 0;
    const lev = Math.max(1, parseFloat(leverage) || 1);
    const rate = parseFloat(fxRate) || usdToInrRate;

    const multiplier = market === 'crypto' ? getLotSize(symbol || 'BTC') : getContractMultiplier(symbol || '', market, broker);
    const quantity = useLots ? size * multiplier : size;
    const lots = useLots ? size : (multiplier > 0 ? size / multiplier : size);
    const margin = entry > 0 ? calculateMargin(quantity, entry, lev) : 0;

    const selectedAcc = accounts.find((a) => a.id === accountId);
    const isFundedAcc = selectedAcc?.fundingType === 'funded' && selectedAcc?.propFirmId && selectedAcc?.propModelId;
    const autoFee = isFundedAcc
      ? calculatePropFirmFee({
          firmId: selectedAcc.propFirmId,
          modelId: selectedAcc.propModelId,
          market,
          symbol: symbol || '',
          lots,
          quantity,
          entryPrice: entry,
          exitPrice: exit > 0 ? exit : undefined,
        })
      : estimateQuickTradeFee({
          market,
          broker,
          quantity,
          entryPrice: entry,
          exitPrice: exit > 0 ? exit : undefined,
          orderType,
          lots,
        });
    const feeSourceLabel = isFundedAcc
      ? `${getPropFirm(selectedAcc?.propFirmId)?.name || 'Funded'} (${getPropFirmModel(selectedAcc?.propFirmId, selectedAcc?.propModelId)?.name || ''})`
      : 'Auto';
    const fees = manualFees !== '' ? parseFloat(manualFees) || 0 : autoFee;
    const grossPnl = exit > 0 && entry > 0 ? (side === 'long' ? exit - entry : entry - exit) * quantity : 0;
    const netPnl = exit > 0 ? grossPnl - fees : 0;
    const currency = getDefaultCurrencyForMarket(market);
    const altInr = currency === 'USD' ? netPnl * rate : netPnl / Math.max(1, rate);

    return { quantity, lots, margin, fees, autoFee, feeSourceLabel, grossPnl, netPnl, currency, altInr };
  }, [sizeInput, entryPrice, exitPrice, leverage, fxRate, usdToInrRate, market, broker, symbol, useLots, orderType, side, accounts, accountId]);

  const handleDescribeFill = async () => {
    if (!describeText.trim()) return;
    setAiFilling(true);
    try {
      const draft = await parseTradeWithAIOrFallback(describeText);
      if (draft.symbol) setSymbol(draft.symbol);
      if (draft.market) {
        setMarket(draft.market);
        setUseLots(draft.market === 'forex' || draft.market === 'metals');
      }
      if (draft.side) setSide(draft.side);
      if (draft.lots) {
        setUseLots(true);
        setSizeInput(String(draft.lots));
      } else if (draft.quantity) {
        setUseLots(false);
        setSizeInput(String(draft.quantity));
      }
      if (draft.entryPrice) setEntryPrice(String(draft.entryPrice));
      if (draft.exitPrice) setExitPrice(String(draft.exitPrice));
      if (draft.stopLoss) {
        setStopLoss(String(draft.stopLoss));
        setShowDetails(true);
      }
      if (draft.target) {
        setTarget(String(draft.target));
        setShowDetails(true);
      }
      if (draft.leverage) setLeverage(String(draft.leverage));
      if (draft.emotionPre) {
        setEmotionPre(draft.emotionPre);
        setShowDetails(true);
      }
      if (draft.emotionPost) {
        setEmotionPost(draft.emotionPost);
        setShowDetails(true);
      }
      if (draft.setup) {
        setSetup(draft.setup);
        setShowDetails(true);
      }
      if (draft.tags?.length) {
        setTags((prev) => Array.from(new Set([...prev, ...draft.tags!])));
        setShowDetails(true);
      }
      if (draft.notes) setNotes(draft.notes);
      markDirty();
      toast.success('Form filled — verify numbers before saving!');
    } finally {
      setAiFilling(false);
    }
  };

  const handleVoice = async (targetField: 'describe' | 'note') => {
    if (listening) {
      voiceCtrlRef.current?.stop();
      voiceCtrlRef.current = null;
      setListening(null);
      return;
    }
    setVoiceInterim('');
    setListening(targetField);
    const ctrl = await startSmartVoiceDictation({
      onStatus: (st) => {
        setVoiceStatus(st);
        if (st === 'idle') setListening(null);
      },
      onInterim: (txt) => setVoiceInterim(txt),
      onFinal: (text) => {
        if (targetField === 'describe') {
          setDescribeText((prev) => (prev ? `${prev} ${text}` : text));
        } else {
          setNotes((prev) => (prev ? `${prev} ${text}` : text));
        }
        setVoiceInterim('');
        markDirty();
        toast.success('Voice captured!');
      },
      onError: (msg) => {
        toast.error(msg, { duration: 5000 });
        setVoiceInterim('');
        setListening(null);
        setVoiceStatus('idle');
      },
    });
    if (ctrl) voiceCtrlRef.current = ctrl;
  };

  const handleScreenshotFile = async (file: File) => {
    try {
      const dataUrl = await compressScreenshot(file);
      setScreenshotUrl(dataUrl);
      setShowDetails(true);
      markDirty();
      toast.success('Screenshot attached');
    } catch {
      toast.error('Failed to process screenshot.');
    }
  };

  const handleSafeClose = () => {
    if (dirty && !editTrade) {
      setShowDiscard(true);
    } else {
      onClose();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sym = symbol.trim().toUpperCase();
    const entry = parseFloat(entryPrice);
    if (!sym || !Number.isFinite(entry) || entry <= 0) {
      toast.error('Enter a valid symbol and entry price.');
      return;
    }
    if (calc.quantity <= 0) {
      toast.error('Enter a valid quantity or lot size.');
      return;
    }

    setSaving(true);
    try {
      const exit = parseFloat(exitPrice);
      const hasExit = Number.isFinite(exit) && exit > 0;
      const sl = parseFloat(stopLoss);
      const tp = parseFloat(target);
      const tradeObj: Trade = {
        id: editTrade?.id || crypto.randomUUID(),
        tradeGroupId: editTrade?.tradeGroupId || crypto.randomUUID(),
        accountId,
        broker,
        market,
        currency: calc.currency,
        orderType,
        symbol: sym,
        side,
        lots: calc.lots,
        quantity: calc.quantity,
        entryPrice: entry,
        exitPrice: hasExit ? exit : undefined,
        stopLoss: Number.isFinite(sl) && sl > 0 ? sl : undefined,
        target: Number.isFinite(tp) && tp > 0 ? tp : undefined,
        leverage: Math.max(1, parseFloat(leverage) || 1),
        capitalUsed: calc.margin,
        margin: calc.margin,
        fees: calc.fees,
        grossPnl: hasExit ? calc.grossPnl : undefined,
        netPnl: hasExit ? calc.netPnl : undefined,
        roi: hasExit && calc.margin > 0 ? (calc.netPnl / calc.margin) * 100 : undefined,
        status: hasExit ? 'closed' : 'open',
        openedAt: new Date(openedAtLocal).toISOString(),
        closedAt: hasExit ? (editTrade?.closedAt || new Date().toISOString()) : undefined,
        notes: notes.trim() || undefined,
        tags: tags.length > 0 ? tags : undefined,
        setup: setup.trim() || undefined,
        emotionPre: emotionPre || undefined,
        emotionPost: emotionPost || undefined,
        screenshotUrl,
        fnoDetails: fno.strategyId || fno.strikePrice || fno.instrumentType ? fno : undefined,
      };
      tradeObj.riskRewardRatio = calculateRiskRewardRatio(tradeObj);
      await onSaveTrade(tradeObj);
      setDirty(false);
      onClose();
    } catch (err) {
      toast.error((err as Error).message || 'Could not save trade.');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleSafeClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, dirty, editTrade]);

  if (!isOpen) return null;

  const suggestedSymbols = Array.from(new Set([...recentSymbols, ...getSymbolsForMarket(market)])).slice(0, 10);
  const symCurrency = calc.currency === 'INR' ? '₹' : '$';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 modal-backdrop flex items-center justify-center p-2 sm:p-4 z-[1100]">
        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 14 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="modal-content w-full max-w-5xl max-h-[94dvh] flex flex-col overflow-hidden"
        >
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-b border-white/10">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h2 className="text-base sm:text-lg font-bold text-white">
                {editTrade ? 'Edit Trade' : 'Log a Trade'}
              </h2>
              <select
                value={market}
                onChange={(e) => {
                  const m = e.target.value as MarketType;
                  setMarket(m);
                  if (m === 'forex' || m === 'metals') {
                    setUseLots(true);
                    if (broker === 'delta_india') setBroker('mt5');
                  }
                  markDirty();
                }}
                className="rounded-lg bg-[#12161f] border border-primary/30 px-2.5 py-1 text-xs font-semibold text-primary focus:outline-none"
              >
                {MARKETS.map((m) => (
                  <option key={m} value={m}>{MARKET_LABELS[m]}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowTimeEdit((s) => !s)}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-text-secondary flex items-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5" />
                {showTimeEdit ? 'Done editing time' : 'Time: Custom / Now'}
              </button>
            </div>
            <button type="button" onClick={handleSafeClose} className="p-1.5 rounded-lg text-text-muted hover:text-white hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>

          {showTimeEdit && (
            <div className="px-4 sm:px-6 py-2.5 bg-white/[0.03] border-b border-white/10 flex flex-wrap items-center gap-3">
              <label className="text-xs text-text-muted">Trade Date & Time:</label>
              <input
                type="datetime-local"
                value={openedAtLocal}
                onChange={(e) => { setOpenedAtLocal(e.target.value); markDirty(); }}
                className="rounded-lg bg-[#12161f] border border-white/15 px-3 py-1.5 text-xs text-white"
              />
              <label className="text-xs text-text-muted ml-auto">Account:</label>
              <select
                value={accountId}
                onChange={(e) => {
                  const id = e.target.value;
                  setAccountId(id);
                  const acc = accounts.find((a) => a.id === id);
                  if (acc) {
                    setBroker(acc.broker);
                    setMarket(acc.market);
                    setLeverage(String(acc.defaultLeverage));
                  }
                  markDirty();
                }}
                className="rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-1.5 text-xs text-white"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({BROKER_LABELS[a.broker]})</option>
                ))}
              </select>
            </div>
          )}

          {/* Two-Pane Body */}
          <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/10">
            {/* Left Pane: AI / Voice / Screenshot */}
            <div className="lg:col-span-4 p-4 sm:p-5 bg-white/[0.015] space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                <Sparkles className="w-4 h-4" />
                <span>Quick Fill (EN / Hinglish / Voice)</span>
              </div>
              <p className="text-[11px] text-text-muted">
                Nothing is saved until you click <strong>{editTrade ? 'Update Trade' : 'Log Trade'}</strong>.
              </p>
              <textarea
                value={describeText}
                onChange={(e) => { setDescribeText(e.target.value); markDirty(); }}
                rows={4}
                placeholder='e.g. "bought 0.5 lot XAUUSD at 2650 sl 2642 tp 2670 felt calm #breakout"'
                className="w-full rounded-xl bg-[#12161f] border border-white/15 p-3 text-xs text-white placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleVoice('describe')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all active:scale-[0.97] ${
                    listening === 'describe'
                      ? 'bg-danger/20 border-danger/50 text-danger animate-pulse'
                      : 'bg-white/5 border-white/10 text-text-secondary hover:bg-white/10'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  {listening === 'describe'
                    ? voiceStatus === 'transcribing'
                      ? 'Transcribing...'
                      : voiceStatus === 'requesting_mic'
                      ? 'Mic...'
                      : 'Stop'
                    : 'Speak Trade'}
                </button>
                <button
                  type="button"
                  onClick={() => imgRef.current?.click()}
                  className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border bg-white/5 border-white/10 text-text-secondary hover:bg-white/10 active:scale-[0.97]"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Screenshot
                </button>
                <input
                  ref={imgRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) handleScreenshotFile(f);
                  }}
                />
              </div>
              <button
                type="button"
                disabled={aiFilling || !describeText.trim()}
                onClick={handleDescribeFill}
                className="w-full primary-button py-2 text-xs flex items-center justify-center gap-1.5 active:scale-[0.97]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiFilling ? 'Parsing...' : 'Fill the Form'}
              </button>

              {listening === 'describe' && (
                <div className="rounded-lg bg-danger/10 border border-danger/30 px-2.5 py-1.5 text-[11px] text-white">
                  <span className="text-danger font-bold mr-1.5">● REC</span>
                  {voiceInterim || 'Speak now (e.g. "bought 0.5 lot XAUUSD at 2650 sl 2642")... tap Stop when done.'}
                </div>
              )}

              {screenshotUrl && (
                <div className="rounded-lg border border-white/10 overflow-hidden bg-black/50 p-1">
                  <img src={screenshotUrl} alt="Trade screenshot" className="w-full max-h-28 object-cover rounded" />
                </div>
              )}
            </div>

            {/* Right Pane: Structured Form */}
            <div className="lg:col-span-8 p-4 sm:p-5 space-y-4">
              {/* Recent Instruments */}
              <div className="space-y-1.5">
                <span className="text-[11px] text-text-muted uppercase tracking-wider">Quick Instruments</span>
                <div className="flex flex-wrap gap-1.5">
                  {suggestedSymbols.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => { setSymbol(s); markDirty(); }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all active:scale-[0.96] ${
                        symbol.toUpperCase() === s.toUpperCase()
                          ? 'bg-primary/20 border-primary text-primary'
                          : 'bg-white/5 border-white/10 text-text-secondary hover:bg-white/10'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-text-muted block mb-1">Instrument / Symbol *</label>
                  <input
                    type="text"
                    required
                    value={symbol}
                    onChange={(e) => { setSymbol(e.target.value.toUpperCase()); markDirty(); }}
                    placeholder={market === 'forex' ? 'EURUSD' : market === 'metals' ? 'XAUUSD' : market === 'fno' ? 'NIFTY24500CE' : 'BTCUSDT'}
                    className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-sm font-semibold text-white focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-text-muted block mb-1">Direction *</label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-black/50 border border-white/10">
                    <button
                      type="button"
                      onClick={() => { setSide('long'); markDirty(); }}
                      className={`py-1.5 rounded-md text-xs font-bold transition-all active:scale-[0.97] ${
                        side === 'long' ? 'bg-primary text-black' : 'text-text-muted hover:text-white'
                      }`}
                    >
                      LONG / BUY
                    </button>
                    <button
                      type="button"
                      onClick={() => { setSide('short'); markDirty(); }}
                      className={`py-1.5 rounded-md text-xs font-bold transition-all active:scale-[0.97] ${
                        side === 'short' ? 'bg-danger text-white' : 'text-text-muted hover:text-white'
                      }`}
                    >
                      SHORT / SELL
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] text-text-muted">{useLots ? 'Lots *' : 'Quantity *'}</label>
                    <button
                      type="button"
                      onClick={() => { setUseLots((v) => !v); markDirty(); }}
                      className="text-[10px] font-semibold text-primary hover:underline"
                    >
                      {useLots ? 'Enter qty instead' : 'Enter lots instead'}
                    </button>
                  </div>
                  <input
                    type="number"
                    step="any"
                    required
                    value={sizeInput}
                    onChange={(e) => { setSizeInput(e.target.value); markDirty(); }}
                    className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-sm text-white focus:border-primary focus:outline-none"
                  />
                  <p className="text-[10px] text-text-muted mt-0.5">
                    {useLots ? `= ${calc.quantity.toLocaleString()} units` : `= ${calc.lots.toFixed(3)} lots`}
                  </p>
                </div>
                <div>
                  <label className="text-[11px] text-text-muted block mb-1">Entry Price ({symCurrency}) *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={entryPrice}
                    onChange={(e) => { setEntryPrice(e.target.value); markDirty(); }}
                    placeholder="0.00"
                    className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-sm text-white focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-text-muted block mb-1">Exit Price (blank = Open)</label>
                  <input
                    type="number"
                    step="any"
                    value={exitPrice}
                    onChange={(e) => { setExitPrice(e.target.value); markDirty(); }}
                    placeholder="Optional"
                    className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-sm text-white focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="text-[11px] text-text-muted block mb-1">Broker / Exchange</label>
                  <select
                    value={broker}
                    onChange={(e) => { setBroker(e.target.value as BrokerId); markDirty(); }}
                    className="w-full rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-2 text-xs text-white"
                  >
                    {ALL_BROKERS.map((b) => (
                      <option key={b} value={b}>{BROKER_LABELS[b]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-text-muted block mb-1">Leverage (x)</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={leverage}
                    onChange={(e) => { setLeverage(e.target.value); markDirty(); }}
                    className="w-full rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-2 text-xs text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-text-muted block mb-1">Order Type</label>
                  <select
                    value={orderType}
                    onChange={(e) => { setOrderType(e.target.value as 'maker' | 'taker'); markDirty(); }}
                    className="w-full rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-2 text-xs text-white"
                  >
                    <option value="taker">Taker (Market)</option>
                    <option value="maker">Maker (Limit)</option>
                  </select>
                </div>
                {isUsdMarket(market) && (
                  <div>
                    <label className="text-[11px] text-text-muted block mb-1">USD / INR</label>
                    <input
                      type="number"
                      step="0.01"
                      value={fxRate}
                      onChange={(e) => setFxRate(e.target.value)}
                      className="w-full rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-2 text-xs text-white tabular-nums"
                    />
                  </div>
                )}
              </div>

              {/* Expandable Add Details */}
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 text-xs font-semibold text-white transition-colors"
              >
                <span>Add details (stop-loss, emotions, setup, tags, F&O Greeks, multi-leg)</span>
                {showDetails ? <ChevronUp className="w-4 h-4 text-primary" /> : <ChevronDown className="w-4 h-4 text-text-muted" />}
              </button>

              {showDetails && (
                <div className="space-y-4 rounded-xl border border-white/10 bg-black/30 p-3.5 sm:p-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                    <div>
                      <label className="text-[11px] text-text-muted block mb-1">Stop Loss</label>
                      <input type="number" step="any" value={stopLoss} onChange={(e) => { setStopLoss(e.target.value); markDirty(); }} placeholder="Optional" className="w-full rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-1.5 text-xs text-white" />
                    </div>
                    <div>
                      <label className="text-[11px] text-text-muted block mb-1">Target</label>
                      <input type="number" step="any" value={target} onChange={(e) => { setTarget(e.target.value); markDirty(); }} placeholder="Optional" className="w-full rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-1.5 text-xs text-white" />
                    </div>
                    <div>
                      <label className="text-[11px] text-text-muted block mb-1">Setup</label>
                      <input
                        list="tradex-setups-datalist"
                        value={setup}
                        onChange={(e) => { setSetup(e.target.value); markDirty(); }}
                        placeholder="e.g. Breakout"
                        className="w-full rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      />
                      <datalist id="tradex-setups-datalist">
                        {setups.map((s) => <option key={s.id} value={s.name} />)}
                      </datalist>
                    </div>
                    <div>
                      <label className="text-[11px] text-text-muted block mb-1 truncate" title={calc.feeSourceLabel}>Fees Override</label>
                      <input type="number" step="any" value={manualFees} onChange={(e) => { setManualFees(e.target.value); markDirty(); }} placeholder={`Auto (${calc.autoFee.toFixed(2)})`} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-1.5 text-xs text-white" />
                    </div>
                  </div>

                  {/* Emotions Before & After */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { label: 'How did you feel BEFORE?', val: emotionPre, setVal: setEmotionPre, cust: customPre, setCust: setCustomPre },
                      { label: 'How did you feel AFTER?', val: emotionPost, setVal: setEmotionPost, cust: customPost, setCust: setCustomPost },
                    ].map((block) => (
                      <div key={block.label} className="space-y-1.5">
                        <span className="text-[11px] font-semibold text-text-secondary block">{block.label}</span>
                        <div className="flex flex-wrap gap-1.5">
                          {PRESET_EMOTIONS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => { block.setVal(block.val === em ? '' : em); markDirty(); }}
                              className={`px-2 py-1 rounded-full text-[11px] font-medium border transition-all active:scale-[0.95] ${
                                block.val === em ? 'bg-primary text-black border-primary' : 'bg-white/5 border-white/10 text-text-secondary hover:bg-white/10'
                              }`}
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={block.cust}
                            onChange={(e) => block.setCust(e.target.value)}
                            placeholder="Custom emotion..."
                            className="flex-1 rounded-lg bg-[#12161f] border border-white/15 px-2 py-1 text-[11px] text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (block.cust.trim()) {
                                block.setVal(block.cust.trim());
                                block.setCust('');
                                markDirty();
                              }
                            }}
                            className="px-2 py-1 rounded-lg bg-white/10 text-[11px] text-white"
                          >
                            Set
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Tags */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] text-text-muted block">Tags (press Enter)</label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {tags.map((tag) => (
                        <span key={tag} className="px-2 py-0.5 rounded-full bg-primary/15 border border-primary/30 text-[11px] text-primary flex items-center gap-1">
                          #{tag}
                          <button type="button" onClick={() => setTags((p) => p.filter((t) => t !== tag))}>×</button>
                        </span>
                      ))}
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && tagInput.trim()) {
                            e.preventDefault();
                            setTags((prev) => Array.from(new Set([...prev, tagInput.trim()])));
                            setTagInput('');
                            markDirty();
                          }
                        }}
                        placeholder="Add tag..."
                        className="rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-1 text-xs text-white w-32"
                      />
                    </div>
                  </div>

                  {/* F&O & Multi-leg Strategy */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowFno((v) => !v)}
                      className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {showFno ? 'Hide F&O & Multi-Leg Strategy Details' : 'F&O / Greeks / Multi-Leg Strategy'}
                    </button>
                    {showFno && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-lg bg-black/40 border border-white/10 text-xs">
                        <select
                          value={fno.instrumentType || ''}
                          onChange={(e) => setFno((p) => ({ ...p, instrumentType: (e.target.value || undefined) as FnoDetails['instrumentType'] }))}
                          className="rounded bg-[#12161f] border border-white/15 px-2 py-1.5 text-white"
                        >
                          <option value="">Type</option>
                          <option value="CE">Call (CE)</option>
                          <option value="PE">Put (PE)</option>
                          <option value="FUT">Futures (FUT)</option>
                        </select>
                        <input type="number" placeholder="Strike" value={fno.strikePrice ?? ''} onChange={(e) => setFno((p) => ({ ...p, strikePrice: parseFloat(e.target.value) || undefined }))} className="rounded bg-[#12161f] border border-white/15 px-2 py-1.5 text-white" />
                        <input type="date" value={fno.expiry || ''} onChange={(e) => setFno((p) => ({ ...p, expiry: e.target.value }))} className="rounded bg-[#12161f] border border-white/15 px-2 py-1.5 text-white" />
                        <input type="text" placeholder="Underlying" value={fno.underlying || ''} onChange={(e) => setFno((p) => ({ ...p, underlying: e.target.value.toUpperCase() }))} className="rounded bg-[#12161f] border border-white/15 px-2 py-1.5 text-white" />

                        <div className="col-span-2 flex gap-1.5">
                          <input type="text" placeholder="Strategy ID (group legs)" value={fno.strategyId || ''} onChange={(e) => setFno((p) => ({ ...p, strategyId: e.target.value }))} className="flex-1 rounded bg-[#12161f] border border-white/15 px-2 py-1.5 text-white" />
                          <button type="button" onClick={() => setFno((p) => ({ ...p, strategyId: `STRAT-${Date.now().toString(36).toUpperCase()}` }))} className="px-2 rounded bg-white/10 text-primary" title="Generate new Strategy ID">
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input type="text" placeholder="Kind (Straddle...)" value={fno.strategyKind || ''} onChange={(e) => setFno((p) => ({ ...p, strategyKind: e.target.value }))} className="rounded bg-[#12161f] border border-white/15 px-2 py-1.5 text-white" />
                        <input type="text" placeholder="Leg role (Hedge...)" value={fno.legRole || ''} onChange={(e) => setFno((p) => ({ ...p, legRole: e.target.value }))} className="rounded bg-[#12161f] border border-white/15 px-2 py-1.5 text-white" />

                        <input type="number" step="any" placeholder="Δ Delta" value={fno.greeksEntry?.delta ?? ''} onChange={(e) => setFno((p) => ({ ...p, greeksEntry: { ...p.greeksEntry, delta: parseFloat(e.target.value) || undefined } }))} className="rounded bg-[#12161f] border border-white/15 px-2 py-1.5 text-white" />
                        <input type="number" step="any" placeholder="Γ Gamma" value={fno.greeksEntry?.gamma ?? ''} onChange={(e) => setFno((p) => ({ ...p, greeksEntry: { ...p.greeksEntry, gamma: parseFloat(e.target.value) || undefined } }))} className="rounded bg-[#12161f] border border-white/15 px-2 py-1.5 text-white" />
                        <input type="number" step="any" placeholder="Θ Theta" value={fno.greeksEntry?.theta ?? ''} onChange={(e) => setFno((p) => ({ ...p, greeksEntry: { ...p.greeksEntry, theta: parseFloat(e.target.value) || undefined } }))} className="rounded bg-[#12161f] border border-white/15 px-2 py-1.5 text-white" />
                        <input type="number" step="any" placeholder="ν Vega" value={fno.greeksEntry?.vega ?? ''} onChange={(e) => setFno((p) => ({ ...p, greeksEntry: { ...p.greeksEntry, vega: parseFloat(e.target.value) || undefined } }))} className="rounded bg-[#12161f] border border-white/15 px-2 py-1.5 text-white" />
                      </div>
                    )}
                  </div>

                  {/* Note + Voice */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] text-text-muted">Why did you take this trade?</label>
                      <button type="button" onClick={() => handleVoice('note')} className={`text-[11px] flex items-center gap-1 font-semibold ${listening === 'note' ? 'text-danger animate-pulse' : 'text-primary'}`}>
                        <Mic className="w-3 h-3" /> {listening === 'note' ? (voiceStatus === 'transcribing' ? 'Transcribing...' : 'Stop') : 'Say it'}
                      </button>
                    </div>
                    <textarea value={notes} onChange={(e) => { setNotes(e.target.value); markDirty(); }} rows={2} placeholder="Setup logic, execution notes, lessons..." className="w-full rounded-lg bg-[#12161f] border border-white/15 p-2.5 text-xs text-white" />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Live P&L Footer */}
          <div className="px-4 sm:px-6 py-3 border-t border-white/10 bg-black/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
              <div>
                <span className="text-text-muted">Gross: </span>
                <span className={calc.grossPnl >= 0 ? 'text-white font-semibold' : 'text-danger font-semibold'}>
                  {symCurrency}{calc.grossPnl.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-text-muted">Fees: </span>
                <span className="text-amber-300 font-semibold">{symCurrency}{calc.fees.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-text-muted">Net: </span>
                <span className={`font-bold text-sm ${calc.netPnl >= 0 ? 'text-primary' : 'text-danger'}`}>
                  {calc.netPnl >= 0 ? '+' : ''}{symCurrency}{calc.netPnl.toFixed(2)}
                </span>
                <span className="text-text-muted ml-1.5 text-[11px]">
                  (≈ {calc.currency === 'USD' ? `₹${calc.altInr.toFixed(0)}` : `$${calc.altInr.toFixed(2)}`})
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <button type="button" onClick={handleSafeClose} className="secondary-button px-4 py-2 text-xs active:scale-[0.97]">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="primary-button px-5 py-2 text-xs font-bold active:scale-[0.97]">
                {saving ? 'Saving...' : editTrade ? 'Update Trade' : 'Log Trade'}
              </button>
            </div>
          </div>
        </motion.form>

        {/* Discard Guard */}
        {showDiscard && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-[1200]">
            <div className="glass-card p-5 max-w-sm w-full space-y-4">
              <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                <AlertTriangle className="w-5 h-5" />
                Discard this trade?
              </div>
              <p className="text-xs text-text-secondary">You have unsaved details. Are you sure you want to close without saving?</p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowDiscard(false)} className="secondary-button px-3.5 py-2 text-xs">Keep editing</button>
                <button type="button" onClick={() => { setShowDiscard(false); onClose(); }} className="px-3.5 py-2 rounded-lg bg-danger text-white text-xs font-semibold">Discard</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AnimatePresence>
  );
};
