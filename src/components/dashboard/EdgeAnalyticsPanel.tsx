import React, { useMemo } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, AreaChart, Area, CartesianGrid,
} from 'recharts';
import {
  ShieldAlert, Sparkles, TrendingDown, BarChart3, Clock, Tag, Coins, Smile, Activity,
} from 'lucide-react';
import type { DailyPlan, MarketType, Trade } from '../../types/trading';
import { computeEdgeScore, runLeakScan } from '../../utils/leakScanEngine';
import { detectMarketFromSymbol, MARKET_LABELS } from '../../utils/market';

interface EdgeAnalyticsPanelProps {
  trades: Trade[];
  plans: DailyPlan[];
  period: PeriodFilter;
  onPeriodChange: (p: PeriodFilter) => void;
  marketFilter: MarketType | 'all';
  onMarketFilterChange: (m: MarketType | 'all') => void;
  onOpenLeakScan: () => void;
  usdToInrRate?: number;
}

export type PeriodFilter = 'all' | '7d' | '30d' | '90d' | 'month' | 'fy';

const PERIODS: { id: PeriodFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
  { id: 'month', label: 'Month' },
  { id: 'fy', label: 'FY' },
];

export const filterTradesByPeriodAndMarket = (
  trades: Trade[],
  period: PeriodFilter,
  marketFilter: MarketType | 'all'
): Trade[] => {
  const now = new Date();
  let startMs = 0;
  if (period === '7d') startMs = now.getTime() - 7 * 86400000;
  else if (period === '30d') startMs = now.getTime() - 30 * 86400000;
  else if (period === '90d') startMs = now.getTime() - 90 * 86400000;
  else if (period === 'month') startMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  else if (period === 'fy') {
    const fyYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    startMs = new Date(fyYear, 3, 1).getTime();
  }

  return trades.filter((t) => {
    const m = t.market || detectMarketFromSymbol(t.symbol);
    if (marketFilter !== 'all' && m !== marketFilter) return false;
    if (startMs > 0) {
      const ts = new Date(t.closedAt || t.openedAt).getTime();
      if (ts < startMs) return false;
    }
    return true;
  });
};

const EmptyHint: React.FC<{ text: string }> = ({ text }) => (
  <div className="py-6 px-3 text-center text-xs text-text-muted rounded-lg bg-[#0A0D13]/70 border border-white/[0.05]">
    {text}
  </div>
);

