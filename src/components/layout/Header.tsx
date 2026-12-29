import React, { Fragment, useEffect, useState } from 'react';
import { Menu, Transition } from '@headlessui/react';
import { motion } from 'framer-motion';
import {
  BookOpen, Calculator, BarChart3, LogOut, User, Download, Smartphone,
  ShieldAlert, Plus, Layers, Settings, Upload, Award, CalendarCheck,
} from 'lucide-react';
import type { TradingAccount } from '../../types/trading';

interface HeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onSignOut: () => void;
  userEmail: string | null;
  usdToInrRate: number;
  onUpdateExchangeRate: (rate: number) => Promise<void>;
  realtimeStatus?: 'connected' | 'syncing' | 'offline';
  onExportExcel?: () => void;
  onOpenMT5?: () => void;
  onOpenImport?: () => void;
  onOpenLogTrade?: () => void;
  isDemo?: boolean;
  accounts?: TradingAccount[];
  activeAccountId?: string;
  onAccountChange?: (id: string) => void;
}

const TradeXMark: React.FC = () => (
  <svg viewBox="0 0 64 64" fill="none" className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 rounded-xl shadow-[0_6px_18px_-6px_rgba(16,185,129,0.65)]">
    <defs>
      <linearGradient id="txMarkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#00FFA3" />
        <stop offset="52%" stopColor="#10B981" />
        <stop offset="100%" stopColor="#06B6D4" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="18" fill="url(#txMarkGrad)" />
    <path
      d="M46 22L32.5 35.5L25.5 28.5L18 36M46 22H36M46 22V32"
      stroke="#03150E"
      strokeWidth="4.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  onSignOut,
  userEmail,
  usdToInrRate,
  onUpdateExchangeRate,
  realtimeStatus,
  onExportExcel,
  onOpenMT5,
  onOpenImport,
  onOpenLogTrade,
  isDemo = false,
  accounts = [],
  activeAccountId = 'all',
  onAccountChange,
}) => {
  const [rateInput, setRateInput] = useState(String(usdToInrRate));

  useEffect(() => {
    setRateInput(String(usdToInrRate));
  }, [usdToInrRate]);

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'journal', label: 'Journal', icon: BookOpen },
    { id: 'leaks', label: 'Leaks', icon: ShieldAlert },
    { id: 'calculator', label: 'Calculator', icon: Calculator },
  ];

  const handleSaveRate = async () => {
    const parsed = Number(rateInput);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    await onUpdateExchangeRate(parsed);
  };

  return (
    <header className="sticky top-0 z-50 pt-safe pointer-events-none">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-3.5">
        <div className="pointer-events-auto glass-pill-bar rounded-full h-14 px-2.5 sm:px-3.5 flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: TradeX Mark + Curved Account Switcher */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0 pl-0.5">
            <button
              type="button"
              onClick={() => onTabChange('dashboard')}
              className="flex items-center gap-2 shrink-0 active:scale-[0.96] transition-transform"
            >
              <TradeXMark />
              <span className="text-[15px] sm:text-base font-bold tracking-tight text-text-primary">
                TradeX
              </span>
            </button>

            {accounts.length > 0 && onAccountChange && (
              <div className="hidden md:flex items-center">
                <select
                  value={activeAccountId}
                  onChange={(e) => onAccountChange(e.target.value)}
                  className="h-8 rounded-full border border-white/10 px-3 text-xs font-medium text-text-primary whitespace-nowrap shrink-0 max-w-[195px] truncate cursor-pointer"
                  title="Switch Trading Account"
                >
                  <option value="all">All Accounts ({accounts.length})</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Center: Curved Glass Track with Spring Sliding Active Pill */}
          <nav className="hidden lg:flex items-center gap-0.5 p-1 rounded-full bg-white/[0.04] border border-white/[0.07]">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`relative h-8 px-3.5 rounded-full text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors active:scale-[0.96] ${
                    isActive
                      ? 'text-text-primary'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.7 }}
                      className="absolute inset-0 rounded-full bg-white/[0.12] border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_-6px_rgba(16,185,129,0.5)]"
                    />
                  )}
                  <Icon className={`relative z-10 w-3.5 h-3.5 ${isActive ? 'text-[#34D399]' : 'text-text-muted'}`} />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Sync Pill, MT5, Primary + Log Trade, Profile Orb */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 pr-0.5">
            {isDemo ? (
              <span className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[11px] font-medium bg-white/[0.05] border border-white/[0.10] text-text-secondary whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                Demo
              </span>
            ) : realtimeStatus ? (
              <span
                className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[11px] font-medium bg-white/[0.04] border border-white/[0.09] text-text-secondary whitespace-nowrap"
                title={realtimeStatus === 'connected' ? 'Cloud Synced' : realtimeStatus === 'syncing' ? 'Syncing' : 'Offline'}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    realtimeStatus === 'connected'
                      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                      : realtimeStatus === 'syncing'
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-slate-500'
                  }`}
                />
                <span className="hidden xl:inline">
                  {realtimeStatus === 'connected' ? 'Synced' : realtimeStatus === 'syncing' ? 'Syncing' : 'Offline'}
                </span>
              </span>
            ) : null}

            {onOpenMT5 && (
              <button
                type="button"
                onClick={onOpenMT5}
                className="secondary-button h-8 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap"
                title="MetaTrader 5 Import & Auto-Export EA"
              >
                <Layers className="w-3.5 h-3.5 text-[#34D399]" />
                <span>MT5</span>
              </button>
            )}

            {onOpenLogTrade && (
              <button
                type="button"
                onClick={onOpenLogTrade}
                className="hidden sm:inline-flex primary-button h-8 px-3.5 text-xs items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                Log Trade
              </button>
            )}

            <Menu as="div" className="relative">
              <Menu.Button
                className="w-8 h-8 rounded-full flex items-center justify-center bg-white/[0.07] border border-white/[0.12] text-text-secondary hover:text-text-primary hover:bg-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition-colors active:scale-[0.94]"
                aria-label="Account Menu"
              >
                <User className="w-4 h-4" />
              </Menu.Button>
              <Transition
                as={Fragment}
                enter="transition ease-out duration-180"
                enterFrom="transform opacity-0 scale-95 -translate-y-1"
                enterTo="transform opacity-100 scale-100 translate-y-0"
                leave="transition ease-out duration-120"
                leaveFrom="transform opacity-100 scale-100 translate-y-0"
                leaveTo="transform opacity-0 scale-95 -translate-y-1"
              >
                <Menu.Items className="actions-menu absolute right-0 mt-3 w-64 origin-top-right p-1.5 z-50">
                  <div className="px-3 py-2 text-xs text-text-secondary truncate border-b border-white/[0.08]">
                    <span className="font-semibold text-text-primary">{userEmail || 'Trader'}</span>
                  </div>

                  {accounts.length > 0 && onAccountChange && (
                    <div className="md:hidden px-3 py-2.5 border-b border-white/[0.08]">
                      <label className="text-[11px] text-text-muted block mb-1.5">Active Account</label>
                      <select
                        value={activeAccountId}
                        onChange={(e) => onAccountChange(e.target.value)}
                        className="w-full h-8 rounded-full border border-white/10 px-3 text-xs"
                      >
                        <option value="all">All Accounts ({accounts.length})</option>
                        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    </div>
                  )}

                  <div className="py-1 space-y-0.5 text-xs">
                    <Menu.Item>
                      <button type="button" onClick={() => onTabChange('plan')} className="flex w-full items-center rounded-xl px-3 py-2 text-text-secondary hover:bg-white/[0.07] hover:text-text-primary transition-colors">
                        <CalendarCheck className="mr-2.5 h-4 w-4 text-text-muted" /> Daily Plan & Close-Day
                      </button>
                    </Menu.Item>
                    <Menu.Item>
                      <button type="button" onClick={() => onTabChange('review')} className="flex w-full items-center rounded-xl px-3 py-2 text-text-secondary hover:bg-white/[0.07] hover:text-text-primary transition-colors">
                        <Award className="mr-2.5 h-4 w-4 text-text-muted" /> Weekly Review (7 Cards)
                      </button>
                    </Menu.Item>
                    {onOpenImport && (
                      <Menu.Item>
                        <button type="button" onClick={onOpenImport} className="flex w-full items-center rounded-xl px-3 py-2 text-text-secondary hover:bg-white/[0.07] hover:text-text-primary transition-colors">
                          <Upload className="mr-2.5 h-4 w-4 text-text-muted" /> Import Hub (13 Brokers)
                        </button>
                      </Menu.Item>
                    )}
                    <Menu.Item>
                      <button type="button" onClick={() => onTabChange('settings')} className="flex w-full items-center rounded-xl px-3 py-2 text-text-secondary hover:bg-white/[0.07] hover:text-text-primary transition-colors">
                        <Settings className="mr-2.5 h-4 w-4 text-text-muted" /> Settings, Funded & Tax
                      </button>
                    </Menu.Item>
                    {onExportExcel && (
                      <Menu.Item>
                        <button type="button" onClick={onExportExcel} className="flex w-full items-center rounded-xl px-3 py-2 text-text-secondary hover:bg-white/[0.07] hover:text-text-primary transition-colors">
                          <Download className="mr-2.5 h-4 w-4 text-text-muted" /> Export Excel (.xlsx)
                        </button>
                      </Menu.Item>
                    )}
                    <Menu.Item>
                      <a
                        href="https://github.com/SujalBhure/tradex/raw/main/TradeX.apk"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-full items-center rounded-xl px-3 py-2 text-[#34D399] hover:bg-emerald-500/10 transition-colors"
                      >
                        <Smartphone className="mr-2.5 h-4 w-4" /> Android App (APK)
                      </a>
                    </Menu.Item>
                  </div>

                  <div className="px-3 py-2.5 border-t border-white/[0.08] space-y-1.5">
                    <p className="text-[11px] text-text-muted">USD to INR rate</p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={rateInput}
                        onChange={(e) => setRateInput(e.target.value)}
                        className="w-full h-8 rounded-full border border-white/10 px-3 text-xs tabular-nums"
                      />
                      <button type="button" onClick={handleSaveRate} className="primary-button h-8 px-3.5 text-xs shrink-0">
                        Save
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-white/[0.08] pt-1">
                    <Menu.Item>
                      <button onClick={onSignOut} className="flex w-full items-center rounded-xl px-3 py-2 text-xs font-medium text-danger hover:bg-rose-500/10 transition-colors">
                        <LogOut className="mr-2 h-4 w-4" /> Sign Out
                      </button>
                    </Menu.Item>
                  </div>
                </Menu.Items>
              </Transition>
            </Menu>
          </div>
        </div>
      </div>
    </header>
  );
};
