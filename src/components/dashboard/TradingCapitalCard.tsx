import React, { useState } from 'react';
import { Edit3, DollarSign, Shield, Wallet, Award, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { CurrencyDisplay } from '../ui/CurrencyDisplay';
import { clsx } from 'clsx';
import toast from 'react-hot-toast';
import { parseMoneyToCents, centsToNumber } from '../../utils/money';
import { PROP_FIRMS, getPropFirm, getPropFirmModel } from '../../data/propFirms';
import type { TradingAccount } from '../../types/trading';

interface TradingCapitalCardProps {
  capital: number;
  onCapitalUpdate: (newCapital: number) => void;
  totalPnL: number;
  activeAccount?: TradingAccount;
  onUpdateAccount?: (account: TradingAccount) => void;
  todayPnL?: number;
  usdToInrRate?: number;
}

export const TradingCapitalCard: React.FC<TradingCapitalCardProps> = ({
  capital,
  onCapitalUpdate,
  totalPnL,
  activeAccount,
  onUpdateAccount,
  todayPnL = 0,
  usdToInrRate = 85.7,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [tempCapital, setTempCapital] = useState('');
  const [showTerms, setShowTerms] = useState(false);

  const isFunded = activeAccount?.fundingType === 'funded';
  const firm = getPropFirm(activeAccount?.propFirmId);
  const model = getPropFirmModel(activeAccount?.propFirmId, activeAccount?.propModelId);

  const baseCapital = isFunded ? (activeAccount?.initialCapital || capital) : (capital ?? 0);
  const currentCapital = baseCapital + (totalPnL ?? 0);
  const pnlColor = totalPnL > 0 ? 'text-[#34D399]' : totalPnL < 0 ? 'text-danger' : 'text-text-primary';

  const handleSave = () => {
    const cents = parseMoneyToCents(tempCapital);
    const newCapital = centsToNumber(cents);
    if (Number.isFinite(newCapital) && newCapital >= 0) {
      onCapitalUpdate(newCapital);
      if (activeAccount && onUpdateAccount) {
        onUpdateAccount({ ...activeAccount, initialCapital: newCapital });
      }
      setIsEditing(false);
    } else {
      toast.error('Please enter a valid capital amount.');
    }
  };

  const setFundingMode = (mode: 'own' | 'funded') => {
    if (!activeAccount || !onUpdateAccount) return;
    if (mode === 'own') {
      onUpdateAccount({
        ...activeAccount,
        fundingType: 'own',
        propFirmId: undefined,
        propModelId: undefined,
        profitSplitPct: undefined,
        dailyLossLimitPct: undefined,
        maxDrawdownPct: undefined,
        drawdownType: undefined,
        profitTargetPct: undefined,
      });
      toast.success('Switched to Own Capital');
    } else {
      const defFirm = PROP_FIRMS[0];
      const defModel = defFirm.models[0];
      const defSize = defModel.sizes[2] || defModel.sizes[0];
      onUpdateAccount({
        ...activeAccount,
        fundingType: 'funded',
        name: `${defFirm.name} $${(defSize / 1000).toFixed(0)}K`,
        propFirmId: defFirm.id,
        propModelId: defModel.id,
        initialCapital: defSize,
        defaultLeverage: defModel.leverageFx,
        profitSplitPct: defModel.profitSplitPct,
        dailyLossLimitPct: defModel.dailyLossPct,
        maxDrawdownPct: defModel.maxDrawdownPct,
        drawdownType: defModel.drawdownType,
        profitTargetPct: defModel.profitTargetPct,
      });
      onCapitalUpdate(defSize);
    }
  };

  const handleSelectFirm = (firmId: string) => {
    if (!activeAccount || !onUpdateAccount) return;
    const f = getPropFirm(firmId);
    if (!f) return;
    const m = f.models[0];
    const size = m.sizes[Math.min(2, m.sizes.length - 1)];
    onUpdateAccount({
      ...activeAccount,
      fundingType: 'funded',
      name: `${f.name} $${size >= 1000 ? `${size / 1000}K` : size}`,
      propFirmId: f.id,
      propModelId: m.id,
      initialCapital: size,
      defaultLeverage: m.leverageFx,
      profitSplitPct: m.profitSplitPct,
      dailyLossLimitPct: m.dailyLossPct,
      maxDrawdownPct: m.maxDrawdownPct,
      drawdownType: m.drawdownType,
      profitTargetPct: m.profitTargetPct,
      market: f.category === 'futures' ? 'indices' : 'forex',
      broker: f.category === 'cfd' ? 'mt5' : 'other',
    });
    onCapitalUpdate(size);
  };

  const handleSelectModel = (modelId: string) => {
    if (!activeAccount || !onUpdateAccount || !firm) return;
    const m = getPropFirmModel(firm.id, modelId);
    if (!m) return;
    const size = m.sizes.includes(activeAccount.initialCapital) ? activeAccount.initialCapital : m.sizes[0];
    onUpdateAccount({
      ...activeAccount,
      name: `${firm.name} ${m.name} $${size >= 1000 ? `${size / 1000}K` : size}`,
      propModelId: m.id,
      initialCapital: size,
      defaultLeverage: m.leverageFx,
      profitSplitPct: m.profitSplitPct,
      dailyLossLimitPct: m.dailyLossPct,
      maxDrawdownPct: m.maxDrawdownPct,
      drawdownType: m.drawdownType,
      profitTargetPct: m.profitTargetPct,
    });
    onCapitalUpdate(size);
  };

  const handleSelectSize = (size: number) => {
    if (!activeAccount || !onUpdateAccount || !firm || !model) return;
    onUpdateAccount({
      ...activeAccount,
      name: `${firm.name} $${size >= 1000 ? `${size / 1000}K` : size}`,
      initialCapital: size,
    });
    onCapitalUpdate(size);
    toast.success(`${firm.name} ${model.name} $${size.toLocaleString()} active`);
  };

  const dailyLimitAmount = isFunded && model
    ? (model.dailyLossFixedBySize?.[baseCapital] ?? (model.dailyLossPct ? (baseCapital * model.dailyLossPct) / 100 : 0))
    : 0;
  const dailyRemaining = Math.max(0, dailyLimitAmount + Math.min(0, todayPnL));
  const maxDdAmount = isFunded && model
    ? (model.maxDrawdownFixedBySize?.[baseCapital] ?? (baseCapital * model.maxDrawdownPct) / 100)
    : 0;
  const targetAmount = isFunded && model?.profitTargetPct ? (baseCapital * model.profitTargetPct) / 100 : 0;
  const traderSplit = activeAccount?.profitSplitPct ?? model?.profitSplitPct ?? 80;
  const traderShare = totalPnL > 0 ? totalPnL * (traderSplit / 100) : 0;

  return (
    <section className="glass-card p-4 sm:p-6 space-y-4">
      {/* Top Row: Label + Capital Number on left, Own/Funded Switch on right */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#141923] border border-white/[0.08] flex items-center justify-center shrink-0">
            {isFunded ? <Award className="w-5 h-5 text-[#34D399]" /> : <DollarSign className="w-5 h-5 text-[#34D399]" />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-xs sm:text-sm font-medium text-text-secondary truncate">
                {isFunded && firm ? `${firm.name} · ${model?.name || ''}` : 'Current Capital'}
              </p>
              {!isEditing && !isFunded && (
                <button
                  type="button"
                  onClick={() => { setTempCapital(String(baseCapital)); setIsEditing(true); }}
                  className="p-1 rounded-md text-text-muted hover:text-text-primary hover:bg-white/[0.06] transition-colors"
                  aria-label="Edit initial capital"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {isEditing ? (
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <input
                  type="text"
                  inputMode="decimal"
                  value={tempCapital}
                  onChange={(e) => setTempCapital(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                  autoFocus
                  className="h-9 w-40 rounded-lg border border-white/15 px-3 text-base font-bold tabular-nums"
                  placeholder="5000"
                />
                <button type="button" onClick={handleSave} className="primary-button h-9 px-3.5 text-xs">Save</button>
                <button type="button" onClick={() => setIsEditing(false)} className="secondary-button h-9 px-3 text-xs">Cancel</button>
              </div>
            ) : (
              <div className={clsx('mt-0.5', pnlColor)}>
                <AnimatedNumber
                  value={currentCapital}
                  formatter={() => ''}
                  children={(animatedValue) => (
                    <CurrencyDisplay
                      value={animatedValue}
                      className="text-3xl sm:text-4xl font-bold tracking-tight tabular-nums"
                      inrContainerClassName="flex-row items-baseline gap-2 flex-wrap"
                    />
                  )}
                />
              </div>
            )}
            <p className="text-[11px] text-text-muted mt-0.5">
              {isFunded ? `${traderSplit}% split · Auto firm fees` : 'Initial capital + realized P&L'}
            </p>
          </div>
        </div>

        {activeAccount && onUpdateAccount && (
          <div className="flex items-center p-1 rounded-full bg-white/[0.04] border border-white/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] text-xs self-start md:self-center shrink-0">
            <button
              type="button"
              onClick={() => setFundingMode('own')}
              className={`h-8 px-3.5 rounded-full font-medium flex items-center gap-1.5 whitespace-nowrap transition-all duration-200 active:scale-[0.96] ${
                !isFunded ? 'bg-white/[0.14] text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]' : 'text-text-muted hover:text-text-secondary'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              Own Capital
            </button>
            <button
              type="button"
              onClick={() => setFundingMode('funded')}
              className={`h-8 px-3.5 rounded-full font-medium flex items-center gap-1.5 whitespace-nowrap transition-all duration-200 active:scale-[0.96] ${
                isFunded ? 'bg-gradient-to-r from-[#34D399] to-[#10B981] text-[#03150E] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_6px_16px_-6px_rgba(16,185,129,0.65)]' : 'text-text-muted hover:text-text-secondary'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Funded
            </button>
          </div>
        )}
      </div>

      {/* Cascading Firm / Model / Size row */}
      {isFunded && activeAccount && onUpdateAccount && (
        <div className="space-y-3.5 pt-3.5 border-t border-white/[0.08]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div>
              <label className="text-[11px] text-text-muted block mb-1 pl-1">Prop Firm</label>
              <select
                value={firm?.id || PROP_FIRMS[0].id}
                onChange={(e) => handleSelectFirm(e.target.value)}
                className="w-full h-9 rounded-xl border border-white/10 px-3 text-xs font-medium"
              >
                {PROP_FIRMS.map((f) => (
                  <option key={f.id} value={f.id}>{f.name} ({f.category.toUpperCase()})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-text-muted block mb-1 pl-1">Account Type</label>
              <select
                value={model?.id || firm?.models[0].id}
                onChange={(e) => handleSelectModel(e.target.value)}
                className="w-full h-9 rounded-xl border border-white/10 px-3 text-xs font-medium"
              >
                {(firm?.models || []).map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-text-muted block mb-1 pl-1">Account Size</label>
              <select
                value={baseCapital}
                onChange={(e) => handleSelectSize(Number(e.target.value))}
                className="w-full h-9 rounded-xl border border-white/10 px-3 text-xs font-semibold tabular-nums"
              >
                {(model?.sizes || [baseCapital]).map((sz) => (
                  <option key={sz} value={sz}>
                    ${sz.toLocaleString()} (₹{Math.round(sz * usdToInrRate).toLocaleString('en-IN')})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {model && firm && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs tabular-nums">
                <div className="p-3.5 rounded-2xl bg-white/[0.035] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                  <div className="text-[11px] text-text-muted">Daily Loss Limit</div>
                  <div className="font-semibold text-text-primary mt-0.5">
                    {dailyLimitAmount > 0 ? `$${dailyRemaining.toLocaleString()} left` : 'None'}
                  </div>
                  {dailyLimitAmount > 0 && (
                    <div className="text-[10px] text-text-muted">of ${dailyLimitAmount.toLocaleString()}</div>
                  )}
                </div>
                <div className="p-3.5 rounded-2xl bg-white/[0.035] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                  <div className="text-[11px] text-text-muted">Max DD ({model.drawdownType.replace('_', ' ')})</div>
                  <div className="font-semibold text-text-primary mt-0.5">${maxDdAmount.toLocaleString()}</div>
                  <div className="text-[10px] text-text-muted">{model.maxDrawdownPct}% limit</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/[0.035] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                  <div className="text-[11px] text-text-muted">{targetAmount > 0 ? 'Phase 1 Target' : 'Funding Status'}</div>
                  <div className="font-semibold text-text-primary mt-0.5">
                    {targetAmount > 0 ? `${totalPnL < 0 ? '-' : ''}$${Math.abs(totalPnL).toLocaleString(undefined, { maximumFractionDigits: 0 })} / $${targetAmount.toLocaleString()}` : 'Instant Funded'}
                  </div>
                  {targetAmount > 0 && (
                    <div className="text-[10px] text-text-muted">{Math.max(0, Math.min(100, (totalPnL / targetAmount) * 100)).toFixed(0)}% complete</div>
                  )}
                </div>
                <div className="p-3.5 rounded-2xl bg-white/[0.035] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                  <div className="text-[11px] text-text-muted">Your Payout ({traderSplit}%)</div>
                  <div className={`font-semibold mt-0.5 ${traderShare > 0 ? 'text-[#34D399]' : 'text-text-primary'}`}>
                    ${traderShare.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] text-text-muted">₹{Math.round(traderShare * usdToInrRate).toLocaleString('en-IN')}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowTerms((v) => !v)}
                className="text-[11px] font-medium text-text-secondary hover:text-text-primary flex items-center gap-1.5 transition-colors"
              >
                <Info className="w-3.5 h-3.5 text-text-muted" />
                <span>{firm.name} fee schedule & rules</span>
                {showTerms ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showTerms && (
                <div className="p-3 rounded-lg bg-[#0A0D13] border border-white/[0.07] text-[11px] text-text-secondary space-y-1 leading-relaxed">
                  <p><strong className="text-text-primary">Commissions:</strong> {model.fees.notes}</p>
                  <p>
                    <strong className="text-text-primary">Leverage:</strong> FX 1:{model.leverageFx} · Metals 1:{model.leverageMetals} · Indices 1:{model.leverageIndices} · Crypto 1:{model.leverageCrypto}
                  </p>
                  <p>
                    <strong className="text-text-primary">Rules:</strong> Weekend Holding: {model.weekendHolding ? 'Allowed' : 'No'} · News Trading: {model.newsTrading ? 'Allowed' : 'Restricted'}
                    {model.consistencyRulePct ? ` · Consistency: ${model.consistencyRulePct}%` : ''} · {firm.platforms.join(', ')}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
};
