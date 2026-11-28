import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Calendar,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  TrendingUp,
  Layers,
  Activity,
  Zap,
  Sparkles,
  Clock,
  FileText,
  Copy,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { GlassCard } from '../ui/GlassCard';
import {
  DailyChecklistData,
  FIB_FRVP_TIMEFRAME_OPTIONS,
  FibFrvpTimeframe,
  calculateChecklistStats,
} from '../../types/checklist';
import {
  getDailyChecklist,
  saveDailyChecklist,
  resetDailyChecklist,
  getFormattedTodayDate,
} from '../../utils/dailyChecklistStorage';
import { ResetChecklistModal } from '../modals/ResetChecklistModal';

interface DailyChecklistViewProps {
  userId?: string;
  initialDate?: string;
}

const MARKET_STRUCTURE_TIMEFRAMES = [
  { key: 'monthly', label: 'Monthly', badge: '1M', desc: 'Macro order flow & major swing pivots' },
  { key: 'weekly', label: 'Weekly', badge: '1W', desc: 'Intermediate swing highs & swing lows' },
  { key: 'daily', label: 'Daily', badge: '1D', desc: 'Key trend bias, BOS & daily CHoCH' },
  { key: 'fourHour', label: '4H', badge: '4H', desc: 'Intraday swing range & structural breaks' },
  { key: 'oneHour', label: '1H', badge: '1H', desc: 'Execution timeframe market structure' },
  { key: 'fifteenMin', label: '15M', badge: '15M', desc: 'Micro shift, liquidity sweeps & entry BOS' },
] as const;