export const EdgeAnalyticsPanel: React.FC<EdgeAnalyticsPanelProps> = ({
  trades,
  plans,
  period,
  onPeriodChange,
  marketFilter,
  onMarketFilterChange,
  onOpenLeakScan,
  usdToInrRate = 85.7,
}) => {
  const availableMarkets = useMemo(() => {
    const set = new Set<MarketType>();
    trades.forEach((t) => set.add(t.market || detectMarketFromSymbol(t.symbol)));
    return Array.from(set);
  }, [trades]);

  const edgeScore = useMemo(() => computeEdgeScore(trades, plans), [trades, plans]);
  const leakSummary = useMemo(() => runLeakScan(trades), [trades]);

  const analytics = useMemo(() => {
    const closed = trades
      .filter((t) => t.status === 'closed')
      .sort((a, b) => new Date(a.closedAt || a.openedAt).getTime() - new Date(b.closedAt || b.openedAt).getTime());

    let runLabel = '—';
    if (closed.length > 0) {
      const lastSign = (closed[closed.length - 1].netPnl ?? 0) >= 0 ? 'W' : 'L';
      let count = 0;
      for (let i = closed.length - 1; i >= 0; i--) {
        const s = (closed[i].netPnl ?? 0) >= 0 ? 'W' : 'L';
        if (s === lastSign) count++;
        else break;
      }
      runLabel = `${count}${lastSign}`;
    }

    const totalNet = closed.reduce((s, t) => s + (t.netPnl ?? t.grossPnl ?? 0), 0);
    const expectancy = closed.length > 0 ? totalNet / closed.length : 0;

    let peak = 0;
    let running = 0;
    let maxDrawdown = 0;
    const drawdownData = closed.map((t, i) => {
      running += t.netPnl ?? t.grossPnl ?? 0;
      if (running > peak) peak = running;
      const dd = running - peak;
      if (dd < maxDrawdown) maxDrawdown = dd;
      return {
        idx: i + 1,
        date: new Date(t.closedAt || t.openedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        drawdown: Number(dd.toFixed(2)),
      };
    });

    const groupAvg = (keyFn: (t: Trade) => string | undefined) => {
      const map = new Map<string, { sum: number; count: number }>();
      closed.forEach((t) => {
        const k = keyFn(t);
        if (!k) return;
        const curr = map.get(k) || { sum: 0, count: 0 };
        curr.sum += t.netPnl ?? t.grossPnl ?? 0;
        curr.count += 1;
        map.set(k, curr);
      });
      return Array.from(map.entries()).map(([label, v]) => ({
        label,
        avg: Number((v.sum / v.count).toFixed(2)),
        count: v.count,
      }));
    };

    const preMoodData = groupAvg((t) => t.emotionPre);
    const postMoodData = groupAvg((t) => t.emotionPost);

    const dowNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dowMap = new Map<string, number>();
    closed.forEach((t) => {
      const dn = dowNames[new Date(t.openedAt).getDay()];
      dowMap.set(dn, (dowMap.get(dn) || 0) + (t.netPnl ?? t.grossPnl ?? 0));
    });
    const dowData = dowNames.filter((d) => dowMap.has(d)).map((d) => ({ day: d, pnl: Number((dowMap.get(d) || 0).toFixed(2)) }));

    const hourMap = new Map<string, number>();
    closed.forEach((t) => {
      const h = `${String(new Date(t.openedAt).getHours()).padStart(2, '0')}h`;
      hourMap.set(h, (hourMap.get(h) || 0) + (t.netPnl ?? t.grossPnl ?? 0));
    });
    const hourData = Array.from(hourMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([hour, pnl]) => ({ hour, pnl: Number(pnl.toFixed(2)) }));

    const tagMap = new Map<string, { pnl: number; count: number }>();
    closed.forEach((t) => {
      (t.tags || []).forEach((tag) => {
        const c = tagMap.get(tag) || { pnl: 0, count: 0 };
        c.pnl += t.netPnl ?? t.grossPnl ?? 0;
        c.count++;
        tagMap.set(tag, c);
      });
    });
    const tagData = Array.from(tagMap.entries())
      .sort((a, b) => b[1].pnl - a[1].pnl)
      .slice(0, 8)
      .map(([tag, v]) => ({ tag, pnl: Number(v.pnl.toFixed(2)), count: v.count }));

    const rData = closed
      .filter((t) => t.stopLoss && t.entryPrice && t.stopLoss !== t.entryPrice)
      .map((t) => {
        const risk = Math.abs(t.entryPrice - t.stopLoss!) * (t.quantity || 1);
        const r = risk > 0 ? (t.netPnl ?? 0) / risk : 0;
        return { symbol: t.symbol, r: Number(r.toFixed(2)) };
      });

    const feeMap = new Map<string, { gross: number; fees: number }>();
    closed.forEach((t) => {
      const m = MARKET_LABELS[t.market || detectMarketFromSymbol(t.symbol)];
      const cur = feeMap.get(m) || { gross: 0, fees: 0 };
      cur.gross += t.grossPnl ?? t.netPnl ?? 0;
      cur.fees += (t.fees || 0) + Math.abs(t.commission || 0);
      feeMap.set(m, cur);
    });
    const feeAutopsy = Array.from(feeMap.entries()).map(([market, v]) => ({
      market,
      gross: Number(v.gross.toFixed(2)),
      fees: Number(v.fees.toFixed(2)),
      net: Number((v.gross - v.fees).toFixed(2)),
      dragPct: v.gross > 0 ? Number(((v.fees / v.gross) * 100).toFixed(1)) : 0,
    }));

    return {
      runLabel, expectancy, maxDrawdown, drawdownData, preMoodData, postMoodData,
      dowData, hourData, tagData, rData, feeAutopsy,
    };
  }, [trades]);

  const fmtUsd = (n: number, d = 2) => `${n < 0 ? '-' : ''}$${Math.abs(n).toFixed(d)}`;
  const fmtSignedUsd = (n: number, d = 2) => `${n < 0 ? '-' : n > 0 ? '+' : ''}$${Math.abs(n).toFixed(d)}`;
  const tipStyle = {
    background: 'rgba(12, 18, 28, 0.88)',
    backdropFilter: 'blur(16px)',
    border: '1px solid rgba(255,255,255,0.14)',
    borderRadius: 12,
    fontSize: 12,
  };

  return (
    <section className="space-y-4">
      {/* Compact Toolbar: Title + Curved Glass Status Pills + Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 mr-1">
            <BarChart3 className="w-4 h-4 text-[#34D399]" />
            <h2 className="text-sm sm:text-base font-semibold text-text-primary tracking-tight">Deep Edge Analytics</h2>
          </div>

          <button
            type="button"
            onClick={onOpenLeakScan}
            className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-[11px] font-medium bg-rose-500/12 border border-rose-400/25 text-rose-200 backdrop-blur-md hover:bg-rose-500/20 active:scale-[0.96] transition-all"
          >
            <ShieldAlert className="w-3 h-3" />
            {leakSummary.readyForScan ? `${leakSummary.findings.length} leak(s)` : `Leak scan ${leakSummary.tradesInLast90Days}/10`}
          </button>

          <span className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-[11px] font-medium bg-white/[0.05] border border-white/[0.10] backdrop-blur-md text-text-secondary tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
            <Sparkles className="w-3 h-3 text-[#34D399]" />
            {edgeScore.ready ? `Edge ${edgeScore.score}/100` : `Edge ${edgeScore.daysUsed}/5d`}
          </span>

          <span className="inline-flex items-center gap-1 h-7 px-3 rounded-full text-[11px] bg-white/[0.05] border border-white/[0.10] backdrop-blur-md text-text-secondary tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
            Run <strong className="text-text-primary">{analytics.runLabel}</strong>
          </span>

          <span className="hidden sm:inline-flex items-center gap-1 h-7 px-3 rounded-full text-[11px] bg-white/[0.05] border border-white/[0.10] backdrop-blur-md text-text-secondary tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
            Exp <strong className={analytics.expectancy > 0 ? 'text-[#34D399]' : analytics.expectancy < 0 ? 'text-danger' : 'text-text-primary'}>
              {fmtUsd(analytics.expectancy, 2)}
            </strong>
            <span className="text-text-muted">(₹{(analytics.expectancy * usdToInrRate).toFixed(0)})</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={marketFilter}
            onChange={(e) => onMarketFilterChange(e.target.value as MarketType | 'all')}
            className="h-8 rounded-full border border-white/10 px-3 text-xs font-medium"
          >
            <option value="all">All Markets</option>
            {availableMarkets.map((m) => (
              <option key={m} value={m}>{MARKET_LABELS[m]}</option>
            ))}
          </select>

          <div className="flex items-center gap-0.5 p-1 rounded-full bg-white/[0.04] border border-white/[0.10] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] overflow-x-auto no-scrollbar">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onPeriodChange(p.id)}
                className={`h-7 px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-all duration-150 active:scale-[0.96] ${
                  period === p.id
                    ? 'bg-white/[0.14] text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                    : 'text-text-muted hover:text-text-secondary'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Always-Visible Balanced Grid (compact empty hints, full height when data exists) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-12 gap-3.5">
        <div className="xl:col-span-7 glass-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-text-primary flex items-center gap-2">
              <TrendingDown className="w-3.5 h-3.5 text-danger" />
              Drawdown from Peak
            </h3>
            <span className="text-[11px] text-text-muted tabular-nums">Max {fmtUsd(analytics.maxDrawdown, 2)}</span>
          </div>
          {analytics.drawdownData.length === 0 ? (
            <EmptyHint text="Close trades to plot peak-to-trough drawdown." />
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.drawdownData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 10 }} />
                  <YAxis width={48} tick={{ fill: '#64748B', fontSize: 10 }} />
                  <Tooltip contentStyle={tipStyle} />
                  <Area type="monotone" dataKey="drawdown" stroke="#F43F5E" strokeWidth={1.75} fill="rgba(244,63,94,0.14)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="xl:col-span-5 glass-card p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-text-primary flex items-center gap-2">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            Fee Autopsy
          </h3>
          {analytics.feeAutopsy.length === 0 ? (
            <EmptyHint text="Commission & fee drag appears after closing trades." />
          ) : (
            <div className="overflow-x-auto max-h-48 overflow-y-auto">
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="text-text-muted border-b border-white/[0.07]">
                  <tr>
                    <th className="py-1.5 pr-2 font-medium">Market</th>
                    <th className="py-1.5 px-1 text-right font-medium">Gross</th>
                    <th className="py-1.5 px-1 text-right font-medium">Fees</th>
                    <th className="py-1.5 px-1 text-right font-medium">Net</th>
                    <th className="py-1.5 pl-1 text-right font-medium">Drag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {analytics.feeAutopsy.map((row) => (
                    <tr key={row.market}>
                      <td className="py-2 pr-2 font-medium text-text-primary">{row.market}</td>
                      <td className="py-2 px-1 text-right text-text-secondary">{fmtUsd(row.gross, 2)}</td>
                      <td className="py-2 px-1 text-right text-amber-400">-{fmtUsd(Math.abs(row.fees), 2)}</td>
                      <td className={`py-2 px-1 text-right font-semibold ${row.net >= 0 ? 'text-[#34D399]' : 'text-danger'}`}>{fmtUsd(row.net, 2)}</td>
                      <td className="py-2 pl-1 text-right text-text-muted">{row.dragPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {[
          { title: 'Mood P&L (Before)', data: analytics.preMoodData },
          { title: 'Mood P&L (After)', data: analytics.postMoodData },
        ].map((m) => (
          <div key={m.title} className="xl:col-span-6 glass-card p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-text-primary flex items-center gap-2">
                <Smile className="w-3.5 h-3.5 text-[#34D399]" />
                {m.title}
              </h3>
              <span className="text-[10px] text-text-muted">Faded &lt; 3 trades</span>
            </div>
            {m.data.length === 0 ? (
              <EmptyHint text="Tag emotion chips when logging trades to unlock." />
            ) : (
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={m.data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 10 }} />
                    <YAxis width={44} tick={{ fill: '#64748B', fontSize: 10 }} />
                    <Tooltip contentStyle={tipStyle} />
                    <Bar dataKey="avg" radius={[5, 5, 0, 0]}>
                      {m.data.map((entry, idx) => (
                        <Cell key={idx} fill={entry.avg >= 0 ? '#10B981' : '#F43F5E'} fillOpacity={entry.count < 3 ? 0.4 : 0.9} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        ))}

        <div className="xl:col-span-4 glass-card p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-text-primary flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-text-secondary" />
            By Day of Week
          </h3>
          {analytics.dowData.length === 0 ? (
            <EmptyHint text="No weekday data yet." />
          ) : (
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dowData}>
                  <XAxis dataKey="day" tick={{ fill: '#64748B', fontSize: 10 }} />
                  <YAxis width={42} tick={{ fill: '#64748B', fontSize: 10 }} />
                  <Tooltip contentStyle={tipStyle} />
                  <Bar dataKey="pnl" radius={[5, 5, 0, 0]}>
                    {analytics.dowData.map((d, i) => <Cell key={i} fill={d.pnl >= 0 ? '#10B981' : '#F43F5E'} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="xl:col-span-4 glass-card p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-text-primary flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-text-secondary" />
            By Hour of Day
          </h3>
          {analytics.hourData.length === 0 ? (
            <EmptyHint text="No session hour data yet." />
          ) : (
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.hourData}>
                  <XAxis dataKey="hour" tick={{ fill: '#64748B', fontSize: 10 }} />
                  <YAxis width={42} tick={{ fill: '#64748B', fontSize: 10 }} />
                  <Tooltip contentStyle={tipStyle} />
                  <Bar dataKey="pnl" radius={[5, 5, 0, 0]}>
                    {analytics.hourData.map((h, i) => <Cell key={i} fill={h.pnl >= 0 ? '#10B981' : '#F43F5E'} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="xl:col-span-4 glass-card p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-text-primary flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-[#34D399]" />
            R-Multiple Distribution
          </h3>
          {analytics.rData.length === 0 ? (
            <EmptyHint text="Log stop-losses to plot true R multiples." />
          ) : (
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.rData.slice(-20)}>
                  <XAxis dataKey="symbol" tick={{ fill: '#64748B', fontSize: 9 }} />
                  <YAxis width={34} tick={{ fill: '#64748B', fontSize: 10 }} />
                  <Tooltip contentStyle={tipStyle} />
                  <Bar dataKey="r" radius={[4, 4, 0, 0]}>
                    {analytics.rData.slice(-20).map((r, i) => <Cell key={i} fill={r.r >= 0 ? '#10B981' : '#F43F5E'} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="xl:col-span-12 glass-card p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-text-primary flex items-center gap-2">
            <Tag className="w-3.5 h-3.5 text-[#34D399]" />
            Tag Performance
          </h3>
          {analytics.tagData.length === 0 ? (
            <EmptyHint text="Add tags (#breakout, #london, #news) on trades to rank performance." />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
              {analytics.tagData.map((t) => (
                <div key={t.tag} className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-[#141923] border border-white/[0.06]">
                  <span className="text-text-primary font-medium truncate pr-2">
                    #{t.tag} <span className="text-text-muted font-normal">({t.count})</span>
                  </span>
                  <span className={t.pnl >= 0 ? 'text-[#34D399] font-semibold shrink-0' : 'text-danger font-semibold shrink-0'}>
                    {fmtSignedUsd(t.pnl, 2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
