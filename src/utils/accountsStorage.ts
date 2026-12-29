import type {
  DailyPlan,
  SessionRule,
  TradingAccount,
  UserTradingDefaults,
} from '../types/trading';

const getKey = (prefix: string, userId?: string | null) => `${prefix}_${userId || 'default'}`;

const safeRead = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const safeWrite = <T>(key: string, value: T): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('localStorage write failed:', key, err);
  }
};

// ---------------- Accounts ----------------

export const DEFAULT_ACCOUNTS = (initialCapital = 5000): TradingAccount[] => [
  {
    id: 'acc_default_primary',
    name: 'Primary Account',
    broker: 'mt5',
    market: 'forex',
    baseCurrency: 'USD',
    initialCapital,
    defaultLeverage: 100,
    feeRate: 0.0005,
    isDefault: true,
    isActive: true,
    createdAt: new Date().toISOString(),
    fundingType: 'own',
  },
];

export const loadAccounts = (userId?: string | null, fallbackCapital = 5000): TradingAccount[] => {
  const stored = safeRead<TradingAccount[]>(getKey('tradex_accounts', userId), []);
  if (stored.length > 0) return stored;
  return DEFAULT_ACCOUNTS(fallbackCapital);
};

export const saveAccounts = (accounts: TradingAccount[], userId?: string | null): void => {
  safeWrite(getKey('tradex_accounts', userId), accounts);
};

// ---------------- Session Rule ("YOUR RULE") ----------------

export const loadActiveSessionRule = (userId?: string | null): SessionRule | null =>
  safeRead<SessionRule | null>(getKey('tradex_session_rule', userId), null);

export const saveActiveSessionRule = (rule: SessionRule | null, userId?: string | null): void => {
  safeWrite(getKey('tradex_session_rule', userId), rule);
};

// ---------------- Sat-out / Flat days ----------------

export const loadSatOutDates = (userId?: string | null): string[] =>
  safeRead<string[]>(getKey('tradex_sat_out_dates', userId), []);

export const toggleSatOutDate = (date: string, userId?: string | null): string[] => {
  const list = new Set(loadSatOutDates(userId));
  if (list.has(date)) list.delete(date);
  else list.add(date);
  const next = Array.from(list).sort();
  safeWrite(getKey('tradex_sat_out_dates', userId), next);
  return next;
};

// ---------------- Daily Plans ----------------

export const loadDailyPlans = (userId?: string | null): DailyPlan[] =>
  safeRead<DailyPlan[]>(getKey('tradex_daily_plans', userId), []);

export const saveDailyPlan = (plan: DailyPlan, userId?: string | null): DailyPlan[] => {
  const existing = loadDailyPlans(userId).filter((p) => p.date !== plan.date);
  const next = [plan, ...existing].sort((a, b) => b.date.localeCompare(a.date));
  safeWrite(getKey('tradex_daily_plans', userId), next);
  return next;
};

// ---------------- Trading Defaults / Settings ----------------

export const DEFAULT_USER_SETTINGS: UserTradingDefaults = {
  displayName: 'Trader',
  defaultRiskPercent: 1,
  usdToInrRate: 85.7,
  monthlyPnlGoal: 1000,
  aiCoachEnabled: true,
  emailPrefs: {
    dailyPlan: true,
    closeDay: true,
    weeklyDigest: true,
    monthlyLeakReport: true,
  },
  pushPrefs: {
    enabled: false,
    dailyPlan: true,
    closeDay: true,
    streakRepair: true,
  },
};

export const loadUserDefaults = (userId?: string | null): UserTradingDefaults => {
  const saved = safeRead<Partial<UserTradingDefaults>>(getKey('tradex_user_defaults', userId), {});
  return {
    ...DEFAULT_USER_SETTINGS,
    ...saved,
    emailPrefs: { ...DEFAULT_USER_SETTINGS.emailPrefs, ...(saved.emailPrefs || {}) },
    pushPrefs: { ...DEFAULT_USER_SETTINGS.pushPrefs, ...(saved.pushPrefs || {}) },
  };
};

export const saveUserDefaults = (defaults: UserTradingDefaults, userId?: string | null): void => {
  safeWrite(getKey('tradex_user_defaults', userId), defaults);
};

// ---------------- Pinned Active Plan Rules (from Leak Scan) ----------------

export const loadPlanRules = (userId?: string | null): string[] =>
  safeRead<string[]>(getKey('tradex_plan_rules', userId), []);

export const togglePlanRule = (ruleText: string, userId?: string | null): string[] => {
  const list = loadPlanRules(userId);
  const exists = list.includes(ruleText);
  const next = exists ? list.filter((r) => r !== ruleText) : [...list, ruleText];
  safeWrite(getKey('tradex_plan_rules', userId), next);
  return next;
};

// ---------------- Weekly AI Coach Notes ----------------

export interface WeeklyCoachNote {
  id: string;
  weekRange: string;
  keepDoing: string;
  fixThis: string;
  nextWeek: string;
  createdAt: string;
}

export const loadWeeklyCoachNotes = (userId?: string | null): WeeklyCoachNote[] =>
  safeRead<WeeklyCoachNote[]>(getKey('tradex_weekly_coach_notes', userId), []);

export const saveWeeklyCoachNote = (note: WeeklyCoachNote, userId?: string | null): WeeklyCoachNote[] => {
  const existing = loadWeeklyCoachNotes(userId).filter((n) => n.weekRange !== note.weekRange);
  const next = [note, ...existing].slice(0, 24);
  safeWrite(getKey('tradex_weekly_coach_notes', userId), next);
  return next;
};
