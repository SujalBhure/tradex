import React, { useMemo, useState } from 'react';
import { ShieldCheck, ShieldAlert, Plus, Upload, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { PRESET_SESSION_RULES, type SessionRule, type Trade } from '../../types/trading';
import { loadActiveSessionRule, loadSatOutDates, saveActiveSessionRule, toggleSatOutDate } from '../../utils/accountsStorage';
import { runLeakScan } from '../../utils/leakScanEngine';

interface SessionRuleBarProps {
  trades: Trade[];
  userId?: string | null;
  onLogTrade: () => void;
  onOpenImport: () => void;
  onOpenLeakScan: () => void;
}

export const SessionRuleBar: React.FC<SessionRuleBarProps> = ({
  trades,
  userId,
  onLogTrade,
  onOpenImport,
  onOpenLeakScan,
}) => {
  const today = new Date().toISOString().split('T')[0];
  const [activeRule, setActiveRule] = useState<SessionRule | null>(() => loadActiveSessionRule(userId));
  const [customOpen, setCustomOpen] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [satOutDates, setSatOutDates] = useState<string[]>(() => loadSatOutDates(userId));

  const leak = useMemo(() => runLeakScan(trades), [trades]);
  const isSatOutToday = satOutDates.includes(today);

  const selectRule = (text: string, isPreset: boolean) => {
    const next: SessionRule = { id: crypto.randomUUID(), text, isPreset, active: true, createdAt: new Date().toISOString() };
    setActiveRule(next);
    saveActiveSessionRule(next, userId);
    setCustomOpen(false);
    setCustomInput('');
    toast.success(`Active rule set: "${text}"`);
  };

  const handleToggleSatOut = () => {
    const updated = toggleSatOutDate(today, userId);
    setSatOutDates(updated);
    toast.success(updated.includes(today) ? 'Marked today as a patient flat day!' : 'Removed flat-day mark.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* YOUR RULE */}
      <div className="lg:col-span-7 glass-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-primary">Your Rule · Next Session</span>
            <h3 className="text-sm sm:text-base font-bold text-white mt-0.5 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
              {activeRule ? activeRule.text : 'Pick one rule to protect your next session'}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleToggleSatOut}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-all active:scale-[0.96] ${
              isSatOutToday
                ? 'bg-primary/20 border-primary text-primary'
                : 'bg-white/5 border-white/10 text-text-secondary hover:bg-white/10'
            }`}
          >
            {isSatOutToday ? '✓ Sat out today' : 'Sat out? Not trading today'}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESET_SESSION_RULES.map((preset) => {
            const active = activeRule?.text === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => selectRule(preset, true)}
                className={`px-2.5 py-1.5 rounded-full text-[11px] font-medium border flex items-center gap-1 transition-all active:scale-[0.96] ${
                  active ? 'bg-primary text-black border-primary font-bold' : 'bg-white/[0.04] border-white/10 text-text-secondary hover:text-white hover:bg-white/10'
                }`}
              >
                {active && <Check className="w-3 h-3" />}
                {preset}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setCustomOpen((v) => !v)}
            className="px-2.5 py-1.5 rounded-full text-[11px] font-semibold border border-dashed border-primary/40 text-primary hover:bg-primary/10"
          >
            + Write your own
          </button>
        </div>

        {customOpen && (
          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="One short rule for your next session..."
              className="flex-1 rounded-lg bg-[#12161f] border border-white/15 px-3 py-1.5 text-xs text-white focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={() => customInput.trim() && selectRule(customInput.trim(), false)}
              className="primary-button px-4 py-1.5 text-xs"
            >
              Save
            </button>
          </div>
        )}
      </div>

      {/* Leak Scan 10-segment compact card */}
      <div className="lg:col-span-5 glass-card p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              Leak Scan (14 checks)
            </span>
            <button type="button" onClick={onOpenLeakScan} className="text-[11px] text-primary hover:underline font-semibold">
              Open →
            </button>
          </div>
          <p className="text-sm font-bold text-white">
            {leak.readyForScan
              ? `${leak.findings.length} leak${leak.findings.length === 1 ? '' : 's'} found · Click to simulate`
              : `${leak.remainingToScan} more trade(s) to unlock scan`}
          </p>
          <div className="grid grid-cols-10 gap-1">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className={`h-2 rounded-full ${i < Math.min(10, leak.tradesInLast90Days) ? 'bg-primary' : 'bg-white/10'}`} />
            ))}
          </div>
          <span className="text-[11px] text-text-muted tabular-nums block">
            {leak.tradesInLast90Days} of 10 from the last 90 days
          </span>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={onLogTrade} className="flex-1 primary-button py-1.5 text-xs flex items-center justify-center gap-1.5 active:scale-[0.97]">
            <Plus className="w-3.5 h-3.5" />
            Log Trade
          </button>
          <button type="button" onClick={onOpenImport} className="flex-1 secondary-button py-1.5 text-xs flex items-center justify-center gap-1.5 active:scale-[0.97]">
            <Upload className="w-3.5 h-3.5" />
            Import
          </button>
        </div>
      </div>
    </div>
  );
};
