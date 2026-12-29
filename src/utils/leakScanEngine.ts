import type { DailyPlan, LeakFinding, Trade } from '../types/trading';
import type { WeeklyCoachNote } from './accountsStorage';

export const ALL_14_LEAK_CHECKS = [
  'Trading again within 30 min of a loss (revenge)',
  'Sizing up after a losing trade',
  'Too many trades in a single day (>3)',
  'Holding losers past your stop-loss',
  'Trades taken on FOMO or revenge mood',
  'Your weakest hour of the day',
  'Trading without a defined stop-loss',
  'Cutting winners shorter than average loss',
  'Your weakest day of the week',
  'Consecutive-loss tilt (3+ losses in a row)',
  'Excessive fee / commission drag (>25% of gross win)',
  'Late-night or off-session entries',
  'Taking untagged / off-plan setups',
  'Oversized single loss (>2× average loss)',
] as const;

export interface LeakScanSummary {
  tradesInLast90Days: number;
  readyForScan: boolean;
  readyForMonthlyReport: boolean;
  remainingToScan: number;
  remainingToMonthly: number;
  findings: LeakFinding[];
  totalLeakCost: number;
}

const pnlOf = (t: Trade) => t.netPnl ?? t.grossPnl ?? 0;
const winRatePct = (arr: Trade[]) =>
  arr.length === 0 ? 0 : (arr.filter((t) => pnlOf(t) > 0).length / arr.length) * 100;

