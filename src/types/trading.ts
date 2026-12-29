export type MarketType =
  | 'crypto'
  | 'forex'
  | 'metals'
  | 'stocks'
  | 'fno'
  | 'commodities'
  | 'currency'
  | 'indices';

export type BrokerId =
  | 'manual'
  | 'mt5'
  | 'delta_india'
  | 'zerodha'
  | 'dhan'
  | 'upstox'
  | 'fyers'
  | 'angel_one'
  | 'groww'
  | 'binance'
  | 'bybit'
  | 'coindcx'
  | 'coinswitch'
  | 'bitunix'
  | 'oanda'
  | 'other';

export type BaseCurrency = 'USD' | 'INR' | 'EUR' | 'GBP' | 'USDT';

export const PRESET_EMOTIONS = [
  'confident',
  'anxious',
  'FOMO',
  'calm',
  'revenge',
  'patient',
  'neutral',
] as const;

export type PresetEmotion = (typeof PRESET_EMOTIONS)[number];

export interface GreeksSnapshot {
  delta?: number;
  gamma?: number;
  theta?: number;
  vega?: number;
  iv?: number;
}

export interface FnoDetails {
  instrumentType?: 'CE' | 'PE' | 'FUT' | 'EQ';
  lotSize?: number;
  expiry?: string;
  strikePrice?: number;
  underlying?: string;
  greeksEntry?: GreeksSnapshot;
  greeksExit?: GreeksSnapshot;
  strategyId?: string;
  strategyKind?: string; // e.g., Straddle, Strangle, Iron Condor, Spread, Custom
  legRole?: string; // e.g., Short Call, Long Hedge, Core Leg
}

export interface TradingAccount {
  id: string;
  name: string;
  broker: BrokerId;
  market: MarketType;
  baseCurrency: BaseCurrency;
  initialCapital: number;
  defaultLeverage: number;
  feeRate: number; // fraction per side, e.g., 0.0005 = 0.05%
  isDefault?: boolean;
  isActive: boolean;
  createdAt: string;
  // Funded Prop Firm fields
  fundingType?: 'own' | 'funded';
  propFirmId?: string;
  propModelId?: string;
  profitSplitPct?: number;
  dailyLossLimitPct?: number | null;
  maxDrawdownPct?: number;
  drawdownType?: 'static' | 'trailing' | 'eod_trailing';
  profitTargetPct?: number | null;
}

export interface Trade {
  id: string;
  tradeGroupId: string;
  userId?: string;
  symbol: string;
  side: 'long' | 'short';
  lots: number;
  quantity: number;
  entryPrice: number;
  exitPrice?: number;
  leverage: number;
  capitalUsed: number;
  margin: number;
  fees: number;
  grossPnl?: number;
  netPnl?: number;
  roi?: number;
  status: 'open' | 'closed';
  openedAt: string;
  closedAt?: string;
  notes?: string;
  tags?: string[];
  stopLoss?: number;
  target?: number;
  riskRewardRatio?: number;
  screenshotUrl?: string;
  setup?: string;
  // Multi-account, multi-market, MT5 & Edge parity fields (all optional for full backward compat)
  accountId?: string;
  broker?: BrokerId;
  market?: MarketType;
  currency?: BaseCurrency;
  segment?: string;
  orderType?: 'maker' | 'taker' | 'market' | 'limit';
  commission?: number;
  swap?: number;
  ticket?: string;
  magicNumber?: number;
  emotionPre?: string;
  emotionPost?: string;
  ruleFollowed?: boolean;
  mistakes?: string[];
  fnoDetails?: FnoDetails;
  isSample?: boolean;
  postTradeAnswer?: string;
}

export interface SessionRule {
  id: string;
  text: string;
  isPreset: boolean;
  createdAt: string;
  active: boolean;
}

export const PRESET_SESSION_RULES = [
  'Stop-loss on every trade',
  'Two trades at most',
  'No trade in the first 15 minutes',
  'No trade for 30 minutes after a loss',
  'Same size on every trade',
  'Only setups from my plan',
] as const;

export interface DailyPlan {
  id: string;
  date: string; // YYYY-MM-DD
  planText: string;
  keySetups: string[];
  conviction?: number; // 1 to 5
  aiScore?: number; // 0 to 100
  aiFeedback?: string;
  closedDayNotes?: string;
  ruleFollowedToday?: boolean;
  satOut?: boolean;
  updatedAt: string;
}

export interface LeakFinding {
  id: string;
  title: string;
  shortRule: string;
  severity: 'critical' | 'warning' | 'info';
  affectedTradeIds: string[];
  affectedCount: number;
  sampleSize: number;
  affectedWinRate: number; // 0-100
  otherWinRate: number; // 0-100
  costImpact: number; // currency impact (negative means cost)
  savedIfSkipped: number;
  description: string;
  needsField?: 'stopLoss' | 'emotionPre' | 'emotionPost' | 'setup' | 'tags';
}

export interface UserTradingDefaults {
  displayName: string;
  age?: number;
  photoUrl?: string;
  defaultRiskPercent: number;
  usdToInrRate: number;
  monthlyPnlGoal: number;
  aiCoachEnabled: boolean;
  emailPrefs: {
    dailyPlan: boolean;
    closeDay: boolean;
    weeklyDigest: boolean;
    monthlyLeakReport: boolean;
  };
  pushPrefs: {
    enabled: boolean;
    dailyPlan: boolean;
    closeDay: boolean;
    streakRepair: boolean;
  };
}

export interface TradingSetup {
  id: string;
  name: string;
  color: string;
  description?: string;
}

export interface SetupExpectancyMetric {
  setup: string;
  color: string;
  totalTrades: number;
  closedTrades: number;
  openTrades: number;
  winningTrades: number;
  losingTrades: number;
  breakEvenTrades: number;
  winRate: number; // 0 to 100
  lossRate: number; // 0 to 100
  winRateDecimal: number; // 0.00 to 1.00
  lossRateDecimal: number; // 0.00 to 1.00
  avgWin: number;
  avgLoss: number;
  expectancy: number;
  expectancyRatio: number;
  totalPnL: number;
  profitFactor: number;
  grossProfit: number;
  grossLoss: number;
  edge: 'strong_positive' | 'positive' | 'neutral' | 'negative';
}

export interface TradingMetrics {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalPnL: number;
  totalFees: number;
  avgWin: number;
  avgLoss: number;
  avgRiskRewardRatio: number;
  rFactor: number;
  profitFactor: number;
  sharpeRatio: number;
  winStreak: number;
  losingStreak: number;
  // Growth & Daily Extremes
  weekOverWeekGrowth: number;
  thisWeekPnL: number;
  lastWeekPnL: number;
  monthOverMonthGrowth: number;
  thisMonthPnL: number;
  lastMonthPnL: number;
  bestDayProfit: number;
  bestDayDate: string;
  worstDayProfit: number;
  worstDayDate: string;
  capitalGrowthPercent: number;
}

export interface LotSizes {
  [key: string]: number;
}

export type JournalFilterStatus = 'all' | 'open' | 'closed';

export interface PositionCalculation {
  symbol: string;
  capitalRisk: number;
  riskPercentage: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  leverage: number;
  lots: number;
  quantity: number;
  margin: number;
  liquidationPrice: number;
  riskRewardRatio: number;
  maxLoss: number;
  maxProfit: number;
  fees: number;
}
