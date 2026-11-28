import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { CheckSquare, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';
import { getDailyChecklist, getFormattedTodayDate } from '../../utils/dailyChecklistStorage';
import { calculateChecklistStats } from '../../types/checklist';

interface DailyChecklistBannerProps {
  userId?: string;
  onOpenChecklist: () => void;
}

export const DailyChecklistBanner: React.FC<DailyChecklistBannerProps> = ({
  userId,
  onOpenChecklist,
}) => {
  const today = getFormattedTodayDate();
  const checklist = useMemo(() => getDailyChecklist(today, userId), [today, userId]);
  const stats = useMemo(() => calculateChecklistStats(checklist), [checklist]);

  const isComplete = stats.percentage === 100;

  return (
    <motion.div
      whileHover={{ y: -1 }}
      transition={{ duration: 0.2 }}
      onClick={onOpenChecklist}
      className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#0c121e]/90 via-[#0d1624]/90 to-[#0c121e]/90 border border-white/10 hover:border-primary/40 shadow-xl backdrop-blur-xl cursor-pointer select-none transition-all group"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        {/* Left: Icon and Title */}
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-all ${
              isComplete
                ? 'bg-primary/15 border-primary/40 text-primary shadow-sm shadow-primary/20'
                : 'bg-cyan-500/10 border-cyan-500/25 text-cyan-400'
            }`}
          >
            {isComplete ? <CheckCircle2 className="w-5 h-5" /> : <CheckSquare className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-base font-bold text-white group-hover:text-primary transition-colors">
                Daily Trading Analysis Checklist
              </span>
              <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-full bg-white/10 text-text-secondary border border-white/10">
                Today
              </span>
            </div>
            <p className="text-xs text-text-muted mt-0.5">
              Multi-Timeframe Structure • Fib & FRVP • Market Bias • CMM Zones • Confirmations
            </p>
          </div>
        </div>

        {/* Right: Progress bar & Action */}
        <div className="flex items-center gap-4 self-end sm:self-center shrink-0">
          <div className="text-right">
            <div className="flex items-center gap-2 justify-end">
              <span className="text-xs text-text-muted">
                {stats.completedSectionsCount}/5 Sections
              </span>
              <span className="text-xs font-mono font-bold text-primary">
                {stats.percentage}%
              </span>
            </div>
            <div className="w-28 sm:w-36 h-2 bg-black/60 rounded-full overflow-hidden border border-white/5 mt-1">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-cyan-400 transition-all duration-300"
                style={{ width: `${stats.percentage}%` }}
              />
            </div>
          </div>

          <div className="w-8 h-8 rounded-lg bg-white/5 group-hover:bg-primary group-hover:text-black text-text-secondary flex items-center justify-center transition-all">
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>
      </div>
    </motion.div>
  );
};
