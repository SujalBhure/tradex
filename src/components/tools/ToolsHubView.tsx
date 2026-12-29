import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Calculator } from 'lucide-react';
import { FOREX_CONTRACT_SPECS } from '../../utils/contractSpecs';

export const ToolsHubView: React.FC<{ initialCapital?: number }> = ({ initialCapital = 5000 }) => {
  const [sizerMode, setSizerMode] = useState<'stocks' | 'forex' | 'crypto'>('forex');
  const [sCap, setSCap] = useState(String(initialCapital));
  const [sRiskPct, setSRiskPct] = useState('1');
  const [sEntry, setSEntry] = useState('2650');
  const [sStop, setSStop] = useState('2640');
  const [sPair, setSPair] = useState('XAUUSD');
  const [sLotSize, setSLotSize] = useState('75');
  const [sRoundLots, setSRoundLots] = useState(true);
  const [sFeePct, setSFeePct] = useState('0.05');
  const [sLev, setSLev] = useState('100');

  const sizerOut = useMemo(() => {
    const cap = parseFloat(sCap) || 0;
    const rp = parseFloat(sRiskPct) || 0;
    const entry = parseFloat(sEntry) || 0;
    const stop = parseFloat(sStop) || 0;
    const lev = Math.max(1, parseFloat(sLev) || 1);
    const riskBudget = (cap * rp) / 100;
    const dist = Math.abs(entry - stop);
    if (dist <= 0 || entry <= 0) {
      return { valid: false, riskBudget, dist, qty: 0, lots: 0, posValue: 0, margin: 0, fees: 0, effRisk: 0, perLotLoss: 0 };
    }

    if (sizerMode === 'forex') {
      const spec = FOREX_CONTRACT_SPECS[sPair] || FOREX_CONTRACT_SPECS.XAUUSD;
      const perLotLoss = dist * spec.contractSize;
      const lots = perLotLoss > 0 ? riskBudget / perLotLoss : 0;
      const qty = lots * spec.contractSize;
      const posValue = qty * entry;
      return {
        valid: true,
        riskBudget,
        dist,
        qty,
        lots,
        posValue,
        margin: posValue / lev,
        fees: lots * 7,
        effRisk: (lots * perLotLoss / Math.max(1, cap)) * 100,
        perLotLoss,
      };
    }

    if (sizerMode === 'stocks') {
      const rawQty = riskBudget / dist;
      const ls = Math.max(1, parseInt(sLotSize, 10) || 1);
      const qty = sRoundLots ? Math.floor(rawQty / ls) * ls : Math.floor(rawQty);
      const posValue = qty * entry;
      return {
        valid: true,
        riskBudget,
        dist,
        qty,
        lots: qty / ls,
        posValue,
        margin: posValue / lev,
        fees: 40,
        effRisk: (qty * dist / Math.max(1, cap)) * 100,
        perLotLoss: dist * ls,
      };
    }

    const feeRate = ((parseFloat(sFeePct) || 0) * 2) / 100;
    const lossPerCoin = dist + entry * feeRate;
    const qty = lossPerCoin > 0 ? riskBudget / lossPerCoin : 0;
    const posValue = qty * entry;
    return {
      valid: true,
      riskBudget,
      dist,
      qty,
      lots: qty,
      posValue,
      margin: posValue / lev,
      fees: posValue * feeRate,
      effRisk: (qty * lossPerCoin / Math.max(1, cap)) * 100,
      perLotLoss: lossPerCoin,
    };
  }, [sizerMode, sCap, sRiskPct, sEntry, sStop, sPair, sLotSize, sRoundLots, sFeePct, sLev]);

  const sym = sizerMode === 'stocks' ? '₹' : '$';

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-md shadow-primary/20 shrink-0">
            <Calculator className="w-5 h-5 text-black" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">Position Size Calculator</h1>
            <p className="text-xs text-text-muted">Risk-first lot & margin sizing for Forex/Gold (MT5), Stocks/F&O & Crypto</p>
          </div>
        </div>
      </div>

      <div className="glass-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'forex', label: 'Forex & Gold (MT5)' },
            { id: 'stocks', label: 'Stocks & F&O (₹)' },
            { id: 'crypto', label: 'Crypto (USDT)' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSizerMode(m.id as 'stocks' | 'forex' | 'crypto')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all active:scale-[0.97] ${
                sizerMode === m.id
                  ? 'bg-primary text-black border-primary'
                  : 'bg-white/5 border-white/10 text-text-secondary hover:bg-white/10'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
            <div>
              <label className="text-text-muted block mb-1">Account Size ({sym})</label>
              <input type="number" value={sCap} onChange={(e) => setSCap(e.target.value)} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white tabular-nums" />
            </div>
            <div>
              <label className="text-text-muted block mb-1">Risk per Trade (%)</label>
              <input type="number" step="0.1" value={sRiskPct} onChange={(e) => setSRiskPct(e.target.value)} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white tabular-nums" />
            </div>
            <div>
              <label className="text-text-muted block mb-1">Leverage (1:N)</label>
              <input type="number" value={sLev} onChange={(e) => setSLev(e.target.value)} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white tabular-nums" />
            </div>
            <div>
              <label className="text-text-muted block mb-1">Entry Price</label>
              <input type="number" step="any" value={sEntry} onChange={(e) => setSEntry(e.target.value)} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white tabular-nums" />
            </div>
            <div>
              <label className="text-text-muted block mb-1">Stop-Loss Price</label>
              <input type="number" step="any" value={sStop} onChange={(e) => setSStop(e.target.value)} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white tabular-nums" />
            </div>
            {sizerMode === 'forex' && (
              <div>
                <label className="text-text-muted block mb-1">Instrument</label>
                <select value={sPair} onChange={(e) => setSPair(e.target.value)} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-2 text-white">
                  {Object.entries(FOREX_CONTRACT_SPECS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
            )}
            {sizerMode === 'stocks' && (
              <>
                <div>
                  <label className="text-text-muted block mb-1">F&O Lot Size</label>
                  <input type="number" value={sLotSize} onChange={(e) => setSLotSize(e.target.value)} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white tabular-nums" />
                </div>
                <label className="col-span-2 flex items-center gap-2 text-text-secondary cursor-pointer pt-1">
                  <input type="checkbox" checked={sRoundLots} onChange={(e) => setSRoundLots(e.target.checked)} />
                  Round quantity down to whole lots
                </label>
              </>
            )}
            {sizerMode === 'crypto' && (
              <div>
                <label className="text-text-muted block mb-1">Fee per side (%)</label>
                <input type="number" step="0.01" value={sFeePct} onChange={(e) => setSFeePct(e.target.value)} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white tabular-nums" />
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-xl bg-black/50 border border-primary/25 p-5 grid grid-cols-2 gap-4 tabular-nums">
            <div>
              <div className="text-[11px] text-text-muted">Recommended Lots</div>
              <div className="text-2xl font-extrabold text-primary">{sizerOut.lots.toFixed(sizerMode === 'forex' ? 2 : 3)}</div>
            </div>
            <div>
              <div className="text-[11px] text-text-muted">Units / Qty</div>
              <div className="text-2xl font-extrabold text-white">{sizerOut.qty.toFixed(sizerMode === 'stocks' ? 0 : 3)}</div>
            </div>
            <div>
              <div className="text-[11px] text-text-muted">Risk Budget</div>
              <div className="text-base font-bold text-danger">{sym}{sizerOut.riskBudget.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-[11px] text-text-muted">Effective Risk</div>
              <div className="text-base font-bold text-white">{sizerOut.effRisk.toFixed(2)}%</div>
            </div>
            <div>
              <div className="text-[11px] text-text-muted">Est. Margin</div>
              <div className="text-base font-bold text-white">{sym}{sizerOut.margin.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-[11px] text-text-muted">Est. Fees (RT)</div>
              <div className="text-base font-bold text-amber-300">{sym}{sizerOut.fees.toFixed(2)}</div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