export function runLeakScan(allTrades: Trade[]): LeakScanSummary {
  const ninetyDaysAgo = Date.now() - 90 * 86400 * 1000;
  const closed = allTrades
    .filter((t) => !t.isSample && t.status === 'closed' && new Date(t.closedAt || t.openedAt).getTime() >= ninetyDaysAgo)
    .sort((a, b) => new Date(a.openedAt).getTime() - new Date(b.openedAt).getTime());

  const count = closed.length;
  const findings: LeakFinding[] = [];

  if (count >= 10) {
    const pushFinding = (
      id: string,
      title: string,
      shortRule: string,
      affected: Trade[],
      description: string,
      severityOverride?: LeakFinding['severity'],
      needsField?: LeakFinding['needsField']
    ) => {
      if (affected.length === 0) return;
      const affectedIds = new Set(affected.map((t) => t.id));
      const others = closed.filter((t) => !affectedIds.has(t.id));
      const costImpact = affected.reduce((s, t) => s + pnlOf(t), 0);
      const sev: LeakFinding['severity'] =
        severityOverride || (costImpact < 0 && affected.length >= 3 ? 'critical' : costImpact < 0 ? 'warning' : 'info');
      findings.push({
        id,
        title,
        shortRule,
        severity: sev,
        affectedTradeIds: affected.map((t) => t.id),
        affectedCount: affected.length,
        sampleSize: count,
        affectedWinRate: winRatePct(affected),
        otherWinRate: winRatePct(others),
        costImpact,
        savedIfSkipped: costImpact < 0 ? Math.abs(costImpact) : 0,
        description,
        needsField,
      });
    };

    // 1. Revenge trades within 30 min of a loss
    const revenge: Trade[] = [];
    for (let i = 1; i < closed.length; i++) {
      const prev = closed[i - 1];
      const curr = closed[i];
      const prevClose = new Date(prev.closedAt || prev.openedAt).getTime();
      const currOpen = new Date(curr.openedAt).getTime();
      const diffMin = (currOpen - prevClose) / 60000;
      if (pnlOf(prev) < 0 && diffMin >= 0 && diffMin <= 30) {
        revenge.push(curr);
      }
    }
    if (revenge.length >= 2) {
      pushFinding(
        'revenge_30m',
        `Trading again within 30 min of a loss`,
        'No new trade for 30 minutes after a loss',
        revenge,
        `${revenge.length} entries occurred within 30 minutes of closing a losing trade.`
      );
    }

    // 2. Sizing up after a loss
    const sizeUp: Trade[] = [];
    for (let i = 1; i < closed.length; i++) {
      const prev = closed[i - 1];
      const curr = closed[i];
      if (pnlOf(prev) < 0 && curr.capitalUsed > prev.capitalUsed * 1.35) {
        sizeUp.push(curr);
      }
    }
    if (sizeUp.length >= 2) {
      pushFinding(
        'size_up_loss',
        'Sizing up after a losing trade',
        'Same size on every trade',
        sizeUp,
        `${sizeUp.length} times you increased capital/lot size by 35%+ immediately after a loss.`
      );
    }

    // 3. Overtrading (>3 trades/day)
    const byDay = new Map<string, Trade[]>();
    for (const t of closed) {
      const day = t.openedAt.split('T')[0];
      const list = byDay.get(day) || [];
      list.push(t);
      byDay.set(day, list);
    }
    const overtraded: Trade[] = [];
    byDay.forEach((list) => {
      if (list.length > 3) overtraded.push(...list.slice(3));
    });
    if (overtraded.length >= 2) {
      pushFinding(
        'overtrading',
        'Too many trades in one day (4th+ trade)',
        'Two trades at most',
        overtraded,
        `Trades taken after your 3rd trade of the day show degraded decision quality.`
      );
    }

    // 4. Holding losers past stop-loss
    const pastStop = closed.filter((t) => {
      if (!t.stopLoss || !t.exitPrice) return false;
      return t.side === 'long' ? t.exitPrice < t.stopLoss * 0.999 : t.exitPrice > t.stopLoss * 1.001;
    });
    if (pastStop.length >= 1) {
      pushFinding(
        'past_stop',
        'Holding losers past your stop-loss',
        'Never move stop-loss away from entry',
        pastStop,
        `${pastStop.length} trade(s) exited worse than your planned stop-loss price.`,
        'critical',
        'stopLoss'
      );
    }

    // 5. FOMO / Revenge / Anxious mood entries
    const badMood = closed.filter((t) =>
      ['fomo', 'revenge', 'anxious'].includes((t.emotionPre || '').toLowerCase())
    );
    if (badMood.length >= 2) {
      pushFinding(
        'bad_mood',
        'Trades taken on FOMO, revenge, or anxiety',
        'Step away when feeling anxious or FOMO',
        badMood,
        `Emotional entries materially hurt your consistency and win rate.`,
        undefined,
        'emotionPre'
      );
    }

    // 6. Weakest hour of the day
    const byHour = new Map<number, Trade[]>();
    for (const t of closed) {
      const h = new Date(t.openedAt).getHours();
      const list = byHour.get(h) || [];
      list.push(t);
      byHour.set(h, list);
    }
    let worstHour = -1;
    let worstHourPnl = 0;
    byHour.forEach((list, h) => {
      if (list.length >= 2) {
        const sum = list.reduce((s, t) => s + pnlOf(t), 0);
        if (sum < worstHourPnl) {
          worstHourPnl = sum;
          worstHour = h;
        }
      }
    });
    if (worstHour >= 0 && worstHourPnl < 0) {
      const hourTrades = byHour.get(worstHour) || [];
      const label = `${String(worstHour).padStart(2, '0')}:00–${String(worstHour + 1).padStart(2, '0')}:00`;
      pushFinding(
        'weakest_hour',
        `Weakest hour of day (${label})`,
        `Avoid trading during ${label}`,
        hourTrades,
        `Your trades entered between ${label} lost the most cumulatively.`
      );
    }

    // 7. Missing stop-loss
    const noStop = closed.filter((t) => !t.stopLoss || t.stopLoss <= 0);
    if (noStop.length >= Math.ceil(count * 0.4)) {
      pushFinding(
        'no_stop',
        'Trading without a recorded stop-loss',
        'Stop-loss on every trade',
        noStop,
        `${noStop.length} of ${count} trades had no stop-loss logged.`,
        'warning',
        'stopLoss'
      );
    }

    // 8. Oversized single loss (>2x avg loss)
    const losses = closed.filter((t) => pnlOf(t) < 0);
    const avgLoss = losses.length > 0 ? Math.abs(losses.reduce((s, t) => s + pnlOf(t), 0) / losses.length) : 0;
    const hugeLosses = avgLoss > 0 ? losses.filter((t) => Math.abs(pnlOf(t)) > avgLoss * 1.8) : [];
    if (hugeLosses.length >= 1) {
      pushFinding(
        'huge_loss',
        'Oversized loss spikes (>1.8× avg loss)',
        'Cap max loss per trade at 1R',
        hugeLosses,
        `A few outlier losses erased profits from multiple winning trades.`
      );
    }

    // 9. Untagged / off-plan trades
    const untagged = closed.filter((t) => !t.setup);
    if (untagged.length >= Math.ceil(count * 0.5)) {
      pushFinding(
        'untagged_setups',
        'Untagged setups (hard to verify edge)',
        'Only setups from my plan',
        untagged,
        `${untagged.length} of ${count} trades lack a setup label.`,
        'warning',
        'setup'
      );
    }

    // 10. Fee drag
    const totalFees = closed.reduce((s, t) => s + (t.fees || 0) + Math.abs(t.commission || 0), 0);
    const totalGrossWins = closed.filter((t) => pnlOf(t) > 0).reduce((s, t) => s + (t.grossPnl ?? pnlOf(t)), 0);
    if (totalGrossWins > 0 && totalFees > totalGrossWins * 0.25) {
      pushFinding(
        'fee_drag',
        'High fee & commission drag (>25% of gross wins)',
        'Prefer limit/maker orders & fewer scalps',
        closed.filter((t) => (t.fees || 0) > 0),
        `Fees (${totalFees.toFixed(2)}) consumed ${((totalFees / totalGrossWins) * 100).toFixed(1)}% of your gross winning trades.`,
        'warning'
      );
    }

    // 11. Weakest day of week
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const byDow = new Map<number, Trade[]>();
    for (const t of closed) {
      const dow = new Date(t.openedAt).getDay();
      byDow.set(dow, [...(byDow.get(dow) || []), t]);
    }
    let worstDow = -1;
    let worstDowSum = 0;
    byDow.forEach((list, dow) => {
      if (list.length >= 2) {
        const sum = list.reduce((s, t) => s + pnlOf(t), 0);
        if (sum < worstDowSum) {
          worstDowSum = sum;
          worstDow = dow;
        }
      }
    });
    if (worstDow >= 0 && worstDowSum < 0) {
      pushFinding(
        'weakest_dow',
        `Weakest weekday (${dayNames[worstDow]})`,
        `Cut risk in half on ${dayNames[worstDow]}s`,
        byDow.get(worstDow) || [],
        `${dayNames[worstDow]}s consistently drag down your weekly net performance.`
      );
    }
  }

  findings.sort((a, b) => b.savedIfSkipped - a.savedIfSkipped);
  const totalLeakCost = findings.reduce((s, f) => s + f.savedIfSkipped, 0);

  return {
    tradesInLast90Days: count,
    readyForScan: count >= 10,
    readyForMonthlyReport: count >= 30,
    remainingToScan: Math.max(0, 10 - count),
    remainingToMonthly: Math.max(0, 30 - count),
    findings,
    totalLeakCost,
  };
}

