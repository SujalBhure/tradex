import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarCheck, Mic, Sparkles, ChevronLeft, ChevronRight, CheckCircle2, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import type { DailyPlan, TradingSetup } from '../../types/trading';
import { loadDailyPlans, saveDailyPlan } from '../../utils/accountsStorage';
import { startSmartVoiceDictation, type VoiceSessionController } from '../../utils/voiceInput';

interface DailyPlanViewProps {
  userId?: string | null;
  setups: TradingSetup[];
  planRules: string[];
}

const shiftDate = (isoDate: string, delta: number) => {
  const d = new Date(isoDate + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().split('T')[0];
};

export const DailyPlanView: React.FC<DailyPlanViewProps> = ({ userId, setups, planRules }) => {
  const today = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(today);
  const [plans, setPlans] = useState<DailyPlan[]>(() => loadDailyPlans(userId));

  const current = plans.find((p) => p.date === date);
  const [planText, setPlanText] = useState(current?.planText || '');
  const [keySetups, setKeySetups] = useState<string[]>(current?.keySetups || []);
  const [setupInput, setSetupInput] = useState('');
  const [conviction, setConviction] = useState<number>(current?.conviction || 3);
  const [closedDayNotes, setClosedDayNotes] = useState(current?.closedDayNotes || '');
  const [ruleFollowedToday, setRuleFollowedToday] = useState<boolean>(current?.ruleFollowedToday ?? true);
  const [listening, setListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<'requesting_mic' | 'listening' | 'transcribing' | 'idle'>('idle');
  const [voiceInterim, setVoiceInterim] = useState('');
  const voiceCtrlRef = useRef<VoiceSessionController | null>(null);

  const loadForDate = (nextDate: string) => {
    setDate(nextDate);
    const p = plans.find((x) => x.date === nextDate);
    setPlanText(p?.planText || '');
    setKeySetups(p?.keySetups || []);
    setConviction(p?.conviction || 3);
    setClosedDayNotes(p?.closedDayNotes || '');
    setRuleFollowedToday(p?.ruleFollowedToday ?? true);
  };

  const computePlanScore = (text: string, tags: string[], conv: number) => {
    let score = 0;
    if (text.trim().length >= 30) score += 35;
    if (/sl|stop|risk|invalidation/i.test(text)) score += 25;
    if (/avoid|skip|no\s+trade|wait|out/i.test(text)) score += 15;
    if (tags.length > 0) score += 15;
    if (conv >= 1 && conv <= 5) score += 10;
    return Math.min(100, score);
  };

  const handleExtractSetups = () => {
    const knownNames = setups.map((s) => s.name);
    const matched = knownNames.filter((name) => planText.toLowerCase().includes(name.toLowerCase()));
    const keywords = ['ORB', 'Breakout', 'Pullback', 'FVG', 'Liquidity Sweep', 'EMA Cross', 'CPR', 'Reversal']
      .filter((kw) => planText.toLowerCase().includes(kw.toLowerCase()));
    const merged = Array.from(new Set([...keySetups, ...matched, ...keywords]));
    setKeySetups(merged);
    toast.success(merged.length ? `Extracted ${merged.length} setup tag(s)` : 'Add setup names in your plan text first.');
  };

  const handleVoice = async () => {
    if (listening) {
      voiceCtrlRef.current?.stop();
      voiceCtrlRef.current = null;
      setListening(false);
      return;
    }
    setVoiceInterim('');
    setListening(true);
    const ctrl = await startSmartVoiceDictation({
      onStatus: (st) => {
        setVoiceStatus(st);
        if (st === 'idle') setListening(false);
      },
      onInterim: (txt) => setVoiceInterim(txt),
      onFinal: (txt) => {
        setPlanText((prev) => (prev ? `${prev} ${txt}` : txt));
        setVoiceInterim('');
        toast.success('Plan voice note added!');
      },
      onError: (msg) => {
        toast.error(msg, { duration: 5000 });
        setVoiceInterim('');
        setListening(false);
        setVoiceStatus('idle');
      },
    });
    if (ctrl) voiceCtrlRef.current = ctrl;
  };

  const handleSave = () => {
    const aiScore = computePlanScore(planText, keySetups, conviction);
    const aiFeedback =
      aiScore >= 80
        ? 'Sharp, risk-defined plan with clear setups and invalidation.'
        : aiScore >= 55
        ? 'Good start. Explicitly mention your stop-loss/risk cap and what keeps you OUT.'
        : 'Expand with key levels, trigger conditions, invalidation, and at least one setup tag.';

    const entry: DailyPlan = {
      id: current?.id || crypto.randomUUID(),
      date,
      planText,
      keySetups,
      conviction,
      aiScore,
      aiFeedback,
      closedDayNotes,
      ruleFollowedToday,
      updatedAt: new Date().toISOString(),
    };
    const next = saveDailyPlan(entry, userId);
    setPlans(next);
    toast.success(`Daily plan saved! Plan Score: ${aiScore}/100`);
  };

  const savedPlan = plans.find((p) => p.date === date);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center">
            <CalendarCheck className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Daily Plan & Close-Your-Day</h2>
            <p className="text-xs text-text-muted">Write it before the open: what you’re watching, where you enter, and what keeps you out.</p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-xl p-1">
          <button type="button" onClick={() => loadForDate(shiftDate(date, -1))} className="p-1.5 rounded-lg hover:bg-white/10 text-text-secondary">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono font-semibold text-white px-2">{date}</span>
          <button type="button" onClick={() => loadForDate(shiftDate(date, 1))} className="p-1.5 rounded-lg hover:bg-white/10 text-text-secondary">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {planRules.length > 0 && (
        <div className="glass-card p-3.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-primary font-mono uppercase tracking-wider text-[10px]">Active leak rules:</span>
          {planRules.map((r) => (
            <span key={r} className="px-2.5 py-1 rounded-full bg-primary/10 border border-primary/25 text-white">{r}</span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 glass-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm font-bold text-white">What’s your plan?</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleVoice}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 ${
                  listening ? 'bg-danger/20 border-danger text-danger animate-pulse' : 'bg-white/5 border-white/10 text-text-secondary hover:bg-white/10'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                {listening ? (voiceStatus === 'transcribing' ? 'Transcribing...' : voiceStatus === 'requesting_mic' ? 'Mic...' : 'Stop') : 'Say your plan'}
              </button>
              <button
                type="button"
                onClick={handleExtractSetups}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/25 flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Fill setups from plan
              </button>
            </div>
          </div>

          {listening && (
            <div className="rounded-lg bg-danger/10 border border-danger/30 px-3 py-2 text-xs text-white">
              <span className="text-danger font-bold mr-2">● REC</span>
              {voiceInterim || 'Speak your trading plan clearly... tap Stop when finished.'}
            </div>
          )}

          <textarea
            value={planText}
            onChange={(e) => setPlanText(e.target.value)}
            rows={5}
            placeholder="Watching XAUUSD London sweep above 2660, NIFTY ORB after 9:30 AM. Max risk 1% with hard SL. Staying out if market chops inside CPR..."
            className="w-full rounded-xl bg-[#12161f] border border-white/15 p-3.5 text-sm text-white placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
          />

          <div className="space-y-1.5">
            <label className="text-xs text-text-muted">Key setups (press Enter)</label>
            <div className="flex flex-wrap items-center gap-1.5">
              {keySetups.map((s) => (
                <span key={s} className="px-2.5 py-1 rounded-full bg-primary/15 border border-primary/30 text-xs text-primary flex items-center gap-1">
                  {s}
                  <button type="button" onClick={() => setKeySetups((prev) => prev.filter((x) => x !== s))}>×</button>
                </span>
              ))}
              <input
                type="text"
                value={setupInput}
                onChange={(e) => setSetupInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && setupInput.trim()) {
                    e.preventDefault();
                    setKeySetups((prev) => Array.from(new Set([...prev, setupInput.trim()])));
                    setSetupInput('');
                  }
                }}
                placeholder="Add setup tag..."
                className="rounded-lg bg-[#12161f] border border-white/15 px-3 py-1 text-xs text-white w-36"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs text-text-muted">Conviction (1 = Just curious, 5 = Highest conviction)</span>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setConviction(n)}
                  className={`w-10 h-10 rounded-xl text-sm font-bold border transition-all active:scale-[0.95] ${
                    conviction === n ? 'bg-primary text-black border-primary' : 'bg-white/5 border-white/10 text-text-secondary hover:bg-white/10'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Post-close check */}
          <div className="pt-3 border-t border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Close Your Day Check</span>
              <button
                type="button"
                onClick={() => setRuleFollowedToday((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${
                  ruleFollowedToday ? 'bg-primary/15 border-primary/40 text-primary' : 'bg-danger/15 border-danger/40 text-danger'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {ruleFollowedToday ? 'Followed active rule today' : 'Broke active rule today'}
              </button>
            </div>
            {listening && (
            <div className="rounded-lg bg-danger/10 border border-danger/30 px-3 py-2 text-xs text-white">
              <span className="text-danger font-bold mr-2">● REC</span>
              {voiceInterim || 'Speak your trading plan clearly... tap Stop when finished.'}
            </div>
          )}

          <textarea
              value={closedDayNotes}
              onChange={(e) => setClosedDayNotes(e.target.value)}
              rows={2}
              placeholder="Post-close reflection: did you wait for your setups and honor your stops?"
              className="w-full rounded-xl bg-[#12161f] border border-white/15 p-3 text-xs text-white"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-text-muted">{savedPlan ? `Saved · Last updated ${new Date(savedPlan.updatedAt).toLocaleTimeString()}` : 'Not saved yet'}</span>
            <button type="button" onClick={handleSave} className="primary-button px-5 py-2 text-xs flex items-center gap-2 active:scale-[0.97]">
              <Save className="w-4 h-4" />
              Save Plan
            </button>
          </div>
        </div>

        {/* Right rail: Plan Score & Recent Plans */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-card p-5 space-y-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-primary">Daily Plan Score</span>
            <div className="text-4xl font-extrabold text-white tabular-nums">
              {savedPlan?.aiScore ?? '—'}
              {savedPlan?.aiScore !== undefined && <span className="text-base text-text-muted font-medium"> / 100</span>}
            </div>
            <p className="text-xs text-text-secondary">
              {savedPlan?.aiFeedback || 'Save your morning plan to receive an instant structure & risk-clarity score.'}
            </p>
          </div>

          <div className="glass-card p-5 space-y-3">
            <span className="text-[11px] font-mono uppercase tracking-wider text-text-muted">Recent Plans</span>
            {plans.length === 0 ? (
              <p className="text-xs text-text-muted">No plans saved yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {plans.slice(0, 10).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => loadForDate(p.date)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all text-xs ${
                      p.date === date ? 'bg-primary/10 border-primary/40' : 'bg-black/30 border-white/5 hover:border-white/15'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-semibold text-white">{p.date}</span>
                      <span className="text-primary font-bold tabular-nums">{p.aiScore ?? 0}/100</span>
                    </div>
                    <p className="text-text-muted truncate mt-0.5">{p.planText || 'Empty plan'}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
