import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart3, BookOpen, Plus, ShieldAlert, Menu, X,
  CalendarCheck, Award, Calculator, Layers, Upload, Settings,
} from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onOpenLogTrade: () => void;
  onOpenMT5: () => void;
  onOpenImport: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onTabChange,
  onOpenLogTrade,
  onOpenMT5,
  onOpenImport,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const navigate = (tab: string) => {
    setMoreOpen(false);
    onTabChange(tab);
  };

  const renderNavBtn = (id: string, label: string, Icon: React.ComponentType<{ className?: string }>, isActive: boolean, onClick: () => void) => (
    <button
      key={id}
      type="button"
      onClick={onClick}
      className={`relative h-12 rounded-2xl flex flex-col items-center justify-center gap-0.5 active:scale-[0.92] transition-transform ${
        isActive ? 'text-[#34D399]' : 'text-text-muted'
      }`}
    >
      {isActive && (
        <motion.span
          layoutId="mobile-nav-pill"
          transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.7 }}
          className="absolute inset-x-1 inset-y-1 rounded-2xl bg-emerald-400/[0.12] border border-emerald-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]"
        />
      )}
      <Icon className="relative z-10 w-[18px] h-[18px]" />
      <span className="relative z-10 text-[10px] font-medium leading-none">{label}</span>
    </button>
  );

  const isMoreActive = ['plan', 'review', 'calculator', 'settings'].includes(activeTab);

  return (
    <>
      <nav
        aria-label="Primary Mobile Navigation"
        className="lg:hidden fixed left-3 right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 pointer-events-none"
      >
        <div className="pointer-events-auto mx-auto max-w-md h-16 px-2 rounded-[30px] glass-pill-bar grid grid-cols-5 items-center">
          {renderNavBtn('dashboard', 'Stats', BarChart3, activeTab === 'dashboard', () => navigate('dashboard'))}
          {renderNavBtn('journal', 'Journal', BookOpen, activeTab === 'journal', () => navigate('journal'))}

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={onOpenLogTrade}
              className="w-12 h-12 -mt-5 rounded-full bg-gradient-to-br from-[#34D399] via-[#10B981] to-[#06B6D4] text-[#03150E] flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_12px_28px_-6px_rgba(16,185,129,0.75),0_0_0_4px_rgba(7,11,18,0.85)] active:scale-[0.9] transition-transform"
              aria-label="Log trade"
            >
              <Plus className="w-5 h-5 stroke-[2.6]" />
            </button>
          </div>

          {renderNavBtn('leaks', 'Leaks', ShieldAlert, activeTab === 'leaks', () => navigate('leaks'))}
          {renderNavBtn('more', 'More', Menu, isMoreActive && !moreOpen, () => setMoreOpen(true))}
        </div>
      </nav>

      <AnimatePresence>
        {moreOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="lg:hidden fixed inset-0 z-[1050] bg-black/65 backdrop-blur-md flex items-end"
            onClick={() => setMoreOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 36, mass: 0.85 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-[30px] modal-content border-b-0 border-x-0 p-5 pb-safe space-y-4 max-h-[82dvh] overflow-y-auto"
            >
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1 mb-1" />
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-text-primary">Quick Navigation</h3>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center bg-white/[0.07] border border-white/10 text-text-muted active:scale-[0.92] transition-transform"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: 'MT5 Hub', sub: 'HTML/CSV & EA', icon: Layers, onClick: () => { setMoreOpen(false); onOpenMT5(); } },
                  { label: 'Import Hub', sub: '13 Brokers & AI', icon: Upload, onClick: () => { setMoreOpen(false); onOpenImport(); } },
                  { label: 'Daily Plan', sub: 'Morning & close', icon: CalendarCheck, onClick: () => navigate('plan') },
                  { label: 'Weekly Review', sub: '7-card digest', icon: Award, onClick: () => navigate('review') },
                  { label: 'Calculator', sub: 'FX, F&O & Crypto', icon: Calculator, onClick: () => navigate('calculator') },
                  { label: 'Settings', sub: 'Funded, Tax & Prefs', icon: Settings, onClick: () => navigate('settings') },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <motion.button
                      key={item.label}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={item.onClick}
                      className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)] text-left space-y-1.5 hover:bg-white/[0.08] transition-colors"
                    >
                      <Icon className="w-4 h-4 text-[#34D399]" />
                      <div className="font-semibold text-text-primary">{item.label}</div>
                      <div className="text-[11px] text-text-muted">{item.sub}</div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