export function computeEdgeScore(trades: Trade[], plans: DailyPlan[]): {
  ready: boolean;
  daysUsed: number;
  score: number;
} {
  const days = new Set<string>();
  trades.forEach((t) => days.add(t.openedAt.split('T')[0]));
  plans.forEach((p) => days.add(p.date));
  const daysUsed = days.size;
  if (daysUsed < 5) return { ready: false, daysUsed, score: 0 };

  const closed = trades.filter((t) => t.status === 'closed');
  const stopPct = closed.length ? closed.filter((t) => !!t.stopLoss).length / closed.length : 0;
  const moodPct = closed.length ? closed.filter((t) => !!t.emotionPre && !!t.emotionPost).length / closed.length : 0;
  const setupPct = closed.length ? closed.filter((t) => !!t.setup).length / closed.length : 0;
  const planPct = Math.min(1, plans.length / Math.max(1, daysUsed));
  const score = Math.round(stopPct * 30 + moodPct * 25 + setupPct * 25 + planPct * 20);
  return { ready: true, daysUsed, score };
}

export interface WeeklyDigestCard {
  index: string;
  title: string;
  headline: string;
  subtext: string;
  metricLabel: string;
  metricValue: string;
  bullets: string[];
}

/**
 * 7-Card Weekly Process Digest — strictly NO card scores P&L!
 */
