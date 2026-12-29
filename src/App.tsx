import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { Toaster, toast, ToastBar } from 'react-hot-toast';
import { X, ClipboardList, Brain, UserCheck, BookOpen, FileText, Download, CheckSquare } from 'lucide-react';
import { Header } from './components/layout/Header';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { WelcomeModal } from './components/auth/WelcomeModal';
import { AuthLayout } from './components/auth/AuthLayout';
import { TradingCapitalCard } from './components/dashboard/TradingCapitalCard';
import { MetricsGrid } from './components/dashboard/MetricsGrid';
import { SetupExpectancyTracker } from './components/dashboard/SetupExpectancyTracker';
import { EdgeAnalyticsPanel, filterTradesByPeriodAndMarket, type PeriodFilter } from './components/dashboard/EdgeAnalyticsPanel';
import { SessionRuleBar } from './components/journal/SessionRuleBar';
import { healSetupsFromTrades, mergeTradingSetups } from './utils/setupCalculations';
import { DailyChecklistView } from './components/checklist/DailyChecklistView';
import { DailyChecklistBanner } from './components/checklist/DailyChecklistBanner';
import { syncDailyChecklistsWithCloud } from './utils/dailyChecklistStorage';
import { loadAccounts, loadDailyPlans, loadPlanRules, saveAccounts } from './utils/accountsStorage';
import { parseUniversalBrokerFile } from './lib/importers/brokerImporters';

import { LoadingSpinner } from './components/ui/LoadingSpinner';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { TradingCapitalCardSkeleton } from './components/ui/TradingCapitalCardSkeleton';
import { MetricsGridSkeleton } from './components/ui/MetricsGridSkeleton';
import { ChartSkeleton } from './components/ui/ChartSkeleton';
import { Trade, TradingMetrics, JournalFilterStatus, TradingSetup, TradingAccount } from './types/trading';
import {
  LOT_SIZES,
  calculateRiskRewardRatio,
  calculatePnL,
  calculateQuantity,
  calculateMargin,
  calculateFees,
  toCamelCase,
  toSnakeCase,
} from './utils/tradingCalculations';
import { localStorageService as localData } from './lib/localStorageService';
import { supabase } from './lib/supabase';
import { supabaseDataService } from './lib/supabaseDataService';
import { secureStorage } from './lib/secureStorage';
import { DEMO_USER_ID, DEMO_CAPITAL, DEMO_TRADES } from './utils/demoData';
import { exportToExcelWorkbook, parseExcelOrCsvFile } from './utils/excelExportImport';
import { ExchangeRateProvider } from './contexts/ExchangeRateContext';
import { MarketType } from './utils/market';
import { initNativeMobile, registerNativeBackHandler } from './utils/nativeMobile';
import { getSelfJournalEntries, getKnowledgeItems, syncTradingNotesWithCloud, syncKnowledgeWithCloud, syncAIChatMessagesWithCloud } from './utils/aiJournalStorage';
import { SelfJournalEntry, KnowledgeItem } from './types/aiJournal';

