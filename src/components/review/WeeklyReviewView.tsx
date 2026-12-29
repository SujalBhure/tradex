import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Award, CalendarCheck } from 'lucide-react';
import type { Trade } from '../../types/trading';
import { loadDailyPlans, loadSatOutDates } from '../../utils/accountsStorage';
import { buildWeeklyProcessDigest } from '../../utils/leakScanEngine';

interface WeeklyReviewViewProps {
  trades: Trade[];
  userId?: string | null;
  onGoToPlan: () => void;
}

const getMonday = (d: Date) => {
  const copy = new Date(d);
  const day = copy.getDay();
  const diff = copy.getDate() - day + (day === 0 ? -6 : 1);
  copy.setDate(diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

export const WeeklyReviewView: React.FC<WeeklyReviewViewProps> = ({ trades, userId, onGoToPlan }) => {
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
  const [activeIndex, setActiveIndex] = useState(0);

  const plans = useMemo(() => loadDailyPlans(userId), [userId]);
  const satOutDates = useMemo(() => loadSatOutDates(userId), [userId]);

  const digest = useMemo(
    () => buildWeeklyProcessDigest(trades, plans, satOutDates, weekStart),
    [trades, plans, satOutDates, weekStart]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setActiveIndex((i) => Math.min(digest.cards.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setActiveIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [digest.cards.length]);

  const card = digest.cards[activeIndex];

  const shiftWeek = (deltaWeeks: number) => {
    const next = new Date(weekStart);
    next.setDate(next.getDate() + deltaWeeks * 7);
    setWeekStart(next);
    setActiveIndex(0);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center">
            <Award className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Weekly Process Digest</h2>
            <p className="text-xs text-text-muted">7-card discipline review — no card scores your P&L.</p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-xl p-1">
          <button type="button" onClick={() => shiftWeek(-1)} className="p-1.5 rounded-lg hover:bg-white/10 text-text-secondary">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono font-semibold text-white px-2">{digest.rangeLabel}</span>
          <button type="button" onClick={() => shiftWeek(1)} className="p-1.5 rounded-lg hover:bg-white/10 text-text-secondary">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Desktop Chapter Sidebar */}
        <div className="lg:col-span-4 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1">
          {digest.cards.map((c, idx) => (
            <button
              key={c.index}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`shrink-0 lg:w-full text-left px-3.5 py-2.5 rounded-xl border transition-all flex items-center gap-3 active:scale-[0.98] ${
                idx === activeIndex
                  ? 'bg-primary/15 border-primary/40 text-white'
                  : 'bg-background-card border-white/5 text-text-secondary hover:bg-white/5'
              }`}
            >
              <span className={`text-xs font-mono font-bold ${idx === activeIndex ? 'text-primary' : 'text-text-muted'}`}>
                {c.index}
              </span>
              <span className="text-xs font-semibold whitespace-nowrap">{c.title}</span>
            </button>
          ))}
        </div>

        {/* Active Story Card */}
        <div className="lg:col-span-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${digest.rangeLabel}-${card.index}`}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="glass-card p-6 sm:p-8 min-h-[340px] flex flex-col justify-between space-y-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-widest text-primary">
                    Card {card.index} / 07 · {card.title}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-mono text-text-muted">
                    PROCESS ONLY
                  </span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">{card.headline}</h3>
                <p className="text-sm text-text-secondary">{card.subtext}</p>

                <div className="inline-flex flex-col px-4 py-3 rounded-xl bg-black/50 border border-primary/25">
                  <span className="text-[10px] uppercase tracking-wider text-text-muted">{card.metricLabel}</span>
                  <span className="text-2xl font-extrabold text-primary tabular-nums">{card.metricValue}</span>
                </div>

                {card.bullets.length > 0 && (
                  <ul className="space-y-1.5 text-xs sm:text-sm text-text-secondary">
                    {card.bullets.map((b, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={activeIndex === 0}
                    onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                    className="secondary-button px-4 py-2 text-xs disabled:opacity-40"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={activeIndex === digest.cards.length - 1}
                    onClick={() => setActiveIndex((i) => Math.min(digest.cards.length - 1, i + 1))}
                    className="primary-button px-4 py-2 text-xs disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>

                {activeIndex === digest.cards.length - 1 && (
                  <button
                    type="button"
                    onClick={onGoToPlan}
                    className="px-4 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <CalendarCheck className="w-4 h-4" />
                    Write tomorrow’s plan
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
};
