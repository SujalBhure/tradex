import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Settings, Wallet, Plus, Trash2, Download, FileSpreadsheet, Bell, Layers, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import type { BaseCurrency, BrokerId, MarketType, Trade, TradingAccount, UserTradingDefaults } from '../../types/trading';
import { BROKER_LABELS, CRYPTO_EXCHANGES, INDIAN_BROKERS, MARKET_LABELS } from '../../utils/market';
import { loadUserDefaults, saveAccounts, saveUserDefaults } from '../../utils/accountsStorage';
import { exportItr3TaxPack, exportScheduleVdaPack, exportToExcelWorkbook, exportTradesToCsv } from '../../utils/excelExportImport';
import { PROP_FIRMS, getPropFirm, getPropFirmModel } from '../../data/propFirms';

interface SettingsViewProps {
  userId?: string | null;
  userEmail?: string | null;
  trades: Trade[];
  accounts: TradingAccount[];
  onAccountsChange: (next: TradingAccount[]) => void;
  usdToInrRate: number;
  onUpdateExchangeRate: (rate: number) => Promise<void>;
  onOpenMT5: () => void;
  onOpenImport: () => void;
  capital: number;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  userId,
  userEmail,
  trades,
  accounts,
  onAccountsChange,
  usdToInrRate,
  onUpdateExchangeRate,
  onOpenMT5,
  onOpenImport,
  capital,
}) => {
  const [section, setSection] = useState<'accounts' | 'brokers' | 'defaults' | 'exports' | 'prefs'>('accounts');
  const [defaults, setDefaults] = useState<UserTradingDefaults>(() => ({
    ...loadUserDefaults(userId),
    usdToInrRate,
  }));

  const [newFundingType, setNewFundingType] = useState<'own' | 'funded'>('funded');
  const [newFirmId, setNewFirmId] = useState(PROP_FIRMS[0].id);
  const [newModelId, setNewModelId] = useState(PROP_FIRMS[0].models[0].id);
  const [newSize, setNewSize] = useState(PROP_FIRMS[0].models[0].sizes[2] || 25000);
  const [newName, setNewName] = useState('');
  const [newBroker, setNewBroker] = useState<BrokerId>('mt5');
  const [newMarket, setNewMarket] = useState<MarketType>('forex');
  const [newCurrency, setNewCurrency] = useState<BaseCurrency>('USD');
  const [newCap, setNewCap] = useState('5000');

  const selectedFirm = getPropFirm(newFirmId) || PROP_FIRMS[0];
  const selectedModel = getPropFirmModel(selectedFirm.id, newModelId) || selectedFirm.models[0];

  const handleAddAccount = () => {
    let acc: TradingAccount;
    if (newFundingType === 'funded') {
      acc = {
        id: `acc_${Date.now().toString(36)}`,
        name: newName.trim() || `${selectedFirm.name} ${selectedModel.name} $${newSize >= 1000 ? `${newSize / 1000}K` : newSize}`,
        broker: selectedFirm.category === 'cfd' ? 'mt5' : 'other',
        market: selectedFirm.category === 'futures' ? 'indices' : 'forex',
        baseCurrency: 'USD',
        initialCapital: newSize,
        defaultLeverage: selectedModel.leverageFx,
        feeRate: 0,
        isActive: true,
        createdAt: new Date().toISOString(),
        fundingType: 'funded',
        propFirmId: selectedFirm.id,
        propModelId: selectedModel.id,
        profitSplitPct: selectedModel.profitSplitPct,
        dailyLossLimitPct: selectedModel.dailyLossPct,
        maxDrawdownPct: selectedModel.maxDrawdownPct,
        drawdownType: selectedModel.drawdownType,
        profitTargetPct: selectedModel.profitTargetPct,
      };
    } else {
      if (!newName.trim()) {
        toast.error('Enter an account name.');
        return;
      }
      acc = {
        id: `acc_${Date.now().toString(36)}`,
        name: newName.trim(),
        broker: newBroker,
        market: newMarket,
        baseCurrency: newCurrency,
        initialCapital: parseFloat(newCap) || 0,
        defaultLeverage: newBroker === 'mt5' ? 100 : newMarket === 'crypto' ? 25 : 5,
        feeRate: 0.0005,
        isActive: true,
        createdAt: new Date().toISOString(),
        fundingType: 'own',
      };
    }
    const next = [...accounts, acc];
    saveAccounts(next, userId);
    onAccountsChange(next);
    setNewName('');
    toast.success(`Added account "${acc.name}"!`);
  };

  const handleDeleteAccount = (id: string) => {
    if (accounts.length <= 1) {
      toast.error('Keep at least one trading account.');
      return;
    }
    const next = accounts.filter((a) => a.id !== id);
    saveAccounts(next, userId);
    onAccountsChange(next);
    toast.success('Account removed.');
  };

  const handleSaveDefaults = async () => {
    saveUserDefaults(defaults, userId);
    if (defaults.usdToInrRate > 0) await onUpdateExchangeRate(defaults.usdToInrRate);
    toast.success('Trading defaults saved!');
  };

  const nav = [
    { id: 'accounts', label: 'Accounts & Funded', icon: Wallet },
    { id: 'brokers', label: 'Prop Firms & MT5', icon: Layers },
    { id: 'defaults', label: 'Defaults & Profile', icon: Settings },
    { id: 'exports', label: 'Tax & Data Exports', icon: FileSpreadsheet },
    { id: 'prefs', label: 'Notifications', icon: Bell },
  ] as const;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-3 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1">
        {nav.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`shrink-0 lg:w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 transition-all active:scale-[0.98] ${
                section === item.id ? 'bg-primary text-black border-primary' : 'bg-background-card border-white/10 text-text-secondary hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="lg:col-span-9 space-y-4">
        {section === 'accounts' && (
          <div className="glass-card p-5 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-white">Accounts — Own Capital & Funded Prop Firms</h2>
              <p className="text-xs text-text-muted">Add your Funded accounts (FundingPips, FTMO, Lucid Trading, FundedSquad, FundedNext, The5ers, Topstep & more) with official commissions & drawdown rules.</p>
            </div>

            <div className={`grid grid-cols-1 ${accounts.length > 1 ? 'md:grid-cols-2' : ''} gap-3`}>
              {accounts.map((acc) => {
                const firm = getPropFirm(acc.propFirmId);
                return (
                  <div key={acc.id} className="p-4 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white truncate">{acc.name}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${acc.fundingType === 'funded' ? 'bg-primary/20 text-primary' : 'bg-white/10 text-text-secondary'}`}>
                          {acc.fundingType === 'funded' ? 'FUNDED' : 'OWN'}
                        </span>
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5">
                        {firm ? `${firm.name} · ${acc.profitSplitPct ?? 80}% split` : `${BROKER_LABELS[acc.broker]} · ${MARKET_LABELS[acc.market]}`} · {acc.baseCurrency}
                      </div>
                      <div className="text-xs text-primary font-semibold tabular-nums mt-0.5">
                        {acc.baseCurrency === 'INR' ? '₹' : '$'}{acc.initialCapital.toLocaleString()}
                      </div>
                    </div>
                    <button type="button" onClick={() => handleDeleteAccount(acc.id)} className="p-2 rounded-lg text-text-muted hover:text-danger hover:bg-danger/10 shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Add New Account</h3>
                <div className="flex p-1 rounded-xl bg-black/50 border border-white/10 text-xs">
                  <button type="button" onClick={() => setNewFundingType('funded')} className={`px-3 py-1 rounded-lg font-semibold flex items-center gap-1 ${newFundingType === 'funded' ? 'bg-primary text-black' : 'text-text-muted'}`}>
                    <Shield className="w-3.5 h-3.5" /> Funded Account
                  </button>
                  <button type="button" onClick={() => setNewFundingType('own')} className={`px-3 py-1 rounded-lg font-semibold flex items-center gap-1 ${newFundingType === 'own' ? 'bg-primary text-black' : 'text-text-muted'}`}>
                    <Wallet className="w-3.5 h-3.5" /> Own Capital
                  </button>
                </div>
              </div>

              {newFundingType === 'funded' ? (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <select
                      value={selectedFirm.id}
                      onChange={(e) => {
                        const f = getPropFirm(e.target.value) || PROP_FIRMS[0];
                        setNewFirmId(f.id);
                        setNewModelId(f.models[0].id);
                        setNewSize(f.models[0].sizes[0]);
                      }}
                      className="rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-2 text-white"
                    >
                      {PROP_FIRMS.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.category.toUpperCase()})</option>)}
                    </select>
                    <select
                      value={selectedModel.id}
                      onChange={(e) => {
                        const m = getPropFirmModel(selectedFirm.id, e.target.value) || selectedFirm.models[0];
                        setNewModelId(m.id);
                        if (!m.sizes.includes(newSize)) setNewSize(m.sizes[0]);
                      }}
                      className="rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-2 text-white"
                    >
                      {selectedFirm.models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                    <select
                      value={newSize}
                      onChange={(e) => setNewSize(Number(e.target.value))}
                      className="rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-2 text-white font-semibold tabular-nums"
                    >
                      {selectedModel.sizes.map((s) => <option key={s} value={s}>${s.toLocaleString()}</option>)}
                    </select>
                    <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Optional nickname" className="rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white" />
                  </div>
                  <div className="p-3 rounded-xl bg-primary/[0.05] border border-primary/20 text-[11px] text-text-secondary">
                    <strong className="text-white">{selectedFirm.name} · {selectedModel.name}:</strong> {selectedModel.fees.notes}
                    <span className="ml-2 text-primary font-semibold">Split: {selectedModel.profitSplitPct}% · Max DD: {selectedModel.maxDrawdownPct}% ({selectedModel.drawdownType})</span>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                  <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Personal MT5" className="rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white" />
                  <select value={newBroker} onChange={(e) => setNewBroker(e.target.value as BrokerId)} className="rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-2 text-white">
                    {(['mt5', ...INDIAN_BROKERS, ...CRYPTO_EXCHANGES.filter((x) => x !== 'delta_india'), 'manual'] as BrokerId[]).map((b) => (
                      <option key={b} value={b}>{BROKER_LABELS[b]}</option>
                    ))}
                  </select>
                  <select value={newMarket} onChange={(e) => setNewMarket(e.target.value as MarketType)} className="rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-2 text-white">
                    {(Object.keys(MARKET_LABELS) as MarketType[]).map((m) => (
                      <option key={m} value={m}>{MARKET_LABELS[m]}</option>
                    ))}
                  </select>
                  <select value={newCurrency} onChange={(e) => setNewCurrency(e.target.value as BaseCurrency)} className="rounded-lg bg-[#12161f] border border-white/15 px-2.5 py-2 text-white">
                    <option value="USD">USD</option><option value="INR">INR</option><option value="EUR">EUR</option><option value="GBP">GBP</option><option value="USDT">USDT</option>
                  </select>
                  <input type="number" value={newCap} onChange={(e) => setNewCap(e.target.value)} placeholder="Capital" className="rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white" />
                </div>
              )}

              <button type="button" onClick={handleAddAccount} className="primary-button px-4 py-2 text-xs flex items-center gap-1.5 active:scale-[0.97]">
                <Plus className="w-4 h-4" />
                Add Account
              </button>
            </div>
          </div>
        )}

        {section === 'brokers' && (
          <div className="glass-card p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-white">MT5, Funded Prop Firms ({PROP_FIRMS.length}) & CSV Brokers</h2>
                <p className="text-xs text-text-muted">Official researched commission schedules and rules built straight into TradeX.</p>
              </div>
              <button type="button" onClick={onOpenMT5} className="primary-button px-3.5 py-2 text-xs flex items-center gap-1.5">
                <Layers className="w-4 h-4" /> Open MT5 Hub
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {PROP_FIRMS.map((firm) => (
                <div key={firm.id} className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{firm.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/15 text-primary uppercase font-bold">{firm.category}</span>
                  </div>
                  <p className="text-[11px] text-text-secondary leading-relaxed">{firm.termsSummary}</p>
                  <p className="text-[10px] text-text-muted font-mono">Platforms: {firm.platforms.join(' · ')}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <h3 className="text-xs font-mono uppercase tracking-wider text-text-muted">Broker CSV / XLSX Import Presets</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {[...INDIAN_BROKERS, ...CRYPTO_EXCHANGES.filter((b) => b !== 'delta_india')].map((b) => (
                  <button key={b} type="button" onClick={onOpenImport} className="p-3 rounded-xl bg-black/40 border border-white/10 hover:border-primary/40 text-left">
                    <div className="text-xs font-bold text-white">{BROKER_LABELS[b]}</div>
                    <div className="text-[10px] text-primary mt-0.5">Import CSV/XLSX →</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {section === 'defaults' && (
          <div className="glass-card p-5 space-y-4">
            <h2 className="text-lg font-bold text-white">Profile & Trading Defaults</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div><label className="text-text-muted block mb-1">Display Name</label><input value={defaults.displayName} onChange={(e) => setDefaults((d) => ({ ...d, displayName: e.target.value }))} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white" /></div>
              <div><label className="text-text-muted block mb-1">Age (optional)</label><input type="number" value={defaults.age ?? ''} onChange={(e) => setDefaults((d) => ({ ...d, age: parseInt(e.target.value, 10) || undefined }))} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white" /></div>
              <div><label className="text-text-muted block mb-1">Default Risk per Trade (%)</label><input type="number" step="0.1" value={defaults.defaultRiskPercent} onChange={(e) => setDefaults((d) => ({ ...d, defaultRiskPercent: parseFloat(e.target.value) || 1 }))} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white" /></div>
              <div><label className="text-text-muted block mb-1">USD / INR Conversion Rate</label><input type="number" step="0.01" value={defaults.usdToInrRate} onChange={(e) => setDefaults((d) => ({ ...d, usdToInrRate: parseFloat(e.target.value) || 85.7 }))} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white" /></div>
              <div className="sm:col-span-2"><label className="text-text-muted block mb-1">Monthly P&L Goal</label><input type="number" value={defaults.monthlyPnlGoal} onChange={(e) => setDefaults((d) => ({ ...d, monthlyPnlGoal: parseFloat(e.target.value) || 0 }))} className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-white" /></div>
            </div>
            <button type="button" onClick={handleSaveDefaults} className="primary-button px-5 py-2 text-xs">Save Defaults</button>
          </div>
        )}

        {section === 'exports' && (
          <div className="glass-card p-5 space-y-4">
            <h2 className="text-lg font-bold text-white">One-Click Tax & Journal Exports</h2>
            <p className="text-xs text-text-muted">Calculated using your saved USD/INR rate (₹{usdToInrRate}/$). All free, zero caps.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button type="button" onClick={() => exportItr3TaxPack(trades, usdToInrRate)} className="p-4 rounded-xl bg-[#141923] border border-white/[0.08] hover:border-primary/50 text-left space-y-1 transition-colors">
                <div className="text-sm font-semibold text-white flex items-center gap-2"><Download className="w-4 h-4 text-[#34D399]" /> ITR-3 Tax Pack (.xlsx)</div>
                <p className="text-[11px] text-text-muted">Schedule CG / Intraday / F&O turnover + full fee ledger in INR.</p>
              </button>
              <button type="button" onClick={() => exportScheduleVdaPack(trades, usdToInrRate)} className="p-4 rounded-xl bg-[#141923] border border-white/[0.08] hover:border-primary/50 text-left space-y-1 transition-colors">
                <div className="text-sm font-semibold text-white flex items-center gap-2"><Download className="w-4 h-4 text-[#34D399]" /> Crypto Schedule VDA (.xlsx)</div>
                <p className="text-[11px] text-text-muted">Cost, transfer value, fees, gross/net P&L, est. 1% TDS & 30% tax estimate.</p>
              </button>
              <button type="button" onClick={() => exportToExcelWorkbook({ trades, capital, userEmail })} className="p-4 rounded-xl bg-[#141923] border border-white/[0.08] hover:border-white/20 text-left space-y-1 transition-colors">
                <div className="text-sm font-semibold text-white flex items-center gap-2"><FileSpreadsheet className="w-4 h-4 text-text-secondary" /> Full Workbook (.xlsx)</div>
                <p className="text-[11px] text-text-muted">Trades, Summary, Trading Notes & Self Journal sheets.</p>
              </button>
              <button type="button" onClick={() => exportTradesToCsv(trades)} className="p-4 rounded-xl bg-[#141923] border border-white/[0.08] hover:border-white/20 text-left space-y-1 transition-colors">
                <div className="text-sm font-semibold text-white flex items-center gap-2"><Download className="w-4 h-4 text-text-secondary" /> Full History (.csv)</div>
                <p className="text-[11px] text-text-muted">Universal CSV backup with setup, emotions, market, broker & ticket columns.</p>
              </button>
            </div>
          </div>
        )}

        {section === 'prefs' && (
          <div className="glass-card p-5 space-y-4">
            <h2 className="text-lg font-bold text-white">Notifications</h2>
            <div className="space-y-2.5 text-xs">
              {[
                { key: 'dailyPlan', label: 'Daily Plan Prompt (9:00 AM IST)' },
                { key: 'closeDay', label: 'Close-Your-Day Check (3:45 PM IST)' },
                { key: 'weeklyDigest', label: 'Weekly Process Digest (Sunday)' },
                { key: 'monthlyLeakReport', label: 'Monthly Leak Report (1st of month)' },
              ].map((item) => (
                <label key={item.key} className="flex items-center justify-between p-3 rounded-xl bg-black/40 border border-white/10 cursor-pointer">
                  <span className="text-white font-medium">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={defaults.emailPrefs[item.key as keyof UserTradingDefaults['emailPrefs']]}
                    onChange={(e) => {
                      const next = { ...defaults, emailPrefs: { ...defaults.emailPrefs, [item.key]: e.target.checked } };
                      setDefaults(next);
                      saveUserDefaults(next, userId);
                    }}
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