export function buildWeeklyProcessDigest(
  trades: Trade[],
  plans: DailyPlan[],
  satOutDates: string[],
  weekStart: Date
): { rangeLabel: string; cards: WeeklyDigestCard[] } {
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);

  const fmt = (d: Date) => d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  const rangeLabel = `${fmt(weekStart)} – ${fmt(weekEnd)}`;

  const inWeek = (iso: string) => {
    const t = new Date(iso).getTime();
    return t >= weekStart.getTime() && t <= weekEnd.getTime();
  };

  const wTrades = trades.filter((t) => inWeek(t.openedAt));
  const wPlans = plans.filter((p) => inWeek(p.date + 'T12:00:00Z'));
  const wSatOut = satOutDates.filter((d) => inWeek(d + 'T12:00:00Z'));

  const activeDays = new Set([
    ...wTrades.map((t) => t.openedAt.split('T')[0]),
    ...wPlans.map((p) => p.date),
    ...wSatOut,
  ]).size;

  // Card 2: Steadiest day (trade count / consistency, never P&L)
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayCounts = new Map<string, number>();
  wTrades.forEach((t) => {
    const dn = dayNames[new Date(t.openedAt).getDay()];
    dayCounts.set(dn, (dayCounts.get(dn) || 0) + 1);
  });
  const steadiest = Array.from(dayCounts.entries()).sort((a, b) => b[1] - a[1])[0];

  // Card 3: 6-item journaling completeness
  const completeness = wTrades.length === 0 ? 0 : Math.round(
    (wTrades.reduce((sum, t) => {
      let pts = 0;
      if (t.tags?.length || t.setup) pts++;
      if (t.emotionPre) pts++;
      if (t.emotionPost) pts++;
      if (t.notes) pts++;
      if (t.stopLoss) pts++;
      if (t.screenshotUrl) pts++;
      return sum + pts / 6;
    }, 0) / wTrades.length) * 100
  );

  // Card 4: Risk & stops
  const withStopPct = wTrades.length ? Math.round((wTrades.filter((t) => !!t.stopLoss).length / wTrades.length) * 100) : 0;

  // Card 5: Setups documented
  const setupCounts = new Map<string, number>();
  wTrades.filter((t) => t.setup).forEach((t) => {
    setupCounts.set(t.setup!, (setupCounts.get(t.setup!) || 0) + 1);
  });
  const topSetups = Array.from(setupCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3);

  // Card 6: Moods
  const moodCounts = new Map<string, number>();
  wTrades.filter((t) => t.emotionPre).forEach((t) => {
    moodCounts.set(t.emotionPre!, (moodCounts.get(t.emotionPre!) || 0) + 1);
  });
  const topMood = Array.from(moodCounts.entries()).sort((a, b) => b[1] - a[1])[0];

  // Card 7: Archetype
  let archetype = 'The Observer';
  if (wTrades.length >= 5 && withStopPct >= 80 && completeness >= 70) archetype = 'The Disciplined Operator';
  else if (wTrades.length >= 5 && withStopPct < 50) archetype = 'The Unhedged Gunslinger';
  else if (wPlans.length >= 3) archetype = 'The Methodical Planner';
  else if (wSatOut.length > 0) archetype = 'The Patient Sniper';

  const cards: WeeklyDigestCard[] = [
    {
      index: '01',
      title: 'Your week',
      headline: `You showed up ${Math.min(5, activeDays)} of 5 trading days.`,
      subtext: 'Process first — zero cards in this review score your P&L.',
      metricLabel: 'Active days',
      metricValue: `${activeDays} day${activeDays === 1 ? '' : 's'}`,
      bullets: [
        `${wTrades.length} trade(s) logged`,
        `${wPlans.length} morning plan(s) written`,
        `${wSatOut.length} patient flat day(s) marked`,
      ],
    },
    {
      index: '02',
      title: 'When you traded',
      headline: steadiest ? `Your busiest day was ${steadiest[0]}.` : 'Log 3+ trades this week to unlock day cadence.',
      subtext: 'Consistency across sessions beats random bursts.',
      metricLabel: 'Peak day trades',
      metricValue: steadiest ? `${steadiest[1]}` : '—',
      bullets: Array.from(dayCounts.entries()).map(([d, c]) => `${d}: ${c} trade(s)`),
    },
    {
      index: '03',
      title: 'How you journaled',
      headline: `${completeness}% journaling completeness.`,
      subtext: 'Scored across 6 habits: setup/tag, pre-mood, post-mood, note, stop-loss, and screenshot.',
      metricLabel: 'Completeness',
      metricValue: `${completeness}%`,
      bullets: [
        `${wTrades.filter((t) => t.notes).length}/${wTrades.length} with notes`,
        `${wTrades.filter((t) => t.emotionPre && t.emotionPost).length}/${wTrades.length} with before+after mood`,
        `${wTrades.filter((t) => t.screenshotUrl).length}/${wTrades.length} with screenshot`,
      ],
    },
    {
      index: '04',
      title: 'Risk and stops',
      headline: `${withStopPct}% of trades had a stop-loss defined.`,
      subtext: 'Protection before entry matters more than predicting direction.',
      metricLabel: 'Stop coverage',
      metricValue: `${withStopPct}%`,
      bullets: [
        `${wTrades.filter((t) => t.stopLoss).length} protected trades`,
        `${wTrades.filter((t) => !t.stopLoss).length} unprotected trades`,
      ],
    },
    {
      index: '05',
      title: 'Setups',
      headline: topSetups.length ? `Top documented setup: ${topSetups[0][0]}.` : 'Tag your setups to track execution fidelity.',
      subtext: 'Only trades you define before entering build repeatable edge.',
      metricLabel: 'Tagged trades',
      metricValue: `${wTrades.filter((t) => t.setup).length}/${wTrades.length}`,
      bullets: topSetups.length ? topSetups.map(([s, c]) => `${s}: ${c}x`) : ['No setups tagged yet this week'],
    },
    {
      index: '06',
      title: 'Moods',
      headline: topMood ? `Most common pre-trade mood: ${topMood[0]}.` : 'Record your mood before entry to see state patterns.',
      subtext: 'Emotions lead execution quality before candles even move.',
      metricLabel: 'Top mood',
      metricValue: topMood ? topMood[0] : '—',
      bullets: Array.from(moodCounts.entries()).map(([m, c]) => `${m}: ${c} trade(s)`),
    },
    {
      index: '07',
      title: 'Your pattern',
      headline: archetype,
      subtext: 'Close this loop by writing tomorrow’s plan before the open.',
      metricLabel: 'Weekly archetype',
      metricValue: wTrades.length >= 5 ? 'Unlocked' : `${wTrades.length}/5`,
      bullets: [
        withStopPct >= 80 ? 'Strong risk discipline this week.' : 'Priority: define SL on every trade next week.',
        completeness >= 70 ? 'Journal quality is high enough for reliable leak detection.' : 'Priority: add pre/post mood & setup tags.',
      ],
    },
  ];

  return { rangeLabel, cards };
}