export const DailyChecklistView: React.FC<DailyChecklistViewProps> = ({
  userId,
  initialDate,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(
    initialDate || getFormattedTodayDate()
  );
  const [checklist, setChecklist] = useState<DailyChecklistData>(() =>
    getDailyChecklist(initialDate || getFormattedTodayDate(), userId)
  );
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  // Debounce ref for free-text bias
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync state whenever selected date or userId changes
  useEffect(() => {
    const loaded = getDailyChecklist(selectedDate, userId);
    setChecklist(loaded);
  }, [selectedDate, userId]);

  // Save changes to storage & cloud
  const persistChanges = useCallback(
    (updated: DailyChecklistData) => {
      setChecklist(updated);
      setSaveStatus('saving');
      saveDailyChecklist(updated, userId);
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        setSaveStatus('saved');
      }, 350);
    },
    [userId]
  );

  // Stats calculation
  const stats = useMemo(() => calculateChecklistStats(checklist), [checklist]);

  // Date Navigation handlers
  const handlePrevDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handleJumpToToday = () => {
    setSelectedDate(getFormattedTodayDate());
  };

  const isToday = selectedDate === getFormattedTodayDate();

  const formattedDateTitle = useMemo(() => {
    try {
      const parts = selectedDate.split('-');
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return selectedDate;
    }
  }, [selectedDate]);

  // SECTION 1: Toggle Market Structure checkbox
  const handleToggleMarketStructure = (key: keyof DailyChecklistData['marketStructure']) => {
    const updated: DailyChecklistData = {
      ...checklist,
      marketStructure: {
        ...checklist.marketStructure,
        [key]: !checklist.marketStructure[key],
      },
    };
    persistChanges(updated);
  };

  // SECTION 2: Toggle Fib & FRVP timeframe chip
  const handleToggleFibTimeframe = (tf: FibFrvpTimeframe) => {
    const current = checklist.fibFrvpTimeframes || [];
    const exists = current.includes(tf);
    const updatedList = exists ? current.filter((item) => item !== tf) : [...current, tf];

    const updated: DailyChecklistData = {
      ...checklist,
      fibFrvpTimeframes: updatedList,
    };
    persistChanges(updated);
  };

  // SECTION 3: Update Market Bias free-text
  const handleMarketBiasChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    const updated: DailyChecklistData = {
      ...checklist,
      marketBias: text,
    };
    persistChanges(updated);
  };

  // SECTION 4: Toggle CMM Indicator checkbox
  const handleToggleCmm = () => {
    const updated: DailyChecklistData = {
      ...checklist,
      cmmZonesMarked: !checklist.cmmZonesMarked,
    };
    persistChanges(updated);
  };

  // SECTION 5A: Toggle Price Action confirmation
  const handleTogglePriceAction = (key: keyof DailyChecklistData['entryConfirmation']['priceAction']) => {
    const updated: DailyChecklistData = {
      ...checklist,
      entryConfirmation: {
        ...checklist.entryConfirmation,
        priceAction: {
          ...checklist.entryConfirmation.priceAction,
          [key]: !checklist.entryConfirmation.priceAction[key],
        },
      },
    };
    persistChanges(updated);
  };

  // SECTION 5B: Toggle Indicator / Liquidity confirmation
  const handleToggleIndicator = (key: keyof DailyChecklistData['entryConfirmation']['indicatorLiquidity']) => {
    const updated: DailyChecklistData = {
      ...checklist,
      entryConfirmation: {
        ...checklist.entryConfirmation,
        indicatorLiquidity: {
          ...checklist.entryConfirmation.indicatorLiquidity,
          [key]: !checklist.entryConfirmation.indicatorLiquidity[key],
        },
      },
    };
    persistChanges(updated);
  };

  // Reset checklist for this date
  const handleConfirmReset = () => {
    const fresh = resetDailyChecklist(selectedDate, userId);
    setChecklist(fresh);
    toast.success(`Checklist for ${selectedDate} has been reset.`);
  };

  // Copy analysis summary to clipboard
  const handleCopySummary = () => {
    const msChecked = Object.entries(checklist.marketStructure)
      .filter(([_, v]) => v)
      .map(([k]) => {
        const found = MARKET_STRUCTURE_TIMEFRAMES.find((tf) => tf.key === k);
        return found ? found.label : k;
      })
      .join(', ');

    const fibTfs = (checklist.fibFrvpTimeframes || []).join(', ');

    const paChecked = Object.entries(checklist.entryConfirmation.priceAction)
      .filter(([_, v]) => v)
      .map(([k]) => (k === 'pinBar' ? 'Pin Bar' : k === 'engulfingCandle' ? 'Engulfing Candle' : 'Inside Bar'))
      .join(', ');

    const ilChecked = Object.entries(checklist.entryConfirmation.indicatorLiquidity)
      .filter(([_, v]) => v)
      .map(([k]) => (k === 'vmcSignal' ? 'VMC Signal' : 'SFP'))
      .join(', ');

    const summary = [
      `📋 TRADEX DAILY TRADING ANALYSIS CHECKLIST (${selectedDate})`,
      `Progress: ${stats.percentage}% (${stats.completedSectionsCount}/5 sections)`,
      ``,
      `1. Market Structure: ${msChecked || 'None checked'}`,
      `2. Fib & FRVP Timeframes: ${fibTfs || 'None marked'}`,
      `3. Market Bias: ${checklist.marketBias.trim() || 'No bias written'}`,
      `4. CMM Indicator & Zones: ${checklist.cmmZonesMarked ? '✅ Active & Marked' : '❌ Not marked'}`,
      `5. Entry Confirmations:`,
      `   • Price Action: ${paChecked || 'None'}`,
      `   • Indicator / Liquidity: ${ilChecked || 'None'}`,
    ].join('\n');

    navigator.clipboard.writeText(summary);
    toast.success('Checklist analysis summary copied to clipboard!');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 max-w-5xl mx-auto pb-12"
    >
      {/* ========================================================================= */}
      {/* HEADER & DATE NAVIGATION CONTROLS */}
      {/* ========================================================================= */}
      <div className="bg-[#0c0f16]/90 border border-white/10 rounded-2xl p-4 sm:p-5 shadow-2xl backdrop-blur-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Title & Badge */}
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-sm shadow-primary/10">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                  Daily Trading Analysis Checklist
                </h1>
                <p className="text-xs sm:text-sm text-text-muted">
                  Systematic pre-market preparation, structural bias & confirmation protocol
                </p>
              </div>
            </div>
          </div>

          {/* Action buttons: Reset & Copy */}
          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            <button
              type="button"
              onClick={handleCopySummary}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-text-secondary hover:text-white flex items-center gap-1.5 transition-all shadow-sm"
              title="Copy analysis summary to clipboard"
            >
              <Copy className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Copy Summary</span>
            </button>
            <button
              type="button"
              onClick={() => setIsResetModalOpen(true)}
              className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-xs font-semibold text-rose-400 hover:text-rose-300 flex items-center gap-1.5 transition-all shadow-sm"
              title="Reset checklist for this date"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Date Selector Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/5">
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={handlePrevDay}
              className="p-2 rounded-lg bg-black/40 hover:bg-white/10 border border-white/10 text-text-secondary hover:text-white transition-colors"
              title="Previous Day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Native calendar date picker wrapper */}
            <div className="relative flex items-center bg-black/50 border border-white/10 rounded-xl px-3 py-1.5 gap-2 hover:border-primary/40 transition-colors">
              <Calendar className="w-4 h-4 text-primary shrink-0" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="bg-transparent text-sm font-semibold text-white focus:outline-none cursor-pointer"
              />
              <span className="hidden md:inline text-xs text-text-muted border-l border-white/10 pl-2">
                {formattedDateTitle}
              </span>
            </div>

            <button
              type="button"
              onClick={handleNextDay}
              className="p-2 rounded-lg bg-black/40 hover:bg-white/10 border border-white/10 text-text-secondary hover:text-white transition-colors"
              title="Next Day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {!isToday && (
              <button
                type="button"
                onClick={handleJumpToToday}
                className="px-2.5 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/25 text-xs font-bold text-primary transition-colors ml-1"
              >
                Today
              </button>
            )}
          </div>

          {/* Save Status & Section count */}
          <div className="flex items-center gap-3 text-xs text-text-muted">
            <span className="flex items-center gap-1.5 font-medium">
              <span
                className={`w-2 h-2 rounded-full ${
                  saveStatus === 'saved' ? 'bg-primary' : 'bg-amber-400 animate-ping'
                }`}
              />
              {saveStatus === 'saved' ? 'Changes Saved' : 'Saving...'}
            </span>
            <span className="hidden sm:inline">•</span>
            <span className="font-semibold text-white">
              {stats.completedSectionsCount} of 5 Sections Ready
            </span>
          </div>
        </div>

        {/* Completion Progress Bar */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-text-secondary">Checklist Completion</span>
            <span className="font-extrabold text-primary font-mono text-sm">
              {stats.percentage}%
            </span>
          </div>
          <div className="w-full h-2.5 bg-black/60 rounded-full overflow-hidden border border-white/5 p-0.5">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-primary via-emerald-400 to-cyan-400 shadow-sm shadow-primary/30"
              initial={{ width: 0 }}
              animate={{ width: `${stats.percentage}%` }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SECTION 1 — Multi-Timeframe Market Structure */}
      {/* ========================================================================= */}
      <GlassCard className="space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-white/5 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-primary uppercase tracking-wider">
                Section 1
              </span>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Multi-Timeframe Market Structure
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-text-muted mt-1">
              Identify market direction using swing highs, swing lows, BOS and CHoCH.
            </p>
          </div>
          <div className="shrink-0">
            {stats.sectionStatus.marketStructure ? (
              <span className="text-xs font-semibold text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-full flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Checked
              </span>
            ) : (
              <span className="text-xs text-text-muted bg-white/5 px-2.5 py-1 rounded-full">
                Pending
              </span>
            )}
          </div>
        </div>

        {/* Checkboxes Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          {MARKET_STRUCTURE_TIMEFRAMES.map((item) => {
            const isChecked = checklist.marketStructure[item.key as keyof DailyChecklistData['marketStructure']];
            return (
              <motion.div
                key={item.key}
                whileTap={{ scale: 0.98 }}
                onClick={() =>
                  handleToggleMarketStructure(item.key as keyof DailyChecklistData['marketStructure'])
                }
                className={`p-3 sm:p-3.5 rounded-xl border cursor-pointer select-none transition-all flex items-start gap-3 ${
                  isChecked
                    ? 'bg-primary/10 border-primary/40 shadow-sm shadow-primary/10'
                    : 'bg-black/30 border-white/10 hover:border-white/20 hover:bg-white/5'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border transition-all ${
                    isChecked
                      ? 'bg-primary border-primary text-black'
                      : 'border-white/20 bg-black/40'
                  }`}
                >
                  {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sm font-bold text-white truncate">
                      {item.label}
                    </span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                        isChecked ? 'bg-primary/20 text-primary' : 'bg-white/10 text-text-muted'
                      }`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-text-muted line-clamp-1 mt-0.5">
                    {item.desc}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </GlassCard>

      {/* ========================================================================= */}
      {/* SECTION 2 — Mark Fib and FRVP Swing-to-Swing Across All Timeframes */}
      {/* ========================================================================= */}
      <GlassCard className="space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-white/5 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 uppercase tracking-wider">
                Section 2
              </span>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Mark Fib and FRVP Swing-to-Swing Across All Timeframes
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-text-muted mt-1">
              Select the timeframes on which Fib and FRVP analysis has been completed.
            </p>
          </div>
          <div className="shrink-0">
            {stats.sectionStatus.fibFrvp ? (
              <span className="text-xs font-semibold text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1 rounded-full flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> {(checklist.fibFrvpTimeframes || []).length} Active
              </span>
            ) : (
              <span className="text-xs text-text-muted bg-white/5 px-2.5 py-1 rounded-full">
                None Selected
              </span>
            )}
          </div>
        </div>

        {/* Selectable Timeframe Chips */}
        <div className="flex flex-wrap gap-2 sm:gap-2.5">
          {FIB_FRVP_TIMEFRAME_OPTIONS.map((tf) => {
            const isSelected = (checklist.fibFrvpTimeframes || []).includes(tf);
            return (
              <motion.button
                key={tf}
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => handleToggleFibTimeframe(tf)}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 border select-none ${
                  isSelected
                    ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-md shadow-cyan-500/20'
                    : 'bg-black/30 border-white/10 text-text-secondary hover:text-white hover:border-white/25 hover:bg-white/5'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isSelected ? 'bg-cyan-400 shadow-sm shadow-cyan-400' : 'bg-white/20'
                  }`}
                />
                <span>{tf}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-cyan-400 stroke-[2.5]" />}
              </motion.button>
            );
          })}
        </div>
      </GlassCard>

      {/* ========================================================================= */}
      {/* SECTION 3 — Establish Market Bias */}
      {/* ========================================================================= */}
      <GlassCard className="space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-white/5 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 uppercase tracking-wider">
                Section 3
              </span>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Establish Market Bias
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-text-muted mt-1">
              Write your free-form directional bias, structural narrative, and key scenario analysis.
            </p>
          </div>
          <div className="shrink-0">
            {stats.sectionStatus.marketBias ? (
              <span className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Established
              </span>
            ) : (
              <span className="text-xs text-text-muted bg-white/5 px-2.5 py-1 rounded-full">
                Empty
              </span>
            )}
          </div>
        </div>

        {/* Free-text area */}
        <div className="space-y-2">
          <textarea
            value={checklist.marketBias || ''}
            onChange={handleMarketBiasChange}
            rows={5}
            placeholder="e.g. Higher-timeframe market structure remains firmly bullish above the 4H swing low at $62,400. Asian session swept internal liquidity into the 15m FVG. Looking for long entries on 5m market structure break. Bearish invalidation triggers on a 4H candle close below $61,800..."
            className="w-full p-4 bg-black/40 border border-white/10 rounded-xl focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary text-text-primary text-sm leading-relaxed placeholder:text-text-muted/60 resize-y transition-all"
          />
          <div className="flex items-center justify-between text-[11px] text-text-muted px-1">
            <span>Free-text analysis auto-saves as you type.</span>
            <span>{(checklist.marketBias || '').trim().length} characters</span>
          </div>
        </div>
      </GlassCard>

      {/* ========================================================================= */}
      {/* SECTION 4 — Turn On CMM Indicator and Mark Zones */}
      {/* ========================================================================= */}
      <GlassCard className="space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-white/5 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/20 text-purple-400 uppercase tracking-wider">
                Section 4
              </span>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Turn On CMM Indicator and Mark Zones
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-text-muted mt-1">
              Verify CMM indicator activation and mark key order blocks / reaction zones.
            </p>
          </div>
          <div className="shrink-0">
            {stats.sectionStatus.cmmZones ? (
              <span className="text-xs font-semibold text-purple-400 bg-purple-500/10 border border-purple-500/20 px-2.5 py-1 rounded-full flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Marked
              </span>
            ) : (
              <span className="text-xs text-text-muted bg-white/5 px-2.5 py-1 rounded-full">
                Pending
              </span>
            )}
          </div>
        </div>

        {/* Single CMM Checkbox Tile */}
        <motion.div
          whileTap={{ scale: 0.99 }}
          onClick={handleToggleCmm}
          className={`p-4 rounded-xl border cursor-pointer select-none transition-all flex items-center gap-3.5 ${
            checklist.cmmZonesMarked
              ? 'bg-purple-500/15 border-purple-500/40 shadow-sm shadow-purple-500/15'
              : 'bg-black/30 border-white/10 hover:border-white/20 hover:bg-white/5'
          }`}
        >
          <div
            className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border transition-all ${
              checklist.cmmZonesMarked
                ? 'bg-purple-500 border-purple-400 text-white shadow-sm'
                : 'border-white/20 bg-black/40'
            }`}
          >
            {checklist.cmmZonesMarked && <Check className="w-4 h-4 stroke-[3]" />}
          </div>
          <div className="flex-1">
            <span className="text-sm sm:text-base font-bold text-white">
              CMM turned on and zones marked.
            </span>
            <p className="text-xs text-text-muted mt-0.5">
              Confirm indicator is active on chart and major supply / demand reaction boundaries are plotted.
            </p>
          </div>
        </motion.div>
      </GlassCard>

      {/* ========================================================================= */}
      {/* SECTION 5 — Entry Confirmation */}
      {/* ========================================================================= */}
      <GlassCard className="space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-white/5 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-400 uppercase tracking-wider">
                Section 5
              </span>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Entry Confirmation
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-text-muted mt-1">
              Validate trigger criteria across Price Action and Indicator / Liquidity setups.
            </p>
          </div>
          <div className="shrink-0">
            {stats.sectionStatus.entryConfirmation ? (
              <span className="text-xs font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Ready
              </span>
            ) : (
              <span className="text-xs text-text-muted bg-white/5 px-2.5 py-1 rounded-full">
                Pending
              </span>
            )}
          </div>
        </div>

        {/* Category A & Category B Columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* CATEGORY A: Price Action */}
          <div className="bg-black/30 border border-white/10 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">A. Price Action</h3>
            </div>

            <div className="space-y-2">
              {[
                { key: 'pinBar', label: 'Pin Bar', desc: 'Rejection wick showing strong aggressive absorption' },
                { key: 'engulfingCandle', label: 'Engulfing Candle', desc: 'Full body takeover indicating directional control' },
                { key: 'insideBar', label: 'Inside Bar', desc: 'Compression preceding high-momentum breakout' },
              ].map((item) => {
                const isChecked =
                  checklist.entryConfirmation.priceAction[
                    item.key as keyof DailyChecklistData['entryConfirmation']['priceAction']
                  ];
                return (
                  <motion.div
                    key={item.key}
                    whileTap={{ scale: 0.98 }}
                    onClick={() =>
                      handleTogglePriceAction(
                        item.key as keyof DailyChecklistData['entryConfirmation']['priceAction']
                      )
                    }
                    className={`p-3 rounded-lg border cursor-pointer select-none transition-all flex items-start gap-3 ${
                      isChecked
                        ? 'bg-emerald-500/15 border-emerald-500/40 shadow-sm shadow-emerald-500/10'
                        : 'bg-black/40 border-white/5 hover:border-white/15'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center border transition-all ${
                        isChecked
                          ? 'bg-emerald-400 border-emerald-400 text-black'
                          : 'border-white/20 bg-black/40'
                      }`}
                    >
                      {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm font-semibold text-white block">
                        {item.label}
                      </span>
                      <span className="text-[11px] text-text-muted">{item.desc}</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* CATEGORY B: Indicator / Liquidity-Based */}
          <div className="bg-black/30 border border-white/10 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-white">B. Indicator / Liquidity-Based</h3>
            </div>

            <div className="space-y-2">
              {[
                {
                  key: 'vmcSignal',
                  label: 'VMC Signal',
                  desc: 'Volume / Momentum cipher confirmation signal',
                },
                {
                  key: 'sfp',
                  label: 'SFP (Swing Failure Pattern)',
                  desc: 'Key swing high / low liquidity sweep followed by immediate close back inside',
                },
              ].map((item) => {
                const isChecked =
                  checklist.entryConfirmation.indicatorLiquidity[
                    item.key as keyof DailyChecklistData['entryConfirmation']['indicatorLiquidity']
                  ];
                return (
                  <motion.div
                    key={item.key}
                    whileTap={{ scale: 0.98 }}
                    onClick={() =>
                      handleToggleIndicator(
                        item.key as keyof DailyChecklistData['entryConfirmation']['indicatorLiquidity']
                      )
                    }
                    className={`p-3 rounded-lg border cursor-pointer select-none transition-all flex items-start gap-3 ${
                      isChecked
                        ? 'bg-cyan-500/15 border-cyan-500/40 shadow-sm shadow-cyan-500/10'
                        : 'bg-black/40 border-white/5 hover:border-white/15'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center border transition-all ${
                        isChecked
                          ? 'bg-cyan-400 border-cyan-400 text-black'
                          : 'border-white/20 bg-black/40'
                      }`}
                    >
                      {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm font-semibold text-white block">
                        {item.label}
                      </span>
                      <span className="text-[11px] text-text-muted">{item.desc}</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Reset Confirmation Dialog */}
      <ResetChecklistModal
        isOpen={isResetModalOpen}
        date={selectedDate}
        onClose={() => setIsResetModalOpen(false)}
        onConfirmReset={handleConfirmReset}
      />
    </motion.div>
  );
};
