export type FibFrvpTimeframe = 'Monthly' | 'Weekly' | 'Daily' | '4H' | '1H' | '15M' | '5M';

export interface DailyChecklistData {
  id: string;
  date: string; // YYYY-MM-DD
  userId?: string;

  // SECTION 1 — Multi-Timeframe Market Structure
  marketStructure: {
    monthly: boolean;
    weekly: boolean;
    daily: boolean;
    fourHour: boolean; // 4H
    oneHour: boolean;  // 1H
    fifteenMin: boolean; // 15M
  };

  // SECTION 2 — Mark Fib and FRVP Swing-to-Swing Across All Timeframes
  fibFrvpTimeframes: string[]; // Selected timeframe chips

  // SECTION 3 — Establish Market Bias
  marketBias: string;

  // SECTION 4 — Turn On CMM Indicator and Mark Zones
  cmmZonesMarked: boolean;

  // SECTION 5 — Entry Confirmation
  entryConfirmation: {
    priceAction: {
      pinBar: boolean;
      engulfingCandle: boolean;
      insideBar: boolean;
    };
    indicatorLiquidity: {
      vmcSignal: boolean;
      sfp: boolean; // Swing Failure Pattern
    };
  };

  createdAt: string;
  updatedAt: string;
}

export const FIB_FRVP_TIMEFRAME_OPTIONS: FibFrvpTimeframe[] = [
  'Monthly',
  'Weekly',
  'Daily',
  '4H',
  '1H',
  '15M',
  '5M',
];

export const createDefaultDailyChecklist = (date: string, userId?: string): DailyChecklistData => ({
  id: `checklist_${date}`,
  date,
  userId,
  marketStructure: {
    monthly: false,
    weekly: false,
    daily: false,
    fourHour: false,
    oneHour: false,
    fifteenMin: false,
  },
  fibFrvpTimeframes: [],
  marketBias: '',
  cmmZonesMarked: false,
  entryConfirmation: {
    priceAction: {
      pinBar: false,
      engulfingCandle: false,
      insideBar: false,
    },
    indicatorLiquidity: {
      vmcSignal: false,
      sfp: false,
    },
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

export interface ChecklistCompletionStats {
  percentage: number;
  totalItems: number;
  completedItems: number;
  sectionStatus: {
    marketStructure: boolean;
    fibFrvp: boolean;
    marketBias: boolean;
    cmmZones: boolean;
    entryConfirmation: boolean;
  };
  completedSectionsCount: number;
}

export function calculateChecklistStats(checklist: DailyChecklistData): ChecklistCompletionStats {
  const ms = checklist.marketStructure;
  const msItems = [ms.monthly, ms.weekly, ms.daily, ms.fourHour, ms.oneHour, ms.fifteenMin];
  const msCompleted = msItems.filter(Boolean).length;
  const isMsSectionDone = msCompleted > 0;

  const isFibFrvpDone = (checklist.fibFrvpTimeframes || []).length > 0;
  const isBiasDone = Boolean(checklist.marketBias && checklist.marketBias.trim().length > 0);
  const isCmmDone = Boolean(checklist.cmmZonesMarked);

  const pa = checklist.entryConfirmation?.priceAction || { pinBar: false, engulfingCandle: false, insideBar: false };
  const il = checklist.entryConfirmation?.indicatorLiquidity || { vmcSignal: false, sfp: false };
  const paItems = [pa.pinBar, pa.engulfingCandle, pa.insideBar];
  const ilItems = [il.vmcSignal, il.sfp];
  const paCompleted = paItems.filter(Boolean).length;
  const ilCompleted = ilItems.filter(Boolean).length;
  const isEntryConfirmationDone = paCompleted > 0 || ilCompleted > 0;

  // Total individual actionable criteria = 14:
  // 6 (Market Structure checkboxes)
  // + 1 (Fib/FRVP timeframes selected)
  // + 1 (Market Bias written)
  // + 1 (CMM marked)
  // + 3 (Price Action confirmations)
  // + 2 (Indicator/Liquidity confirmations)
  const totalItems = 14;
  const completedItems =
    msCompleted +
    (isFibFrvpDone ? 1 : 0) +
    (isBiasDone ? 1 : 0) +
    (isCmmDone ? 1 : 0) +
    paCompleted +
    ilCompleted;

  const percentage = Math.min(100, Math.round((completedItems / totalItems) * 100));

  const sectionStatus = {
    marketStructure: isMsSectionDone,
    fibFrvp: isFibFrvpDone,
    marketBias: isBiasDone,
    cmmZones: isCmmDone,
    entryConfirmation: isEntryConfirmationDone,
  };

  const completedSectionsCount = Object.values(sectionStatus).filter(Boolean).length;

  return {
    percentage,
    totalItems,
    completedItems,
    sectionStatus,
    completedSectionsCount,
  };
}