export function generateWeeklyCoachNote(trades: Trade[], leakSummary: LeakScanSummary): WeeklyCoachNote {
  const closed = trades.filter((t) => t.status === 'closed');
  const stopPct = closed.length ? Math.round((closed.filter((t) => !!t.stopLoss).length / closed.length) * 100) : 0;
  const topLeak = leakSummary.findings[0];
  const now = new Date();
  const weekRange = `${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} Week`;

  return {
    id: crypto.randomUUID(),
    weekRange,
    keepDoing: stopPct >= 70
      ? `Stop-loss discipline is strong (${stopPct}% of trades protected). Keep logging setups consistently.`
      : `You are building logging momentum with ${closed.length} closed trades tracked.`,
    fixThis: topLeak
      ? `${topLeak.title} — ${topLeak.affectedCount} trade(s) impacted (${topLeak.savedIfSkipped > 0 ? `cost ~${topLeak.savedIfSkipped.toFixed(2)}` : 'watch sample'}).`
      : 'Fill in stop-loss, setup, and pre/post moods on every trade to sharpen your leak scan.',
    nextWeek: topLeak
      ? `Enforce one rule: "${topLeak.shortRule}". Review it in your morning plan before clicking buy or sell.`
      : 'Aim for 5 morning plans and 100% stop-loss tagging before entry next week.',
    createdAt: new Date().toISOString(),
  };
}
