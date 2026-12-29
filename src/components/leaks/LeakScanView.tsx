import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldAlert, CheckCircle2, Plus, Upload, TrendingDown, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import type { Trade } from '../../types/trading';
import { ALL_14_LEAK_CHECKS, runLeakScan } from '../../utils/leakScanEngine';
import { loadPlanRules, togglePlanRule } from '../../utils/accountsStorage';

interface LeakScanViewProps {
  trades: Trade[];
  userId?: string | null;
  onLogTrade: () => void;
  onOpenImport: () => void;
  onPlanRulesChanged?: (rules: string[]) => void;
}

export const LeakScanView: React.FC<LeakScanViewProps> = ({
  trades,
  userId,
  onLogTrade,
  onOpenImport,
  onPlanRulesChanged,
}) => {
  const summary = useMemo(() => runLeakScan(trades), [trades]);
  const [skippedLeakIds, setSkippedLeakIds] = useState<Set<string>>(new Set());
  const [planRules, setPlanRules] = useState<string[]>(() => loadPlanRules(userId));

  const basePnl = useMemo(
    () => trades.filter((t) => !t.isSample && t.status === 'closed').reduce((s, t) => s + (t.netPnl ?? t.grossPnl ?? 0), 0),
    [trades]
  );

  const simulatedSaved = useMemo(() => {
    const skippedTradeIds = new Set<string>();
    summary.findings.forEach((f) => {
      if (skippedLeakIds.has(f.id)) f.affectedTradeIds.forEach((id) => skippedTradeIds.add(id));
    });
    return trades
      .filter((t) => skippedTradeIds.has(t.id) && (t.netPnl ?? 0) < 0)
      .reduce((s, t) => s + Math.abs(t.netPnl ?? 0), 0);
  }, [skippedLeakIds, summary.findings, trades]);

  const handleToggleRule = (ruleText: string) => {
    const next = togglePlanRule(ruleText, userId);
    setPlanRules(next);
    onPlanRulesChanged?.(next);
    toast.success(next.includes(ruleText) ? 'Added rule to your plan!' : 'Removed rule from plan');
  };

  const progressSegments = 10;
  const filledSegments = Math.min(progressSegments, summary.tradesInLast90Days);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header Progress Card */}
      <div className="glass-card p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-primary" />
            <span className="text-xs font-mono uppercase tracking-widest text-primary">14-Check Behavioral Leak Scan</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            {summary.readyForScan
              ? `${summary.findings.length} leak${summary.findings.length === 1 ? '' : 's'} detected across ${summary.tradesInLast90Days} trades.`
              : `${summary.remainingToScan} more trade${summary.remainingToScan === 1 ? '' : 's'} to unlock your full leak scan.`}
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary">
            {summary.readyForScan
              ? 'Toggle "Skip these trades" on any leak to simulate how much capital your worst habits actually cost.'
              : 'One trade can be luck. 10 real trades in the last 90 days reveal your repeatable behavioral leaks (sample trades excluded).'}
          </p>

          {/* 10-segment mint progress bar */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-10 gap-1.5">
              {Array.from({ length: progressSegments }).map((_, idx) => (
                <div
                  key={idx}
                  className={`h-2.5 rounded-full transition-all ${
                    idx < filledSegments ? 'bg-primary shadow-[0_0_8px_rgba(0,255,136,0.35)]' : 'bg-white/10'
                  }`}
                />
              ))}
            </div>
            <div className="flex justify-between text-[11px] text-text-muted tabular-nums">
              <span>{summary.tradesInLast90Days} of 10 from the last 90 days</span>
              <span>Monthly report: {summary.tradesInLast90Days}/30</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button type="button" onClick={onLogTrade} className="primary-button px-4 py-2 text-xs flex items-center gap-2 active:scale-[0.97]">
              <Plus className="w-4 h-4" />
              Log a trade
            </button>
            <button type="button" onClick={onOpenImport} className="secondary-button px-4 py-2 text-xs flex items-center gap-2 active:scale-[0.97]">
              <Upload className="w-4 h-4" />
              Import tradebook
            </button>
          </div>
        </div>

        {/* Right panel: all 14 checks (unclipped) */}
        <div className="lg:col-span-5 rounded-xl bg-[#0A0D13] border border-white/[0.07] p-4 space-y-2.5">
          <div className="text-xs font-semibold text-text-primary">What it checks (14 behavioral rules)</div>
          <ul className="space-y-1.5 text-xs text-text-secondary">
            {ALL_14_LEAK_CHECKS.map((check) => (
              <li key={check} className="flex items-start gap-2">
                <CheckCircle2 className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${summary.readyForScan ? 'text-[#34D399]' : 'text-white/25'}`} />
                <span>{check}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Interactive Simulator Banner */}
      {skippedLeakIds.size > 0 && (
        <div className="glass-card p-4 border-primary/40 bg-primary/[0.06] flex flex-wrap items-center justify-between gap-3 tabular-nums">
          <div className="text-xs sm:text-sm text-white">
            Skipping <strong>{skippedLeakIds.size}</strong> leak habit(s) transforms your P&L from{' '}
            <span className={basePnl >= 0 ? 'text-primary font-bold' : 'text-danger font-bold'}>{basePnl.toFixed(2)}</span>{' '}
            →{' '}
            <span className="text-primary font-extrabold">{(basePnl + simulatedSaved).toFixed(2)}</span>
          </div>
          <span className="px-3 py-1 rounded-full bg-primary text-black text-xs font-extrabold">
            +{simulatedSaved.toFixed(2)} saved
          </span>
        </div>
      )}

      {/* Findings Grid */}
      {summary.readyForScan && summary.findings.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {summary.findings.map((f, idx) => {
            const isSkipped = skippedLeakIds.has(f.id);
            const isInPlan = planRules.includes(f.shortRule);
            return (
              <div
                key={f.id}
                className={`glass-card p-5 space-y-4 transition-all ${
                  isSkipped ? 'border-primary/50 ring-1 ring-primary/20' : f.severity === 'critical' ? 'border-danger/40' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-wider">
                      <span className="text-text-muted">Leak {idx + 1}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          f.severity === 'critical'
                            ? 'bg-danger/20 text-danger'
                            : f.severity === 'warning'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-cyan-500/20 text-cyan-300'
                        }`}
                      >
                        {f.severity}
                      </span>
                      <span className="text-text-muted">n={f.affectedCount}/{f.sampleSize}</span>
                    </div>
                    <h3 className="text-base font-bold text-white">{f.title}</h3>
                    <p className="text-xs text-text-secondary">{f.description}</p>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className={`text-base font-extrabold flex items-center justify-end gap-1 ${f.costImpact < 0 ? 'text-danger' : 'text-primary'}`}>
                      {f.costImpact < 0 && <TrendingDown className="w-4 h-4" />}
                      {f.costImpact >= 0 ? '+' : ''}{f.costImpact.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-text-muted">net impact</div>
                  </div>
                </div>

                {/* Mini visual bar chart of affected trades */}
                <div className="flex items-end gap-1 h-10 bg-black/40 border border-white/5 rounded-lg p-2">
                  {f.affectedTradeIds.slice(0, 18).map((tid, i) => {
                    const tr = trades.find((t) => t.id === tid);
                    const val = tr?.netPnl ?? tr?.grossPnl ?? 0;
                    return (
                      <div
                        key={tid + i}
                        title={`${tr?.symbol}: ${val.toFixed(2)}`}
                        className={`flex-1 rounded-sm transition-all ${
                          isSkipped ? 'bg-white/15 h-2' : val < 0 ? 'bg-danger' : 'bg-primary'
                        }`}
                        style={{ height: isSkipped ? '20%' : `${Math.max(25, Math.min(100, Math.abs(val) * 0.8 + 25))}%` }}
                      />
                    );
                  })}
                </div>

                {/* Win rate split */}
                <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                  <div className="rounded-lg bg-danger/10 border border-danger/20 p-2.5">
                    <div className="text-[10px] text-text-muted">With this habit</div>
                    <div className="text-lg font-extrabold text-danger">{f.affectedWinRate.toFixed(0)}% WR</div>
                  </div>
                  <div className="rounded-lg bg-primary/10 border border-primary/20 p-2.5">
                    <div className="text-[10px] text-text-muted">Other trades</div>
                    <div className="text-lg font-extrabold text-primary">{f.otherWinRate.toFixed(0)}% WR</div>
                  </div>
                </div>

                <div className="text-xs text-text-secondary bg-white/[0.03] border border-white/5 rounded-lg px-3 py-2">
                  <span className="text-text-muted">Rule: </span>
                  <strong className="text-white">{f.shortRule}</strong>
                </div>

                <div className="flex flex-wrap gap-2">
                  {f.savedIfSkipped > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSkippedLeakIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(f.id)) next.delete(f.id);
                          else next.add(f.id);
                          return next;
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all active:scale-[0.97] ${
                        isSkipped ? 'bg-white/10 border-white/30 text-white' : 'bg-danger/15 border-danger/30 text-danger hover:bg-danger/25'
                      }`}
                    >
                      {isSkipped ? `Undo skip (${f.affectedCount})` : `Skip these ${f.affectedCount} trades`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleRule(f.shortRule)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all active:scale-[0.97] ${
                      isInPlan ? 'bg-primary/20 border-primary text-primary' : 'bg-white/5 border-white/10 text-white hover:bg-white/10'
                    }`}
                  >
                    {isInPlan && <Check className="w-3.5 h-3.5" />}
                    {isInPlan ? 'Added to your plan' : 'Add it to your plan'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Monthly Leak Report */}
      <div className="glass-card p-5 space-y-3">
        <span className="text-xs font-mono uppercase tracking-wider text-amber-300">Monthly Leak Report (30-trade threshold)</span>
        {summary.readyForMonthlyReport ? (
          <div className="space-y-2 text-xs text-text-secondary">
            <p className="text-white font-bold">Unlocked — {summary.tradesInLast90Days} trades analyzed</p>
            <p>Top leak cost this window: <strong className="text-danger">{summary.totalLeakCost.toFixed(2)}</strong></p>
            <p>Active plan rules enforcing recovery: <strong className="text-primary">{planRules.length}</strong></p>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-text-secondary">
              {summary.tradesInLast90Days} of 30 trades logged in the last 90 days ({summary.remainingToMonthly} remaining).
            </p>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, (summary.tradesInLast90Days / 30) * 100)}%` }} />
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