const PerformanceCharts = React.lazy(() => import('./components/performance/PerformanceCharts'));
const ToolsHubView = React.lazy(() =>
  import('./components/tools/ToolsHubView').then((m) => ({ default: m.ToolsHubView }))
);
const LeakScanView = React.lazy(() =>
  import('./components/leaks/LeakScanView').then((m) => ({ default: m.LeakScanView }))
);
const DailyPlanView = React.lazy(() =>
  import('./components/plan/DailyPlanView').then((m) => ({ default: m.DailyPlanView }))
);
const WeeklyReviewView = React.lazy(() =>
  import('./components/review/WeeklyReviewView').then((m) => ({ default: m.WeeklyReviewView }))
);
const SettingsView = React.lazy(() =>
  import('./components/settings/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const MT5SyncModal = React.lazy(() =>
  import('./components/modals/MT5SyncModal').then((m) => ({ default: m.MT5SyncModal }))
);
const ImportHubModal = React.lazy(() =>
  import('./components/modals/ImportHubModal').then((m) => ({ default: m.ImportHubModal }))
);
const UniversalLogTradeModal = React.lazy(() =>
  import('./components/modals/UniversalLogTradeModal').then((m) => ({ default: m.UniversalLogTradeModal }))
);
const TradeHistoryTable = React.lazy(() =>
  import('./components/journal/TradeHistoryTable').then((m) => ({ default: m.TradeHistoryTable }))
);
const EmptyJournal = React.lazy(() =>
  import('./components/journal/EmptyJournal').then((m) => ({ default: m.EmptyJournal }))
);
const TradingNotesView = React.lazy(() =>
  import('./components/notes/TradingNotesView').then((m) => ({ default: m.TradingNotesView }))
);
const SelfJournalView = React.lazy(() =>
  import('./components/self-journal/SelfJournalView').then((m) => ({ default: m.SelfJournalView }))
);
const KnowledgeHubView = React.lazy(() =>
  import('./components/knowledge-hub/KnowledgeHubView').then((m) => ({ default: m.KnowledgeHubView }))
);
const AddTradeModal = React.lazy(() =>
  import('./components/modals/AddTradeModal').then((m) => ({ default: m.AddTradeModal }))
);
const EditTradeModal = React.lazy(() =>
  import('./components/modals/EditTradeModal').then((m) => ({ default: m.EditTradeModal }))
);
const CloseTradeModal = React.lazy(() =>
  import('./components/modals/CloseTradeModal').then((m) => ({ default: m.CloseTradeModal }))
);
const DeleteConfirmationModal = React.lazy(() =>
  import('./components/modals/DeleteConfirmationModal').then((m) => ({ default: m.DeleteConfirmationModal }))
);
const ResetJournalModal = React.lazy(() =>
  import('./components/modals/ResetJournalModal').then((m) => ({ default: m.ResetJournalModal }))
);
const ManageSetupsModal = React.lazy(() =>
  import('./components/modals/ManageSetupsModal').then((m) => ({ default: m.ManageSetupsModal }))
);
const EXCHANGE_RATE_STORAGE_KEY = 'tradex_usd_to_inr_rate';


function App() {
  const [sessionChecked, setSessionChecked] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const marketMode: MarketType = 'crypto';
  const [usdToInrRate, setUsdToInrRate] = useState<number>(() => {
    const stored = localStorage.getItem(EXCHANGE_RATE_STORAGE_KEY);
    const parsed = stored ? Number(stored) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 85.7;
  });

  const [journalSubTab, setJournalSubTab] = useState<'trades' | 'checklist' | 'mindset' | 'selfJournal' | 'knowledgeHub'>('trades');
  const [selfEntries, setSelfEntries] = useState<SelfJournalEntry[]>(() => getSelfJournalEntries());
  const [knowledgeItems, setKnowledgeItems] = useState<KnowledgeItem[]>(() => getKnowledgeItems());
  const [accounts, setAccounts] = useState<TradingAccount[]>(() => loadAccounts(null, 5000));
  const [activeAccountId, setActiveAccountId] = useState<string>('all');
  const [dashPeriod, setDashPeriod] = useState<PeriodFilter>('all');
  const [dashMarket, setDashMarket] = useState<MarketType | 'all'>('all');
  const [isMT5ModalOpen, setIsMT5ModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isUniversalLogOpen, setIsUniversalLogOpen] = useState(false);
  const [editingUniversalTrade, setEditingUniversalTrade] = useState<Trade | null>(null);
  const [planRules, setPlanRules] = useState<string[]>(() => loadPlanRules(null));

  const refreshSelfEntries = useCallback(() => {
    setSelfEntries(getSelfJournalEntries());
  }, []);

  const refreshKnowledge = useCallback(() => {
    setKnowledgeItems(getKnowledgeItems());
  }, []);

  const [tradingCapital, setTradingCapital] = useState(0);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [realtimeStatus, setRealtimeStatus] = useState<'connected' | 'syncing' | 'offline'>('syncing');

  const [modalState, setModalState] = useState({ add: false, edit: false, close: false, delete: false, resetJournal: false });
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);
  const [tradingSetups, setTradingSetups] = useState<TradingSetup[]>(() => localData.getTradingSetups());
  const [isManageSetupsModalOpen, setIsManageSetupsModalOpen] = useState(false);

  // Enforce clean TradeX document title and configure native Android chrome
  useEffect(() => {
    document.title = 'TradeX';
    initNativeMobile();
  }, []);

  const backHandlerRef = useRef<() => boolean>(() => false);
  useEffect(() => {
    backHandlerRef.current = () => {
      if (isUniversalLogOpen) { setIsUniversalLogOpen(false); setEditingUniversalTrade(null); return true; }
      if (isMT5ModalOpen) { setIsMT5ModalOpen(false); return true; }
      if (isImportModalOpen) { setIsImportModalOpen(false); return true; }
      if (isManageSetupsModalOpen) { setIsManageSetupsModalOpen(false); return true; }
      if (modalState.edit) { setModalState((s) => ({ ...s, edit: false })); return true; }
      if (modalState.close) { setModalState((s) => ({ ...s, close: false })); return true; }
      if (modalState.delete) { setModalState((s) => ({ ...s, delete: false })); return true; }
      if (modalState.add) { setModalState((s) => ({ ...s, add: false })); return true; }
      if (modalState.resetJournal) { setModalState((s) => ({ ...s, resetJournal: false })); return true; }
      if (activeTab !== 'dashboard') { setActiveTab('dashboard'); return true; }
      return false;
    };
  }, [isUniversalLogOpen, isMT5ModalOpen, isImportModalOpen, isManageSetupsModalOpen, modalState, activeTab]);

  useEffect(() => {
    return registerNativeBackHandler(() => backHandlerRef.current());
  }, []);

  const tradesRef = useRef(trades);
  useEffect(() => {
    tradesRef.current = trades;
  }, [trades]);

  const [selectedTradeIds, setSelectedTradeIds] = useState<Set<string>>(new Set());
  const [filterStatus, setFilterStatus] = useState<JournalFilterStatus>('all');
  const [filterDate, setFilterDate] = useState<{ start: string; end: string }>({ start: '', end: '' });
  const pendingDeleteTimersRef = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const accountScopedTrades = useMemo(() => {
    if (activeAccountId === 'all') return trades;
    return trades.filter((t) => (t.accountId || 'acc_default_primary') === activeAccountId);
  }, [trades, activeAccountId]);

  const sortedTrades = useMemo(() => {
    return [...accountScopedTrades].sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime());
  }, [accountScopedTrades]);

  const dashboardTrades = useMemo(
    () => filterTradesByPeriodAndMarket(accountScopedTrades, dashPeriod, dashMarket),
    [accountScopedTrades, dashPeriod, dashMarket]
  );

  const recentSymbols = useMemo(
    () => Array.from(new Set(sortedTrades.map((t) => t.symbol))).slice(0, 8),
    [sortedTrades]
  );

  const dailyPlans = useMemo(() => loadDailyPlans(userId), [userId, activeTab]);

  useEffect(() => {
    if (userId) {
      setAccounts(loadAccounts(userId, tradingCapital || 5000));
      setPlanRules(loadPlanRules(userId));
    }
  }, [userId]);

  const isDemo = userId === DEMO_USER_ID;
  const loadAndPrepareUserData = useCallback(async (currentUserId: string) => {
    setIsDataLoading(true);

    try {
      // 1. Check if user is in Demo Mode
      if (currentUserId === DEMO_USER_ID) {
        setTradingCapital(DEMO_CAPITAL);
        setTrades(DEMO_TRADES);
        setShowWelcomeModal(false);
        setRealtimeStatus('connected');
        return;
      }

      // 2. Real Authenticated User: Load from Supabase first
      if (supabase) {
        try {
          // Sync custom setups & persistent trade setups map from cloud across devices
          try {
            const [cloudSetups, cloudSetupMap] = await Promise.all([
              supabaseDataService.fetchTradingSetups(currentUserId),
              supabaseDataService.fetchTradeSetupsMap(currentUserId),
            ]);

            const currentLocalSetups = localData.getTradingSetups();
            const mergedSetups = mergeTradingSetups(currentLocalSetups, cloudSetups || []);
            setTradingSetups(mergedSetups);
            localData.saveTradingSetups(mergedSetups);

            if (cloudSetupMap && Object.keys(cloudSetupMap).length > 0) {
              localData.batchSaveTradeSetupMappings(cloudSetupMap, currentUserId);
            }

            // Sync any local setups missing from cloud back to cloud
            if (currentUserId && currentUserId !== DEMO_USER_ID) {
              supabaseDataService.saveTradingSetups(mergedSetups, currentUserId).catch(() => {});
            }
            // Sync daily trading analysis checklists from cloud
            syncDailyChecklistsWithCloud(currentUserId).catch(() => {});
          } catch (setupErr) {
            console.warn('Setups cloud sync warning:', setupErr);
          }

          const [rawCloudTrades, cloudCapital] = await Promise.all([
            supabaseDataService.fetchUserTrades(currentUserId),
            supabaseDataService.fetchUserCapital(currentUserId),
          ]);

          // Enrich cloud trades with the persistent setup mapping so setups never disappear
          const persistentMap = localData.getTradeSetupsMap(currentUserId);
          const cloudTrades = rawCloudTrades.map((t) => {
            if (t.setup) return t;
            const fallback = persistentMap[t.id];
            return fallback ? { ...t, setup: fallback } : t;
          });

          // Automatically purge legacy phantom zero-price / duplicate Delta bracket orders from DB
          const phantomIds = cloudTrades
            .filter((t) => t.id.startsWith('delta_order_') && (t.entryPrice <= 0 || !t.exitPrice || (t.grossPnl === 0 && t.entryPrice === t.exitPrice)))
            .map((t) => t.id);

          const sanitizedTrades = phantomIds.length > 0
            ? cloudTrades.filter((t) => !phantomIds.includes(t.id))
            : cloudTrades;

          if (phantomIds.length > 0) {
            supabaseDataService.deleteTradesBulk(phantomIds, currentUserId).catch(() => {});
          }

          // Auto-heal: guarantee any setup ever tagged on a trade is immortal in setups list
          try {
            const currentSavedSetups = localData.getTradingSetups();
            const { healedSetups, addedCount } = healSetupsFromTrades(currentSavedSetups, sanitizedTrades);
            if (addedCount > 0) {
              setTradingSetups(healedSetups);
              localData.saveTradingSetups(healedSetups);
              supabaseDataService.saveTradingSetups(healedSetups, currentUserId).catch(() => {});
            }
          } catch (healErr) {
            console.warn('Auto-heal setups warning:', healErr);
          }

          if (sanitizedTrades.length > 0 || cloudCapital > 0) {
            setTrades(sanitizedTrades);
            tradesRef.current = sanitizedTrades;
            setTradingCapital(cloudCapital);
            setShowWelcomeModal(false);
            setRealtimeStatus('connected');
            // Sync local storage backup for instant offline access safely
            try {
              localData.saveLocalTrades(currentUserId, sanitizedTrades);
              localData.saveLocalCapital(currentUserId, cloudCapital);
            } catch (cacheErr) {
              console.warn('Offline cache write warning:', cacheErr);
            }
            return;
          } else {
            // Cloud returned 0 trades; check local storage to recover any pre-existing synced trades
            const localFallback = await localData.loadUserData(currentUserId);
            if (localFallback.trades && localFallback.trades.length > 0) {
              const localPhantoms = localFallback.trades
                .filter((t) => t.id.startsWith('delta_order_') && (t.entryPrice <= 0 || !t.exitPrice || (t.grossPnl === 0 && t.entryPrice === t.exitPrice)))
                .map((t) => t.id);
              const sanitizedLocal = localPhantoms.length > 0
                ? localFallback.trades.filter((t) => !localPhantoms.includes(t.id))
                : localFallback.trades;

              setTrades(sanitizedLocal);
              tradesRef.current = sanitizedLocal;
              setTradingCapital(localFallback.capital || 0);
              setShowWelcomeModal(false);
              setRealtimeStatus('connected');

              // Auto-push recovered local trades to Supabase cloud
              supabaseDataService.saveTradesBulk(sanitizedLocal, currentUserId).catch(() => {});
              if (localFallback.capital) {
                supabaseDataService.saveUserCapital(localFallback.capital, currentUserId).catch(() => {});
              }
              return;
            }
          }

          setTrades(sanitizedTrades);
          tradesRef.current = sanitizedTrades;
          setTradingCapital(cloudCapital);
          setShowWelcomeModal(cloudCapital === 0 && sanitizedTrades.length === 0);
          setRealtimeStatus('connected');
          return;
        } catch (cloudErr) {
          console.warn('Supabase fetch failed, trying local fallback:', cloudErr);
        }
      }

      // 3. Fallback to local storage
      const data = await localData.loadUserData(currentUserId);
      const phantomIds = (data.trades || [])
        .filter((t) => t.id.startsWith('delta_order_') && (t.entryPrice <= 0 || !t.exitPrice || (t.grossPnl === 0 && t.entryPrice === t.exitPrice)))
        .map((t) => t.id);
      const sanitizedFallbackTrades = phantomIds.length > 0
        ? data.trades.filter((t) => !phantomIds.includes(t.id))
        : data.trades;

      setTradingCapital(data.capital);
      setShowWelcomeModal(data.capital === 0 && sanitizedFallbackTrades.length === 0);
      setTrades(sanitizedFallbackTrades);
    } catch (error) {
      console.error("Data loading error:", error);
      toast.error((error as Error).message || "Failed to load data.");
    } finally {
      setIsDataLoading(false);
    }
  }, []);

  useEffect(() => {
    // 1. Check Supabase auth if configured
    let subscription: { unsubscribe: () => void } | null = null;

    if (supabase) {
      supabase.auth.getSession().then(async ({ data: { session } }) => {
        if (session?.user) {
          setIsAuthenticated(true);
          setUserId(session.user.id);
          setUserEmail(session.user.email ?? null);
          localData.setSession({
            id: session.user.id,
            email: session.user.email || '',
            fullName: session.user.user_metadata?.full_name || '',
          });

          // Initialize E2EE Vault and sync encrypted credentials from cloud
          try {
            await secureStorage.setUserContext(session.user.id, session.user.email || '');
            await secureStorage.syncFromCloud(session.user.user_metadata);
          } catch (vaultErr) {
            console.warn('E2EE Vault sync on session start:', vaultErr);
          }
        } else {
          const localUser = localData.getCurrentUser();
          if (localUser) {
            setIsAuthenticated(true);
            setUserId(localUser.id);
            setUserEmail(localUser.email);
          } else {
            setIsAuthenticated(false);
            setUserId(null);
            setUserEmail(null);
          }
        }
        setSessionChecked(true);
      });

      const { data } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (session?.user) {
          setIsAuthenticated(true);
          setUserId(session.user.id);
          setUserEmail(session.user.email ?? null);
          localData.setSession({
            id: session.user.id,
            email: session.user.email || '',
            fullName: session.user.user_metadata?.full_name || '',
          });

          // Initialize E2EE Vault and sync encrypted credentials from cloud
          try {
            await secureStorage.setUserContext(session.user.id, session.user.email || '');
            await secureStorage.syncFromCloud(session.user.user_metadata);
          } catch (vaultErr) {
            console.warn('E2EE Vault sync on auth change:', vaultErr);
          }
        } else {
          const localUser = localData.getCurrentUser();
          if (!localUser) {
            setIsAuthenticated(false);
            setUserId(null);
            setUserEmail(null);
          }
        }
      });
      subscription = data.subscription;
    } else {
      const user = localData.getCurrentUser();
      if (user) {
        setIsAuthenticated(true);
        setUserId(user.id);
        setUserEmail(user.email);
      } else {
        setIsAuthenticated(false);
        setUserId(null);
        setUserEmail(null);
      }
      setSessionChecked(true);
    }

    const unsubAuth = localData.onAuthStateChange((currentUser) => {
      if (currentUser) {
        setIsAuthenticated(true);
        setUserId(currentUser.id);
        setUserEmail(currentUser.email);
      }
    });

    const unsubSync = localData.onSyncStatusChange((status) => {
      setRealtimeStatus(status);
    });

    return () => {
      if (subscription) subscription.unsubscribe();
      unsubAuth();
      unsubSync();
    };
  }, []);

  useEffect(() => {
    if (isAuthenticated && userId) {
      loadAndPrepareUserData(userId);
    } else if (!isAuthenticated && sessionChecked) {
      setTrades([]);
      setTradingCapital(0);
      setShowWelcomeModal(false);
      setIsDataLoading(false);
      setRealtimeStatus('offline');
    }
  }, [isAuthenticated, userId, sessionChecked, loadAndPrepareUserData]);

  const lastExplicitSaveTimestamp = useRef<number>(0);

  // Cross-device sync: reload setups when tab/app regains focus or visibility
  useEffect(() => {
    if (!userId || userId === DEMO_USER_ID) return;

    const syncCrossDevice = async () => {
      // If user recently edited or added setups locally, don't let a background focus sync clobber it
      if (Date.now() - lastExplicitSaveTimestamp.current < 15000) return;

      try {
        const cloudSetups = await supabaseDataService.fetchTradingSetups(userId);
        const currentLocal = localData.getTradingSetups();
        const merged = mergeTradingSetups(currentLocal, cloudSetups || []);
        const { healedSetups, addedCount } = healSetupsFromTrades(merged, tradesRef.current);
        const finalSetups = addedCount > 0 ? healedSetups : merged;
        setTradingSetups(finalSetups);
        localData.saveTradingSetups(finalSetups);
        if (addedCount > 0 && userId && userId !== DEMO_USER_ID) {
          supabaseDataService.saveTradingSetups(finalSetups, userId).catch(() => {});
        }
      } catch {}
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncCrossDevice();
      }
    };

    window.addEventListener('focus', syncCrossDevice);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('focus', syncCrossDevice);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [userId]);

  const forceScrollTop = useCallback(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, []);

  useEffect(() => {
    // On mobile browsers, run scroll reset across a few frames to beat history/page restore timing.
    forceScrollTop();
    const raf1 = requestAnimationFrame(() => {
      forceScrollTop();
      requestAnimationFrame(() => forceScrollTop());
    });
    const timeoutId = setTimeout(forceScrollTop, 140);

    return () => {
      cancelAnimationFrame(raf1);
      clearTimeout(timeoutId);
    };
  }, [activeTab, isDataLoading, forceScrollTop]);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        forceScrollTop();
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [forceScrollTop]);

  useEffect(() => {
    const prefetch = () => {
      void import('./components/calculator/PositionCalculator');
      void import('./components/journal/TradeHistoryTable');
      void import('./components/journal/EmptyJournal');
      void import('./components/modals/AddTradeModal');
      void import('./components/modals/EditTradeModal');
      void import('./components/modals/CloseTradeModal');
      void import('./components/modals/DeleteConfirmationModal');
      void import('./components/modals/ResetJournalModal');
      void import('./components/performance/PerformanceCharts');
    };

    if (typeof window === 'undefined') return;

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let idleId: number | undefined;

    if ('requestIdleCallback' in window) {
      idleId = (window as any).requestIdleCallback(prefetch, { timeout: 1200 });
    } else {
      timeoutId = setTimeout(prefetch, 700);
    }

    return () => {
      if (idleId !== undefined && 'cancelIdleCallback' in window) {
        (window as any).cancelIdleCallback(idleId);
      }
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      pendingDeleteTimersRef.current.forEach((timerId) => clearTimeout(timerId));
      pendingDeleteTimersRef.current.clear();
    };
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      if (supabase) {
        await supabase.auth.signOut();
      }
    } catch (e) {
      console.warn('Supabase sign out error:', e);
    }
    // Lock vault & wipe secrets from memory
    secureStorage.lockVault();
    localData.signOut();
    setIsAuthenticated(false);
    setUserId(null);
    setUserEmail(null);
    setTrades([]);
    setTradingCapital(0);
    toast.success('Signed out successfully.');
  }, []);

  const handleUpdateExchangeRate = async (rate: number) => {
    if (!Number.isFinite(rate) || rate <= 0) {
      toast.error('Enter a valid conversion rate.');
      return;
    }

    setUsdToInrRate(rate);
    localStorage.setItem(EXCHANGE_RATE_STORAGE_KEY, String(rate));
    toast.success('Conversion rate updated.');
  };

  const handleCapitalUpdate = async (capital: number) => {
    if (!userId) return;

    if (userId !== DEMO_USER_ID) {
      if (supabase) {
        try {
          await supabaseDataService.saveUserCapital(capital, userId);
        } catch (err: any) {
          console.error('Supabase capital update failed:', err);
        }
      }
      try {
        localData.saveLocalCapital(userId, capital);
      } catch {}
    }

    setTradingCapital(capital);
    if (showWelcomeModal) setShowWelcomeModal(false);
    toast.success('Capital updated!');
  };

  const handleAddTrade = useCallback(async (newTradeData: Omit<Trade, 'id' | 'tradeGroupId'>) => {
    if (!userId) return;
    const newId = crypto.randomUUID();
    const trade: Trade = {
      ...newTradeData,
      id: newId,
      tradeGroupId: newId,
      userId,
      riskRewardRatio: calculateRiskRewardRatio(newTradeData),
    };

    // 1. Synchronously update in-memory state & tradesRef
    setTrades(prev => {
      const updated = [trade, ...prev];
      tradesRef.current = updated;
      return updated;
    });

    // 2. Persist to local cache immediately
    try {
      const currentTrades = localData.getLocalTrades(userId);
      localData.saveLocalTrades(userId, [trade, ...currentTrades]);
      if (trade.setup) {
        localData.saveTradeSetupMapping(trade.id, trade.setup, trade.tradeGroupId, userId);
      }
    } catch (e) {
      console.warn('Failed to cache new trade locally:', e);
    }

    // 3. Persist to Supabase cloud
    if (userId !== DEMO_USER_ID && supabase) {
      try {
        await supabaseDataService.saveTrade(trade, userId);
      } catch (err: any) {
        console.error('Supabase trade save failed:', err);
        toast.error('Cloud save failed: ' + err.message);
      }
    }

    setModalState(prev => ({ ...prev, add: false }));
    setActiveTab('journal');
    toast.success('Trade added successfully!');
  }, [userId]);

  const handleBulkImportTrades = useCallback(async (imported: Trade[]) => {
    if (!userId || imported.length === 0) return;
    const existingIds = new Set(tradesRef.current.map((t) => t.id));
    const fresh = imported.filter((t) => !existingIds.has(t.id));
    if (fresh.length === 0) {
      toast('All trades were already imported.');
      return;
    }

    if (userId !== DEMO_USER_ID && supabase) {
      try {
        await supabaseDataService.saveTradesBulk(fresh, userId);
      } catch (err: any) {
        console.warn('Supabase bulk save warning:', err?.message);
      }
    }

    setTrades((prev) => {
      const updated = [...fresh, ...prev];
      tradesRef.current = updated;
      return updated;
    });
    try {
      const currentTrades = localData.getLocalTrades(userId);
      localData.saveLocalTrades(userId, [...fresh, ...currentTrades]);
    } catch {}

    setActiveTab('journal');
    setJournalSubTab('trades');
    toast.success(`Imported ${fresh.length} trade(s) successfully!`);
  }, [userId]);

  const handleSaveUniversalTrade = useCallback(async (tradeObj: Omit<Trade, 'id'> | Trade) => {
    if (!userId) return;
    const isEdit = 'id' in tradeObj && tradesRef.current.some((t) => t.id === tradeObj.id);
    const fullTrade: Trade = {
      ...(tradeObj as Trade),
      id: (tradeObj as Trade).id || crypto.randomUUID(),
      tradeGroupId: (tradeObj as Trade).tradeGroupId || crypto.randomUUID(),
      riskRewardRatio: calculateRiskRewardRatio(tradeObj),
    };

    if (isEdit) {
      setTrades((prev) => {
        const updated = prev.map((t) => (t.id === fullTrade.id ? fullTrade : t));
        tradesRef.current = updated;
        return updated;
      });
      try {
        const local = localData.getLocalTrades(userId);
        localData.saveLocalTrades(userId, local.map((t) => (t.id === fullTrade.id ? fullTrade : t)));
      } catch {}
    } else {
      setTrades((prev) => {
        const updated = [fullTrade, ...prev];
        tradesRef.current = updated;
        return updated;
      });
      try {
        const local = localData.getLocalTrades(userId);
        localData.saveLocalTrades(userId, [fullTrade, ...local]);
      } catch {}
    }

    if (userId !== DEMO_USER_ID && supabase) {
      try {
        await supabaseDataService.saveTrade(fullTrade, userId);
      } catch (err: any) {
        console.warn('Cloud save warning:', err?.message);
      }
    }

    setEditingUniversalTrade(null);
    setActiveTab('journal');
    setJournalSubTab('trades');
    toast.success(isEdit ? 'Trade updated!' : 'Trade logged!');
  }, [userId]);

  const handleImportCsv = useCallback(async (file: File) => {
    if (!userId) {
      toast.error('Please sign in before importing.');
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['csv', 'xlsx', 'xls', 'htm', 'html'].includes(ext || '')) {
      toast.error('Please select a CSV, Excel (.xlsx/.xls), or MT5 HTML report.');
      return;
    }

    try {
      const existingIds = new Set(tradesRef.current.flatMap((t) => [t.id, t.ticket || '']).filter(Boolean));
      const res = await parseUniversalBrokerFile(file, existingIds, undefined, activeAccountId !== 'all' ? activeAccountId : undefined);
      const parsedTrades = res.trades.length ? res.trades : (ext === 'htm' || ext === 'html' ? [] : await parseExcelOrCsvFile(file, userId));
      if (!parsedTrades.length) {
        toast.error('No new valid trade rows found.');
        return;
      }

      await handleBulkImportTrades(parsedTrades);
    } catch (error: any) {
      console.error('Import error:', error);
      toast.error(error?.message || 'Unable to import file.');
    }
  }, [userId, activeAccountId, handleBulkImportTrades]);

  const handleExportExcel = useCallback(() => {
    try {
      exportToExcelWorkbook({
        trades,
        capital: tradingCapital,
        selfJournal: selfEntries,
        userEmail,
      });
      toast.success('Downloaded complete trading journal as Excel (.xlsx)!');
    } catch (err: any) {
      toast.error(err.message || 'Export failed.');
    }
  }, [trades, tradingCapital, selfEntries, userEmail]);

  const handleUpdateTrade = useCallback(async (updatedTrade: Trade) => {
    if (!userId) return;
    const tradeWithRR = { ...updatedTrade, riskRewardRatio: calculateRiskRewardRatio(updatedTrade) };

    // 1. Synchronously update in-memory state and authoritative tradesRef
    setTrades(prev => {
      const updated = prev.map(t => t.id === updatedTrade.id ? tradeWithRR : t);
      tradesRef.current = updated;
      return updated;
    });

    // 2. Persist to local cache immediately
    try {
      const currentTrades = localData.getLocalTrades(userId);
      const updatedLocal = currentTrades.map(t => t.id === updatedTrade.id ? tradeWithRR : t);
      localData.saveLocalTrades(userId, updatedLocal);

      // If setup was updated, preserve in persistent setup map
      if (tradeWithRR.setup) {
        localData.saveTradeSetupMapping(tradeWithRR.id, tradeWithRR.setup, tradeWithRR.tradeGroupId, userId);
      }
      // Save notes and screenshot in persistent trade annotations map
      localData.saveTradeAnnotation(tradeWithRR.id, tradeWithRR.notes, tradeWithRR.screenshotUrl, userId);
    } catch (e) {
      console.warn('Failed to save updated trade locally:', e);
    }

    // 3. Persist to Supabase cloud immediately
    if (userId !== DEMO_USER_ID && supabase) {
      try {
        await supabaseDataService.saveTrade(tradeWithRR, userId);
      } catch (err: any) {
        console.error('Supabase trade update failed:', err);
        toast.error('Cloud sync failed: ' + (err.message || 'unknown error'));
      }
    }

    setModalState(prev => ({ ...prev, edit: false }));
    setSelectedTrade(null);
    toast.success('Trade updated successfully!');
  }, [userId]);

  const handleSaveTradingSetups = useCallback(async (newSetups: TradingSetup[]) => {
    lastExplicitSaveTimestamp.current = Date.now();
    setTradingSetups(newSetups);
    localData.saveTradingSetups(newSetups);

    // Sync to Supabase so all devices (Mobile APK, PC Web) share the exact same custom setups
    if (userId && userId !== DEMO_USER_ID) {
      await supabaseDataService.saveTradingSetups(newSetups, userId);
    }
    toast.success('Trading setups updated!');
  }, [userId]);

  const handleAddNewSetup = useCallback(async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    lastExplicitSaveTimestamp.current = Date.now();
    const created = localData.addTradingSetup(trimmed);
    const updated = localData.getTradingSetups();
    setTradingSetups(updated);

    if (userId && userId !== DEMO_USER_ID) {
      await supabaseDataService.saveTradingSetups(updated, userId);
    }

    toast.success(`Created setup: ${created.name}`);
    return created;
  }, [userId]);

  const handleUpdateTradeSetup = useCallback(async (tradeId: string, setup: string) => {
    const normalizedSetup = setup && setup.trim() ? setup.trim() : undefined;

    // 1. Immediately update UI state & synchronously update tradesRef
    setTrades((prev) => {
      const updated = prev.map((t) => (t.id === tradeId ? { ...t, setup: normalizedSetup } : t));
      tradesRef.current = updated;
      return updated;
    });

    const targetTrade =
      tradesRef.current.find((t) => t.id === tradeId) ||
      (userId ? localData.getLocalTrades(userId).find((t) => t.id === tradeId) : undefined);

    const groupId = targetTrade?.tradeGroupId;

    // 2. Persist to local cache immediately AND persistent setup map
    if (userId) {
      try {
        const currentTrades = localData.getLocalTrades(userId);
        const updatedLocal = currentTrades.map((t) =>
          t.id === tradeId ? { ...t, setup: normalizedSetup } : t
        );
        localData.saveLocalTrades(userId, updatedLocal);
        localData.saveTradeSetupMapping(tradeId, normalizedSetup, groupId, userId);
      } catch (e) {
        console.warn('Failed to save trade setup locally:', e);
      }
    }

    // 3. If trade was tagged with a setup, guarantee that setup is in the active setups library
    if (normalizedSetup) {
      const currentSetups = localData.getTradingSetups();
      const exists = currentSetups.some((s) => s.name.trim().toLowerCase() === normalizedSetup.toLowerCase());
      if (!exists) {
        lastExplicitSaveTimestamp.current = Date.now();
        localData.addTradingSetup(normalizedSetup);
        const updatedSetups = localData.getTradingSetups();
        setTradingSetups(updatedSetups);
        if (userId && userId !== DEMO_USER_ID) {
          supabaseDataService.saveTradingSetups(updatedSetups, userId).catch(() => {});
        }
      }
    }

    // 4. Persist to Supabase cloud immediately
    if (userId && userId !== DEMO_USER_ID && supabase) {
      const targetTrade = tradesRef.current.find((t) => t.id === tradeId);
      if (targetTrade) {
        try {
          const tradeWithSetup: Trade = { ...targetTrade, setup: normalizedSetup };
          await supabaseDataService.saveTrade(tradeWithSetup, userId);

          // Also update the persistent cloud setup map
          const currentMap = localData.getTradeSetupsMap(userId);
          supabaseDataService.saveTradeSetupsMap(currentMap, userId).catch(() => {});
        } catch (err: any) {
          console.error('Supabase trade setup update error:', err);
          toast.error('Failed to sync setup tag to cloud');
          return;
        }
      }
    }

    toast.success(normalizedSetup ? `Tagged as "${normalizedSetup}"` : 'Setup unassigned', {
      id: `setup-toast-${tradeId}`,
      duration: 2500,
    });
  }, [userId]);

  const handleDeleteTrade = useCallback(async (tradeId: string) => {
    if (!userId) return;
    const tradeToDelete = trades.find(t => t.id === tradeId) || (selectedTrade?.id === tradeId ? selectedTrade : null);
    if (!tradeToDelete) return;

    setTrades(prev => {
      const updated = prev.filter(t => t.id !== tradeId);
      tradesRef.current = updated;
      return updated;
    });
    try {
      const currentTrades = localData.getLocalTrades(userId);
      localData.saveLocalTrades(userId, currentTrades.filter(t => t.id !== tradeId));
    } catch (e) {}

    setModalState(prev => ({ ...prev, delete: false }));
    setSelectedTrade(null);

    let undone = false;
    const timerKey = `single-${tradeId}`;

    const timerId = setTimeout(async () => {
      pendingDeleteTimersRef.current.delete(timerKey);
      if (undone) return;

      if (userId !== DEMO_USER_ID) {
        if (supabase) {
          try {
            await supabaseDataService.deleteTrade(tradeId, userId);
          } catch (err: any) {
            console.error('Supabase delete trade failed:', err);
          }
        }
      }
    }, 5000);

    pendingDeleteTimersRef.current.set(timerKey, timerId);

    toast.custom(
      (t) => (
        <div className="bg-background-card text-text-primary border border-border rounded-xl px-3 py-2 shadow-lg flex items-center gap-3">
          <span className="text-sm">Trade deleted</span>
          <button
            type="button"
            className="text-sm font-semibold text-primary"
            onClick={() => {
              undone = true;
              clearTimeout(timerId);
              pendingDeleteTimersRef.current.delete(timerKey);
              setTrades(prev => (prev.some(trade => trade.id === tradeToDelete.id) ? prev : [...prev, tradeToDelete]));
              toast.dismiss(t.id);
              toast.success('Delete undone.');
            }}
          >
            Undo
          </button>
          <button
            type="button"
            className="p-1 rounded hover:bg-white/10"
            aria-label="Dismiss"
            onClick={() => toast.dismiss(t.id)}
          >
            <X className="w-4 h-4 text-text-secondary" />
          </button>
        </div>
      ),
      { id: `undo-delete-${tradeId}`, duration: 5000 }
    );
  }, [userId, trades, selectedTrade]);

  const handleDeleteMultipleTrades = useCallback(async (tradeIds: string[]) => {
    if (!userId) return;
    const deletedTrades = trades.filter(t => tradeIds.includes(t.id));
    if (deletedTrades.length === 0) return;

    setTrades(prev => prev.filter(t => !tradeIds.includes(t.id)));
    setSelectedTradeIds(new Set());

    let undone = false;
    const timerKey = `bulk-${Date.now()}`;

    const timerId = setTimeout(async () => {
      pendingDeleteTimersRef.current.delete(timerKey);
      if (undone) return;

      if (userId !== DEMO_USER_ID) {
        if (supabase) {
          try {
            await supabaseDataService.deleteTradesBulk(tradeIds, userId);
          } catch (err: any) {
            console.error('Supabase bulk delete failed:', err);
          }
        }
      }
    }, 5000);

    pendingDeleteTimersRef.current.set(timerKey, timerId);

    toast.custom(
      (t) => (
        <div className="bg-background-card text-text-primary border border-border rounded-xl px-3 py-2 shadow-lg flex items-center gap-3">
          <span className="text-sm">{deletedTrades.length} trades deleted</span>
          <button
            type="button"
            className="text-sm font-semibold text-primary"
            onClick={() => {
              undone = true;
              clearTimeout(timerId);
              pendingDeleteTimersRef.current.delete(timerKey);
              setTrades(prev => {
                const existingIds = new Set(prev.map(trade => trade.id));
                const restored = deletedTrades.filter(trade => !existingIds.has(trade.id));
                return [...prev, ...restored];
              });
              toast.dismiss(t.id);
              toast.success('Delete undone.');
            }}
          >
            Undo
          </button>
          <button
            type="button"
            className="p-1 rounded hover:bg-white/10"
            aria-label="Dismiss"
            onClick={() => toast.dismiss(t.id)}
          >
            <X className="w-4 h-4 text-text-secondary" />
          </button>
        </div>
      ),
      { id: `undo-delete-multiple-${timerKey}`, duration: 5000 }
    );
  }, [userId, trades]);

  const handleResetJournal = useCallback(async () => {
    if (!userId) return;

    if (userId !== DEMO_USER_ID) {
      if (supabase) {
        try {
          await supabaseDataService.resetUserJournal(userId);
        } catch (err: any) {
          console.error('Supabase reset journal failed:', err);
        }
      }
    }

    setTrades([]);
    setTradingCapital(0);
    setSelectedTradeIds(new Set());
    closeModal('resetJournal');
    setShowWelcomeModal(true);
    toast.success('Journal has been reset.');
  }, [userId]);

  const handleCloseTrade = useCallback(async (tradeId: string, exitPrice: number, partialCloseData?: { lots: number; quantity: number }) => {
    if (!userId) return;
    const originalTrade = trades.find(t => t.id === tradeId);
    if (!originalTrade) return;

    if (partialCloseData && partialCloseData.quantity > 0) {
      const { lots: lotsToClose, quantity: quantityToClose } = partialCloseData;
      const feeForClosedPortion = (originalTrade.fees / originalTrade.quantity) * quantityToClose;
      const pnl = calculatePnL({ ...originalTrade, quantity: quantityToClose }, exitPrice);
      const closedPortionTrade: Trade = {
        ...originalTrade,
        id: crypto.randomUUID(),
        tradeGroupId: originalTrade.tradeGroupId,
        lots: lotsToClose,
        quantity: quantityToClose,
        exitPrice,
        status: 'closed',
        closedAt: new Date().toISOString(),
        notes: undefined,
        fees: feeForClosedPortion,
        riskRewardRatio: calculateRiskRewardRatio({ ...originalTrade, exitPrice }),
        ...pnl
      };

      const remainingQuantity = originalTrade.quantity - quantityToClose;

      if (userId !== DEMO_USER_ID) {
        if (supabase) {
          try {
            await supabaseDataService.saveTrade(closedPortionTrade, userId);
          } catch (err: any) {
            console.error('Supabase save closed portion error:', err);
          }
        }
      }

      if (remainingQuantity > 1e-9) {
        const updatedOriginalTrade: Trade = {
          ...originalTrade,
          lots: originalTrade.lots - lotsToClose,
          quantity: remainingQuantity,
          fees: originalTrade.fees - feeForClosedPortion,
          riskRewardRatio: calculateRiskRewardRatio(originalTrade),
        };

        if (userId !== DEMO_USER_ID) {
          if (supabase) {
            try {
              await supabaseDataService.saveTrade(updatedOriginalTrade, userId);
            } catch (err: any) {
              console.error('Supabase update original trade error:', err);
            }
          }
        }

        setTrades(prev => [closedPortionTrade, ...prev.map(t => t.id === originalTrade.id ? updatedOriginalTrade : t)]);
      } else {
        if (userId !== DEMO_USER_ID) {
          if (supabase) {
            try {
              await supabaseDataService.deleteTrade(originalTrade.id, userId);
            } catch (err: any) {
              console.error('Supabase delete original trade error:', err);
            }
          }
        }

        setTrades(prev => [closedPortionTrade, ...prev.filter(t => t.id !== originalTrade.id)]);
      }
      toast.success('Trade partially closed!');
    } else {
      const closedTrade = {
        ...originalTrade,
        exitPrice,
        status: 'closed' as 'closed',
        closedAt: new Date().toISOString(),
      };
      const pnl = calculatePnL(closedTrade, exitPrice);
      const finalTrade = { ...closedTrade, ...pnl, riskRewardRatio: calculateRiskRewardRatio(closedTrade) };

      if (userId !== DEMO_USER_ID) {
        if (supabase) {
          try {
            await supabaseDataService.saveTrade(finalTrade, userId);
          } catch (err: any) {
            console.error('Supabase save closed trade error:', err);
          }
        }
      }

      setTrades(prev => prev.map(t => t.id === tradeId ? finalTrade : t));
      toast.success('Trade fully closed!');
    }
    setModalState(prev => ({ ...prev, close: false }));
    setSelectedTrade(null);
  }, [userId, trades]);

  const openModal = (modal: 'add' | 'edit' | 'close' | 'delete' | 'resetJournal', trade: Trade | null = null) => {
    setSelectedTrade(trade);
    setModalState(prev => ({ ...prev, [modal]: true }));
  };

  const closeModal = (modal: 'add' | 'edit' | 'close' | 'delete' | 'resetJournal') => {
    setModalState(prev => ({ ...prev, [modal]: false }));
    setSelectedTrade(null);
  };

  const handleTabChange = useCallback((tab: string) => {
    if (tab === activeTab) return;

    // Reset scroll before and after state swap so the next tab always enters from the top.
    forceScrollTop();
    setActiveTab(tab);
    requestAnimationFrame(() => forceScrollTop());
  }, [activeTab, forceScrollTop]);

  const metrics = useMemo((): TradingMetrics => {
    if (!dashboardTrades || dashboardTrades.length === 0) {
      return {
        totalTrades: 0, winningTrades: 0, losingTrades: 0, winRate: 0,
        totalPnL: 0, totalFees: 0, avgWin: 0, avgLoss: 0, avgRiskRewardRatio: 0,
        rFactor: 0, profitFactor: 0, sharpeRatio: 0,
        winStreak: 0, losingStreak: 0,
        weekOverWeekGrowth: 0, thisWeekPnL: 0, lastWeekPnL: 0,
        monthOverMonthGrowth: 0, thisMonthPnL: 0, lastMonthPnL: 0,
        bestDayProfit: 0, bestDayDate: '-', worstDayProfit: 0, worstDayDate: '-',
        capitalGrowthPercent: 0,
      };
    }

    const closedTrades = dashboardTrades.filter(trade => trade.status === 'closed' && typeof trade.netPnl === 'number');
    const winningTrades = closedTrades.filter(trade => (trade.netPnl || 0) > 0);
    const losingTrades = closedTrades.filter(trade => (trade.netPnl || 0) < 0);

    const totalPnL = closedTrades.reduce((sum, trade) => sum + (trade.netPnl || 0), 0);
    const totalFees = dashboardTrades.reduce((sum, trade) => sum + trade.fees, 0);

    const avgWin = winningTrades.length > 0
      ? winningTrades.reduce((sum, trade) => sum + (trade.netPnl || 0), 0) / winningTrades.length
      : 0;

    const avgLoss = losingTrades.length > 0
      ? Math.abs(losingTrades.reduce((sum, trade) => sum + (trade.netPnl || 0), 0) / losingTrades.length)
      : 0;

    const tradesWithRR = closedTrades.filter(t => t.riskRewardRatio && t.riskRewardRatio > 0);
    const totalRR = tradesWithRR.reduce((sum, t) => sum + (t.riskRewardRatio || 0), 0);
    const avgRiskRewardRatio = tradesWithRR.length > 0 ? totalRR / tradesWithRR.length : 0;

    const winRate = closedTrades.length > 0 ? (winningTrades.length / closedTrades.length) * 100 : 0;

    const closedTradesByDate = [...closedTrades].sort((a, b) => new Date(a.closedAt!).getTime() - new Date(b.closedAt!).getTime());

    let currentWinStreak = 0;
    let maxWinStreak = 0;
    let currentLosingStreak = 0;
    let maxLosingStreak = 0;

    for (const trade of closedTradesByDate) {
      if ((trade.netPnl || 0) > 0) {
        currentWinStreak++;
        currentLosingStreak = 0;
        if (currentWinStreak > maxWinStreak) {
          maxWinStreak = currentWinStreak;
        }
      } else if ((trade.netPnl || 0) < 0) {
        currentLosingStreak++;
        currentWinStreak = 0;
        if (currentLosingStreak > maxLosingStreak) {
          maxLosingStreak = currentLosingStreak;
        }
      } else {
        currentWinStreak = 0;
        currentLosingStreak = 0;
      }
    }

    const grossProfit = winningTrades.reduce((sum, trade) => sum + (trade.netPnl || 0), 0);
    const grossLoss = Math.abs(losingTrades.reduce((sum, trade) => sum + (trade.netPnl || 0), 0));
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : winningTrades.length > 0 ? 99.99 : 0;

    const totalRFactor = closedTrades.reduce((sum, trade) => {
      let tradeRisk = 0;
      if (trade.stopLoss && trade.entryPrice) {
        tradeRisk = Math.abs(trade.entryPrice - trade.stopLoss) * (trade.quantity || 1);
      } else if (trade.margin && trade.margin > 0) {
        tradeRisk = trade.margin;
      }
      const r = tradeRisk > 0 ? (trade.netPnl || 0) / tradeRisk : 0;
      return sum + r;
    }, 0);

    // 1. Daily Aggregations for Best & Worst Day Profit
    const dailyPnLMap: { [dateKey: string]: number } = {};
    for (const trade of closedTrades) {
      if (trade.closedAt) {
        const d = new Date(trade.closedAt);
        if (!isNaN(d.getTime())) {
          const dateKey = trade.closedAt.split('T')[0];
          dailyPnLMap[dateKey] = (dailyPnLMap[dateKey] || 0) + (trade.netPnl || 0);
        }
      }
    }

    const dailyEntries = Object.entries(dailyPnLMap);
    let bestDayProfit = 0;
    let bestDayDate = '-';
    let worstDayProfit = 0;
    let worstDayDate = '-';

    if (dailyEntries.length > 0) {
      let maxVal = -Infinity;
      let minVal = Infinity;

      for (const [dateStr, pnl] of dailyEntries) {
        const formattedDate = new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        if (pnl > maxVal) {
          maxVal = pnl;
          bestDayProfit = pnl;
          bestDayDate = formattedDate;
        }
        if (pnl < minVal) {
          minVal = pnl;
          worstDayProfit = pnl;
          worstDayDate = formattedDate;
        }
      }
    }

    // 2. Weekly Growth (This Week vs Last Week)
    const now = new Date();
    const currentDayOfWeek = now.getDay();
    const diffToMonday = (currentDayOfWeek + 6) % 7;
    const startOfThisWeek = new Date(now);
    startOfThisWeek.setDate(now.getDate() - diffToMonday);
    startOfThisWeek.setHours(0, 0, 0, 0);

    const startOfLastWeek = new Date(startOfThisWeek);
    startOfLastWeek.setDate(startOfThisWeek.getDate() - 7);

    const endOfLastWeek = new Date(startOfThisWeek);
    endOfLastWeek.setMilliseconds(-1);

    let thisWeekPnL = 0;
    let lastWeekPnL = 0;

    for (const trade of closedTrades) {
      if (trade.closedAt) {
        const tradeDate = new Date(trade.closedAt);
        if (tradeDate >= startOfThisWeek) {
          thisWeekPnL += trade.netPnl || 0;
        } else if (tradeDate >= startOfLastWeek && tradeDate <= endOfLastWeek) {
          lastWeekPnL += trade.netPnl || 0;
        }
      }
    }

    let weekOverWeekGrowth = 0;
    if (lastWeekPnL !== 0) {
      weekOverWeekGrowth = ((thisWeekPnL - lastWeekPnL) / Math.abs(lastWeekPnL)) * 100;
    } else if (thisWeekPnL !== 0) {
      weekOverWeekGrowth = thisWeekPnL > 0 ? 100 : -100;
    }

    // 3. Monthly Growth (This Month vs Last Month)
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const startOfThisMonth = new Date(currentYear, currentMonth, 1);
    const startOfLastMonth = new Date(currentYear, currentMonth - 1, 1);
    const endOfLastMonth = new Date(currentYear, currentMonth, 0, 23, 59, 59, 999);

    let thisMonthPnL = 0;
    let lastMonthPnL = 0;

    for (const trade of closedTrades) {
      if (trade.closedAt) {
        const tradeDate = new Date(trade.closedAt);
        if (tradeDate >= startOfThisMonth) {
          thisMonthPnL += trade.netPnl || 0;
        } else if (tradeDate >= startOfLastMonth && tradeDate <= endOfLastMonth) {
          lastMonthPnL += trade.netPnl || 0;
        }
      }
    }

    let monthOverMonthGrowth = 0;
    if (lastMonthPnL !== 0) {
      monthOverMonthGrowth = ((thisMonthPnL - lastMonthPnL) / Math.abs(lastMonthPnL)) * 100;
    } else if (thisMonthPnL !== 0) {
      monthOverMonthGrowth = thisMonthPnL > 0 ? 100 : -100;
    }

    // 4. Capital Growth %
    const initCap = typeof tradingCapital === 'number' ? tradingCapital : Number((tradingCapital as any)?.total || 0);
    const currCap = initCap + totalPnL;
    const capitalGrowthPercent = initCap > 0 ? (totalPnL / initCap) * 100 : 0;

    return {
      totalTrades: new Set(dashboardTrades.map(t => t.tradeGroupId || t.id)).size,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      winRate,
      totalPnL,
      totalFees,
      avgWin,
      avgLoss,
      avgRiskRewardRatio,
      rFactor: totalRFactor,
      profitFactor,
      sharpeRatio: 0,
      winStreak: maxWinStreak,
      losingStreak: maxLosingStreak,
      weekOverWeekGrowth,
      thisWeekPnL,
      lastWeekPnL,
      monthOverMonthGrowth,
      thisMonthPnL,
      lastMonthPnL,
      bestDayProfit,
      bestDayDate,
      worstDayProfit,
      worstDayDate,
      capitalGrowthPercent,
    };
  }, [dashboardTrades, tradingCapital]);
  // ... other code at the top
  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) || accounts[0],
    [accounts, activeAccountId]
  );

  const handleUpdateAccount = useCallback((updatedAcc: TradingAccount) => {
    setAccounts((prev) => {
      const next = prev.map((a) => (a.id === updatedAcc.id ? updatedAcc : a));
      saveAccounts(next, userId);
      return next;
    });
  }, [userId]);

  const todayPnL = useMemo(() => {
    const todayKey = new Date().toISOString().split('T')[0];
    return accountScopedTrades
      .filter((t) => t.status === 'closed' && (t.closedAt || t.openedAt).startsWith(todayKey))
      .reduce((s, t) => s + (t.netPnl ?? t.grossPnl ?? 0), 0);
  }, [accountScopedTrades]);

  const dashboardRef = React.useRef<HTMLDivElement>(null);

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <>
            <motion.div
              ref={dashboardRef}
              className="space-y-8 bento-section"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
            >
              {isDataLoading ? (
                <>
                  <TradingCapitalCardSkeleton />
                  <MetricsGridSkeleton />
                  <ChartSkeleton />
                </>
              ) : (
                <>
                  <TradingCapitalCard
                    capital={tradingCapital}
                    onCapitalUpdate={handleCapitalUpdate}
                    totalPnL={metrics.totalPnL}
                    activeAccount={activeAccount}
                    onUpdateAccount={handleUpdateAccount}
                    todayPnL={todayPnL}
                    usdToInrRate={usdToInrRate}
                  />
                  <EdgeAnalyticsPanel
                    trades={dashboardTrades}
                    plans={dailyPlans}
                    period={dashPeriod}
                    onPeriodChange={setDashPeriod}
                    marketFilter={dashMarket}
                    onMarketFilterChange={setDashMarket}
                    onOpenLeakScan={() => handleTabChange('leaks')}
                    usdToInrRate={usdToInrRate}
                  />
                  <DailyChecklistBanner
                    userId={userId}
                    onOpenChecklist={() => {
                      setActiveTab('journal');
                      setJournalSubTab('checklist');
                    }}
                  />
                  <MetricsGrid metrics={metrics} />
                  <SetupExpectancyTracker
                    trades={dashboardTrades}
                    customSetups={tradingSetups}
                    onOpenManageSetups={() => setIsManageSetupsModalOpen(true)}
                    onNavigateToJournal={() => {
                      setActiveTab('journal');
                      setJournalSubTab('trades');
                    }}
                  />
                  <Suspense fallback={<ChartSkeleton />}>
                    <PerformanceCharts
                      trades={dashboardTrades}
                      initialCapital={activeAccount?.fundingType === 'funded' ? activeAccount.initialCapital : tradingCapital}
                    />
                  </Suspense>
                </>
              )}
            </motion.div>
          </>
        );

      case 'journal': {
        const journalTabs = [
          { id: 'trades', label: 'Trade Logs', icon: ClipboardList, badge: sortedTrades.length > 0 ? String(sortedTrades.length) : undefined },
          { id: 'checklist', label: 'Daily Checklist', icon: CheckSquare, badge: 'Daily' },
          { id: 'mindset', label: 'Mindset & Goals', icon: UserCheck },
          { id: 'selfJournal', label: 'Trading Notes', icon: FileText },
          { id: 'knowledgeHub', label: 'Knowledge Hub', icon: BookOpen },
        ];

        return (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
            className="space-y-6"
          >
            {/* Journal Sub-Navigation */}
            <div className="flex items-center justify-between gap-3 overflow-x-auto pb-1">
              <div className="flex items-center gap-1.5 p-1 bg-black/40 border border-white/10 rounded-xl shrink-0">
                {journalTabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = journalSubTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setJournalSubTab(tab.id as any)}
                      className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all shrink-0 ${isActive
                          ? 'bg-primary text-black shadow-md'
                          : 'text-text-secondary hover:text-white hover:bg-white/5'
                        }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{tab.label}</span>
                      {tab.badge && (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${isActive ? 'bg-black text-primary' : 'bg-primary/20 text-primary'
                            }`}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="px-3 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-xs font-semibold text-cyan-400 flex items-center gap-2 transition-all shadow-sm"
                  title="Export complete journal to Excel (.xlsx)"
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Export .xlsx</span>
                </button>
              </div>
            </div>

            {/* Sub-Tab Content */}
            {journalSubTab === 'trades' && (
              <div className="space-y-4">
                <SessionRuleBar
                  trades={accountScopedTrades}
                  userId={userId}
                  onLogTrade={() => { setEditingUniversalTrade(null); setIsUniversalLogOpen(true); }}
                  onOpenImport={() => setIsImportModalOpen(true)}
                  onOpenLeakScan={() => handleTabChange('leaks')}
                />
                {isDataLoading ? (
                  <div className="glass-card p-12 text-center">
                    <LoadingSpinner size="lg" />
                    <p className="mt-4 text-text-secondary">Loading Journal...</p>
                  </div>
                ) : sortedTrades.length > 0 ? (
                  <Suspense fallback={<ChartSkeleton />}>
                    <TradeHistoryTable
                      trades={sortedTrades}
                      onEdit={(trade) => { setEditingUniversalTrade(trade); setIsUniversalLogOpen(true); }}
                      onDelete={(trade) => openModal('delete', trade)}
                      onClose={(trade) => openModal('close', trade)}
                      selectedTradeIds={selectedTradeIds}
                      setSelectedTradeIds={setSelectedTradeIds}
                      filterStatus={filterStatus}
                      setFilterStatus={setFilterStatus}
                      filterDate={filterDate}
                      setFilterDate={setFilterDate}
                      onDeleteMultiple={handleDeleteMultipleTrades}
                      onImportCsv={handleImportCsv}
                      onAddTradeClick={() => { setEditingUniversalTrade(null); setIsUniversalLogOpen(true); }}
                      onResetJournalClick={() => openModal('resetJournal')}
                      setups={tradingSetups}
                      onUpdateTradeSetup={handleUpdateTradeSetup}
                      onOpenManageSetups={() => setIsManageSetupsModalOpen(true)}
                      onAddNewSetup={handleAddNewSetup}
                    />
                  </Suspense>
                ) : (
                  <Suspense fallback={<ChartSkeleton />}>
                    <EmptyJournal
                      onAddTradeClick={() => { setEditingUniversalTrade(null); setIsUniversalLogOpen(true); }}
                      onImportCsv={handleImportCsv}
                    />
                  </Suspense>
                )}
              </div>
            )}

            {journalSubTab === 'checklist' && (
              <DailyChecklistView userId={userId} />
            )}

            {journalSubTab === 'mindset' && (
              <Suspense fallback={<ChartSkeleton />}>
                <SelfJournalView onEntriesUpdated={refreshSelfEntries} />
              </Suspense>
            )}

            {journalSubTab === 'selfJournal' && (
              <Suspense fallback={<ChartSkeleton />}>
                <TradingNotesView onNotesUpdated={refreshSelfEntries} />
              </Suspense>
            )}

            {journalSubTab === 'knowledgeHub' && (
              <Suspense fallback={<ChartSkeleton />}>
                <KnowledgeHubView onItemsUpdated={refreshKnowledge} />
              </Suspense>
            )}
          </motion.div>
        );
      }

      case 'leaks':
        return (
          <Suspense fallback={<ChartSkeleton />}>
            <LeakScanView
              trades={accountScopedTrades}
              userId={userId}
              onLogTrade={() => { setEditingUniversalTrade(null); setIsUniversalLogOpen(true); }}
              onOpenImport={() => setIsImportModalOpen(true)}
              onPlanRulesChanged={setPlanRules}
            />
          </Suspense>
        );

      case 'plan':
        return (
          <Suspense fallback={<ChartSkeleton />}>
            <DailyPlanView userId={userId} setups={tradingSetups} planRules={planRules} />
          </Suspense>
        );

      case 'review':
        return (
          <Suspense fallback={<ChartSkeleton />}>
            <WeeklyReviewView
              trades={accountScopedTrades}
              userId={userId}
              onGoToPlan={() => handleTabChange('plan')}
            />
          </Suspense>
        );

      case 'settings':
        return (
          <Suspense fallback={<ChartSkeleton />}>
            <SettingsView
              userId={userId}
              userEmail={userEmail}
              trades={trades}
              accounts={accounts}
              onAccountsChange={setAccounts}
              usdToInrRate={usdToInrRate}
              onUpdateExchangeRate={handleUpdateExchangeRate}
              onOpenMT5={() => setIsMT5ModalOpen(true)}
              onOpenImport={() => setIsImportModalOpen(true)}
              capital={tradingCapital}
            />
          </Suspense>
        );

      case 'calculator':
        return (
          <Suspense fallback={<ChartSkeleton />}>
            <ToolsHubView initialCapital={activeAccount?.fundingType === 'funded' ? activeAccount.initialCapital : tradingCapital} />
          </Suspense>
        );

      case 'checklist':
        return <DailyChecklistView userId={userId} />;

      default:
        return null;
    }
  };

  if (!sessionChecked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthLayout />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <ExchangeRateProvider usdToInrRate={usdToInrRate} market={marketMode}>
        <div className="min-h-[100dvh] text-text-primary relative overflow-x-clip">
          {/* Ambient liquid-aurora backdrop so smoked glass cards & floating bars refract depth */}
          <div className="glass-ambient-canvas" aria-hidden="true">
            <div className="glass-aurora-orb glass-aurora-orb-1" />
            <div className="glass-aurora-orb glass-aurora-orb-2" />
            <div className="glass-aurora-orb glass-aurora-orb-3" />
            <div className="glass-ambient-grid" />
          </div>

          <div className="relative z-10 flex flex-col min-h-[100dvh]">
            <Header
              activeTab={activeTab}
              onTabChange={handleTabChange}
              onSignOut={handleSignOut}
              userEmail={userEmail}
              usdToInrRate={usdToInrRate}
              onUpdateExchangeRate={handleUpdateExchangeRate}
              realtimeStatus={realtimeStatus}
              onExportExcel={handleExportExcel}
              onOpenMT5={() => setIsMT5ModalOpen(true)}
              onOpenImport={() => setIsImportModalOpen(true)}
              onOpenLogTrade={() => { setEditingUniversalTrade(null); setIsUniversalLogOpen(true); }}
              isDemo={isDemo}
              accounts={accounts}
              activeAccountId={activeAccountId}
              onAccountChange={setActiveAccountId}
            />
            <main className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-32 lg:pb-12 flex-1">
              <ErrorBoundary fallbackTitle="View Rendering Error">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10, scale: 0.994 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.996 }}
                    transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                  >
                    {renderContent()}
                  </motion.div>
                </AnimatePresence>
              </ErrorBoundary>
            </main>

            <MobileBottomNav
              activeTab={activeTab}
              onTabChange={handleTabChange}
              onOpenLogTrade={() => { setEditingUniversalTrade(null); setIsUniversalLogOpen(true); }}
              onOpenMT5={() => setIsMT5ModalOpen(true)}
              onOpenImport={() => setIsImportModalOpen(true)}
            />
          </div>

        <WelcomeModal
          isOpen={showWelcomeModal}
          onComplete={handleCapitalUpdate}
        />

        <Suspense fallback={null}>
          <AddTradeModal
            isOpen={modalState.add}
            onClose={() => closeModal('add')}
            onAddTrade={handleAddTrade}
            market={marketMode}
            setups={tradingSetups}
            onAddNewSetup={handleAddNewSetup}
          />

          <ResetJournalModal
            isOpen={modalState.resetJournal}
            onClose={() => closeModal('resetJournal')}
            onConfirmReset={handleResetJournal}
          />

          <ManageSetupsModal
            isOpen={isManageSetupsModalOpen}
            onClose={() => setIsManageSetupsModalOpen(false)}
            setups={tradingSetups}
            trades={trades}
            onSaveSetups={handleSaveTradingSetups}
          />

          <MT5SyncModal
            isOpen={isMT5ModalOpen}
            onClose={() => setIsMT5ModalOpen(false)}
            existingTrades={trades}
            accounts={accounts}
            activeAccountId={activeAccountId}
            onImportTrades={handleBulkImportTrades}
          />

          <ImportHubModal
            isOpen={isImportModalOpen}
            onClose={() => setIsImportModalOpen(false)}
            existingTrades={trades}
            accounts={accounts}
            activeAccountId={activeAccountId}
            onImportTrades={handleBulkImportTrades}
            onOpenMT5={() => setIsMT5ModalOpen(true)}
          />

          <UniversalLogTradeModal
            isOpen={isUniversalLogOpen}
            onClose={() => { setIsUniversalLogOpen(false); setEditingUniversalTrade(null); }}
            onSaveTrade={handleSaveUniversalTrade}
            accounts={accounts}
            activeAccountId={activeAccountId}
            recentSymbols={recentSymbols}
            setups={tradingSetups}
            usdToInrRate={usdToInrRate}
            editTrade={editingUniversalTrade}
          />
        </Suspense>

        {selectedTrade && (
          <Suspense fallback={null}>
            <EditTradeModal
              isOpen={modalState.edit}
              onClose={() => closeModal('edit')}
              onUpdateTrade={handleUpdateTrade}
              trade={selectedTrade}
              market={marketMode}
              setups={tradingSetups}
            />
            <CloseTradeModal
              isOpen={modalState.close}
              onClose={() => closeModal('close')}
              onConfirmClose={handleCloseTrade}
              trade={selectedTrade}
            />
            <DeleteConfirmationModal
              isOpen={modalState.delete}
              onClose={() => closeModal('delete')}
              onConfirmDelete={handleDeleteTrade}
              trade={selectedTrade}
            />
          </Suspense>
        )}

        <Toaster
          position="bottom-right"
          toastOptions={{
            className: 'bg-background-card text-text-primary border border-border',
            success: {
              iconTheme: {
                primary: '#10B981',
                secondary: '#FFFFFF',
              },
            },
            error: {
              iconTheme: {
                primary: '#EF4444',
                secondary: '#FFFFFF',
              },
            },
          }}
        >
          {(t) => (
            <ToastBar toast={t}>
              {({ icon, message }) => (
                <>
                  {icon}
                  {message}
                  {t.type !== 'loading' && (
                    <button
                      onClick={() => toast.dismiss(t.id)}
                      className="p-1 rounded-full hover:bg-white/10 ml-2 shrink-0"
                    >
                      <X className="w-4 h-4 text-text-secondary" />
                    </button>
                  )}
                </>
              )}
            </ToastBar>
          )}
        </Toaster>
      </div>
    </ExchangeRateProvider>
    </MotionConfig>
  );
}

export default App;
