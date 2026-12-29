import type { MarketType } from '../types/trading';

export type PropFirmCategory = 'cfd' | 'futures';
export type DrawdownType = 'static' | 'trailing' | 'eod_trailing';

export interface PropFirmFeeSchedule {
  /** Flat round-trip commission per standard lot (CFD) or contract (Futures) */
  forexPerLotRT?: number;
  metalsPerLotRT?: number;
  indicesPerLotRT?: number;
  commoditiesPerLotRT?: number;
  cryptoPerLotRT?: number;
  /** Percentage of notional volume round-trip (e.g. 0.0004 = 0.04%) */
  metalsPctNotionalRT?: number;
  cryptoPctNotionalRT?: number;
  stocksPctNotionalRT?: number;
  /** Futures round-trip fees per contract */
  futuresMiniRT?: number;
  futuresMicroRT?: number;
  futuresGoldRT?: number;
  futuresMicroGoldRT?: number;
  futuresCrudeRT?: number;
  futuresMicroCrudeRT?: number;
  futuresCurrencyRT?: number;
  /** Notes describing exact official terms */
  notes: string;
}

export interface PropFirmModel {
  id: string;
  name: string;
  steps: 'Instant' | '1-Step' | '2-Step' | '3-Step';
  sizes: number[];
  dailyLossPct: number | null; // null if no daily loss %
  dailyLossFixedBySize?: Record<number, number>;
  maxDrawdownPct: number;
  maxDrawdownFixedBySize?: Record<number, number>;
  drawdownType: DrawdownType;
  profitTargetPct: number | null; // Phase 1 target (null for instant)
  phase2TargetPct?: number | null;
  profitSplitPct: number; // default trader split
  maxProfitSplitPct?: number;
  leverageFx: number;
  leverageMetals: number;
  leverageIndices: number;
  leverageCrypto: number;
  swapFree?: boolean;
  consistencyRulePct?: number | null;
  weekendHolding: boolean;
  newsTrading: boolean;
  fees: PropFirmFeeSchedule;
}

export interface PropFirm {
  id: string;
  name: string;
  category: PropFirmCategory;
  platforms: string[];
  website: string;
  termsSummary: string;
  models: PropFirmModel[];
}

export const PROP_FIRMS: PropFirm[] = [
  {
    id: 'fundingpips',
    name: 'FundingPips',
    category: 'cfd',
    platforms: ['MT5', 'cTrader', 'Match-Trader'],
    website: 'fundingpips.com',
    termsSummary: 'FX/Metals $5/lot RT standard ($10 Swap-Free, $7 Zero). Indices/Energies $0. Crypto 0.04% notional. Dynamic master leverage.',
    models: [
      {
        id: 'fp_2step_std',
        name: '2-Step Standard',
        steps: '2-Step',
        sizes: [5000, 10000, 25000, 50000, 100000],
        dailyLossPct: 5,
        maxDrawdownPct: 10,
        drawdownType: 'static',
        profitTargetPct: 8,
        phase2TargetPct: 5,
        profitSplitPct: 80,
        maxProfitSplitPct: 100,
        leverageFx: 100,
        leverageMetals: 30,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 5,
          metalsPerLotRT: 5,
          indicesPerLotRT: 0,
          commoditiesPerLotRT: 0,
          cryptoPctNotionalRT: 0.0004,
          notes: '$5/lot RT FX & Metals ($2.50/side). Indices & Energies $0. Crypto 0.04% notional.',
        },
      },
      {
        id: 'fp_2step_pro',
        name: '2-Step Pro / Swap-Free',
        steps: '2-Step',
        sizes: [5000, 10000, 25000, 50000, 100000],
        dailyLossPct: 3,
        maxDrawdownPct: 6,
        drawdownType: 'static',
        profitTargetPct: 6,
        phase2TargetPct: 6,
        profitSplitPct: 80,
        maxProfitSplitPct: 100,
        leverageFx: 30,
        leverageMetals: 10,
        leverageIndices: 5,
        leverageCrypto: 1,
        swapFree: true,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 10,
          metalsPerLotRT: 10,
          indicesPerLotRT: 0,
          commoditiesPerLotRT: 0,
          cryptoPctNotionalRT: 0.0004,
          notes: 'Swap-Free add-on: $10/lot RT FX & Metals. Indices $0. Crypto 0.04% notional.',
        },
      },
      {
        id: 'fp_1step_flex',
        name: '1-Step Flex',
        steps: '1-Step',
        sizes: [5000, 10000, 25000, 50000, 100000],
        dailyLossPct: 4,
        maxDrawdownPct: 12,
        drawdownType: 'trailing',
        profitTargetPct: 10,
        profitSplitPct: 80,
        maxProfitSplitPct: 90,
        leverageFx: 100,
        leverageMetals: 30,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: false,
        fees: {
          forexPerLotRT: 5,
          metalsPerLotRT: 5,
          indicesPerLotRT: 0,
          commoditiesPerLotRT: 0,
          cryptoPctNotionalRT: 0.0004,
          notes: '$5/lot RT FX & Metals. Indices $0. Crypto 0.04% notional.',
        },
      },
      {
        id: 'fp_zero',
        name: 'Zero (Instant Funded)',
        steps: 'Instant',
        sizes: [5000, 10000, 25000, 50000, 100000],
        dailyLossPct: 3,
        maxDrawdownPct: 5,
        drawdownType: 'trailing',
        profitTargetPct: null,
        profitSplitPct: 95,
        leverageFx: 100,
        leverageMetals: 30,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: false,
        newsTrading: false,
        fees: {
          forexPerLotRT: 7,
          metalsPerLotRT: 7,
          indicesPerLotRT: 0,
          commoditiesPerLotRT: 0,
          cryptoPctNotionalRT: 0.0004,
          notes: 'Zero Instant: $7/lot RT FX & Metals. Indices $0. Crypto 0.04% notional.',
        },
      },
    ],
  },
  {
    id: 'ftmo',
    name: 'FTMO',
    category: 'cfd',
    platforms: ['MT5', 'MT4', 'cTrader', 'DXtrade'],
    website: 'ftmo.com',
    termsSummary: 'FX $5/lot RT ($2.50/side). Metals 0.0007%/side notional. Indices $0. Crypto 0.0325%/side. Normal 1:100 vs Swing 1:30.',
    models: [
      {
        id: 'ftmo_normal',
        name: '2-Step Normal',
        steps: '2-Step',
        sizes: [10000, 25000, 50000, 100000, 200000],
        dailyLossPct: 5,
        maxDrawdownPct: 10,
        drawdownType: 'static',
        profitTargetPct: 10,
        phase2TargetPct: 5,
        profitSplitPct: 80,
        maxProfitSplitPct: 90,
        leverageFx: 100,
        leverageMetals: 100,
        leverageIndices: 50,
        leverageCrypto: 3,
        weekendHolding: false,
        newsTrading: false,
        fees: {
          forexPerLotRT: 5,
          metalsPctNotionalRT: 0.000014,
          indicesPerLotRT: 0,
          cryptoPctNotionalRT: 0.00065,
          notes: 'FX $2.50/side ($5 RT). Metals 0.0007%/side (0.0014% RT). Indices $0. Crypto 0.0325%/side (0.065% RT).',
        },
      },
      {
        id: 'ftmo_swing',
        name: '2-Step Swing',
        steps: '2-Step',
        sizes: [10000, 25000, 50000, 100000, 200000],
        dailyLossPct: 5,
        maxDrawdownPct: 10,
        drawdownType: 'static',
        profitTargetPct: 10,
        phase2TargetPct: 5,
        profitSplitPct: 80,
        maxProfitSplitPct: 90,
        leverageFx: 30,
        leverageMetals: 30,
        leverageIndices: 15,
        leverageCrypto: 1,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 5,
          metalsPctNotionalRT: 0.000014,
          indicesPerLotRT: 0,
          cryptoPctNotionalRT: 0.00065,
          notes: 'Same commissions as Normal; 1:30 max leverage; news & weekend holding allowed.',
        },
      },
    ],
  },
  {
    id: 'lucid_trading',
    name: 'Lucid Trading',
    category: 'futures',
    platforms: ['Tradovate', 'NinjaTrader', 'Rithmic'],
    website: 'lucidtrading.com',
    termsSummary: 'Futures prop firm. Mini Indices $3.50 RT, Micros $1.00 RT, Gold GC $4.60 RT, MGC $1.60 RT, CL $4.00 RT, Currencies $4.80 RT. 90% split.',
    models: [
      {
        id: 'lucid_pro',
        name: 'LucidPro (2-Step EOD)',
        steps: '2-Step',
        sizes: [25000, 50000, 100000, 150000],
        dailyLossPct: 2,
        maxDrawdownPct: 4,
        maxDrawdownFixedBySize: { 25000: 1000, 50000: 2000, 100000: 3000, 150000: 4500 },
        drawdownType: 'eod_trailing',
        profitTargetPct: 6,
        profitSplitPct: 90,
        leverageFx: 20,
        leverageMetals: 20,
        leverageIndices: 20,
        leverageCrypto: 1,
        consistencyRulePct: 40,
        weekendHolding: false,
        newsTrading: true,
        fees: {
          futuresMiniRT: 3.5,
          futuresMicroRT: 1.0,
          futuresGoldRT: 4.6,
          futuresMicroGoldRT: 1.6,
          futuresCrudeRT: 4.0,
          futuresMicroCrudeRT: 1.0,
          futuresCurrencyRT: 4.8,
          notes: 'EOD trailing locks at Initial + $100. 40% funded consistency rule. Minis $1.75/side, Micros $0.50/side.',
        },
      },
      {
        id: 'lucid_flex',
        name: 'LucidFlex (1-Step)',
        steps: '1-Step',
        sizes: [25000, 50000, 100000, 150000],
        dailyLossPct: 2.5,
        maxDrawdownPct: 4,
        maxDrawdownFixedBySize: { 25000: 1000, 50000: 2000, 100000: 3000, 150000: 4500 },
        drawdownType: 'eod_trailing',
        profitTargetPct: 6,
        profitSplitPct: 90,
        leverageFx: 20,
        leverageMetals: 20,
        leverageIndices: 20,
        leverageCrypto: 1,
        consistencyRulePct: 40,
        weekendHolding: false,
        newsTrading: true,
        fees: {
          futuresMiniRT: 3.5,
          futuresMicroRT: 1.0,
          futuresGoldRT: 4.6,
          futuresMicroGoldRT: 1.6,
          futuresCrudeRT: 4.0,
          futuresMicroCrudeRT: 1.0,
          futuresCurrencyRT: 4.8,
          notes: 'No consistency rule or buffer once funded. Minis $3.50 RT, Micros $1.00 RT.',
        },
      },
      {
        id: 'lucid_direct',
        name: 'LucidDirect (Instant)',
        steps: 'Instant',
        sizes: [25000, 50000, 100000, 150000],
        dailyLossPct: 2.5,
        maxDrawdownPct: 4,
        maxDrawdownFixedBySize: { 25000: 1000, 50000: 2000, 100000: 3000, 150000: 4500 },
        drawdownType: 'eod_trailing',
        profitTargetPct: null,
        profitSplitPct: 90,
        leverageFx: 20,
        leverageMetals: 20,
        leverageIndices: 20,
        leverageCrypto: 1,
        weekendHolding: false,
        newsTrading: true,
        fees: {
          futuresMiniRT: 3.5,
          futuresMicroRT: 1.0,
          futuresGoldRT: 4.6,
          futuresMicroGoldRT: 1.6,
          futuresCrudeRT: 4.0,
          futuresMicroCrudeRT: 1.0,
          futuresCurrencyRT: 4.8,
          notes: 'Instant funded Futures account. Standard Lucid per-contract commissions.',
        },
      },
    ],
  },
  {
    id: 'fundedsquad',
    name: 'FundedSquad',
    category: 'cfd',
    platforms: ['MT5', 'cTrader'],
    website: 'fundedsquad.com',
    termsSummary: 'Official Help Center: FX $7/lot RT, Metals $7/lot RT, Indices $0, Commodities $0, Crypto $0. Daily 3%, Max 5–10%, up to 100% split.',
    models: [
      {
        id: 'fs_instant_lite',
        name: 'Instant Lite',
        steps: 'Instant',
        sizes: [2500, 5000, 10000, 25000, 50000, 100000],
        dailyLossPct: 3,
        maxDrawdownPct: 6,
        drawdownType: 'trailing',
        profitTargetPct: null,
        profitSplitPct: 80,
        maxProfitSplitPct: 100,
        leverageFx: 50,
        leverageMetals: 20,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 7,
          metalsPerLotRT: 7,
          indicesPerLotRT: 0,
          commoditiesPerLotRT: 0,
          cryptoPerLotRT: 0,
          notes: 'FX & Metals $7/lot RT. Indices, Commodities & Crypto $0 commission.',
        },
      },
      {
        id: 'fs_instant_flex',
        name: 'Instant Flex',
        steps: 'Instant',
        sizes: [2500, 5000, 10000, 25000, 50000, 100000],
        dailyLossPct: 3,
        maxDrawdownPct: 5,
        drawdownType: 'static',
        profitTargetPct: null,
        profitSplitPct: 80,
        maxProfitSplitPct: 100,
        leverageFx: 100,
        leverageMetals: 30,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 7,
          metalsPerLotRT: 7,
          indicesPerLotRT: 0,
          commoditiesPerLotRT: 0,
          cryptoPerLotRT: 0,
          notes: 'FX & Metals $7/lot RT. Static 5% drawdown, 3% daily limit.',
        },
      },
      {
        id: 'fs_1step_flex',
        name: '1-Step Flex',
        steps: '1-Step',
        sizes: [5000, 10000, 25000, 50000, 100000, 200000],
        dailyLossPct: 3,
        maxDrawdownPct: 10,
        drawdownType: 'static',
        profitTargetPct: 10,
        profitSplitPct: 80,
        maxProfitSplitPct: 100,
        leverageFx: 100,
        leverageMetals: 30,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 7,
          metalsPerLotRT: 7,
          indicesPerLotRT: 0,
          commoditiesPerLotRT: 0,
          cryptoPerLotRT: 0,
          notes: 'FX & Metals $7/lot RT. Indices, Commodities & Crypto $0.',
        },
      },
      {
        id: 'fs_2step',
        name: '2-Step Challenge',
        steps: '2-Step',
        sizes: [5000, 10000, 25000, 50000, 100000, 200000],
        dailyLossPct: 4,
        maxDrawdownPct: 10,
        drawdownType: 'static',
        profitTargetPct: 8,
        phase2TargetPct: 5,
        profitSplitPct: 80,
        maxProfitSplitPct: 100,
        leverageFx: 100,
        leverageMetals: 30,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 7,
          metalsPerLotRT: 7,
          indicesPerLotRT: 0,
          commoditiesPerLotRT: 0,
          cryptoPerLotRT: 0,
          notes: 'FX & Metals $7/lot RT. Indices, Commodities & Crypto $0.',
        },
      },
    ],
  },
  {
    id: 'fundednext',
    name: 'FundedNext',
    category: 'cfd',
    platforms: ['MT5', 'MT4', 'cTrader', 'Match-Trader'],
    website: 'fundednext.com',
    termsSummary: 'Stellar 1/2-Step: FX $5/lot RT (Lite $7/lot RT), Metals 0.0016%, Indices $0, Crypto 0.04%. Split 80–95%.',
    models: [
      {
        id: 'fn_stellar_2step',
        name: 'Stellar 2-Step',
        steps: '2-Step',
        sizes: [6000, 15000, 25000, 50000, 100000, 200000],
        dailyLossPct: 5,
        maxDrawdownPct: 10,
        drawdownType: 'static',
        profitTargetPct: 8,
        phase2TargetPct: 5,
        profitSplitPct: 80,
        maxProfitSplitPct: 95,
        leverageFx: 100,
        leverageMetals: 25,
        leverageIndices: 25,
        leverageCrypto: 1,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 5,
          commoditiesPerLotRT: 5,
          metalsPctNotionalRT: 0.000016,
          indicesPerLotRT: 0,
          cryptoPctNotionalRT: 0.0004,
          stocksPctNotionalRT: 0.00004,
          notes: 'FX/Energy $5/lot RT. Metals 0.0016%. Indices $0. Crypto 0.04%.',
        },
      },
      {
        id: 'fn_stellar_1step',
        name: 'Stellar 1-Step',
        steps: '1-Step',
        sizes: [6000, 15000, 25000, 50000, 100000, 200000],
        dailyLossPct: 3,
        maxDrawdownPct: 6,
        drawdownType: 'static',
        profitTargetPct: 10,
        profitSplitPct: 90,
        maxProfitSplitPct: 95,
        leverageFx: 100,
        leverageMetals: 25,
        leverageIndices: 25,
        leverageCrypto: 1,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 5,
          commoditiesPerLotRT: 5,
          metalsPctNotionalRT: 0.000016,
          indicesPerLotRT: 0,
          cryptoPctNotionalRT: 0.0004,
          notes: 'FX/Energy $5/lot RT. Metals 0.0016%. Indices $0. Crypto 0.04%.',
        },
      },
      {
        id: 'fn_stellar_lite',
        name: 'Stellar Lite',
        steps: '2-Step',
        sizes: [5000, 10000, 25000, 50000, 100000],
        dailyLossPct: 4,
        maxDrawdownPct: 8,
        drawdownType: 'static',
        profitTargetPct: 8,
        phase2TargetPct: 4,
        profitSplitPct: 80,
        maxProfitSplitPct: 95,
        leverageFx: 100,
        leverageMetals: 25,
        leverageIndices: 25,
        leverageCrypto: 1,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 7,
          commoditiesPerLotRT: 7,
          metalsPctNotionalRT: 0.000016,
          indicesPerLotRT: 0,
          cryptoPctNotionalRT: 0.0004,
          notes: 'Lite: FX/Energy $7/lot RT. Metals 0.0016%. Indices $0. Crypto 0.04%.',
        },
      },
    ],
  },
  {
    id: 'the5ers',
    name: 'The5ers',
    category: 'cfd',
    platforms: ['MT5', 'cTrader', 'TradingView'],
    website: 'the5ers.com',
    termsSummary: 'Official raw feed: FX $4/lot RT ($2/side), Metals 0.002% volume, Indices $0. Split scales 80–100%.',
    models: [
      {
        id: 't5_high_stakes',
        name: 'High Stakes (2-Step)',
        steps: '2-Step',
        sizes: [5000, 10000, 25000, 50000, 100000],
        dailyLossPct: 5,
        maxDrawdownPct: 10,
        drawdownType: 'static',
        profitTargetPct: 8,
        phase2TargetPct: 5,
        profitSplitPct: 80,
        maxProfitSplitPct: 100,
        leverageFx: 100,
        leverageMetals: 30,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 4,
          metalsPctNotionalRT: 0.00002,
          indicesPerLotRT: 0,
          notes: 'FX $4/lot RT ($2/side). Metals 0.002% volume. Indices $0.',
        },
      },
      {
        id: 't5_hyper_growth',
        name: 'Hyper Growth (1-Step)',
        steps: '1-Step',
        sizes: [5000, 10000, 20000],
        dailyLossPct: 3,
        maxDrawdownPct: 6,
        drawdownType: 'static',
        profitTargetPct: 10,
        profitSplitPct: 50,
        maxProfitSplitPct: 100,
        leverageFx: 30,
        leverageMetals: 10,
        leverageIndices: 10,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 4,
          metalsPctNotionalRT: 0.00002,
          indicesPerLotRT: 0,
          notes: 'Same raw commission schedule across all The5ers programs.',
        },
      },
      {
        id: 't5_bootcamp',
        name: 'Bootcamp (3-Step)',
        steps: '3-Step',
        sizes: [20000, 100000, 250000],
        dailyLossPct: null,
        maxDrawdownPct: 5,
        drawdownType: 'static',
        profitTargetPct: 6,
        profitSplitPct: 50,
        maxProfitSplitPct: 100,
        leverageFx: 10,
        leverageMetals: 5,
        leverageIndices: 5,
        leverageCrypto: 1,
        weekendHolding: true,
        newsTrading: true,
        fees: {
          forexPerLotRT: 4,
          metalsPctNotionalRT: 0.00002,
          indicesPerLotRT: 0,
          notes: '3-Step Bootcamp, max loss 5% static, no daily pause limit.',
        },
      },
    ],
  },
  {
    id: 'topstep',
    name: 'Topstep',
    category: 'futures',
    platforms: ['TopstepX', 'Tradovate', 'NinjaTrader'],
    website: 'topstep.com',
    termsSummary: 'CME Futures. EOD trailing MLL locks at starting balance. Standard exchange + clearing fees (~$4.10 RT mini / ~$1.24 RT micro). 90% split.',
    models: [
      {
        id: 'ts_combine',
        name: 'Trading Combine',
        steps: '1-Step',
        sizes: [50000, 100000, 150000],
        dailyLossPct: 2,
        dailyLossFixedBySize: { 50000: 1000, 100000: 2000, 150000: 3000 },
        maxDrawdownPct: 4,
        maxDrawdownFixedBySize: { 50000: 2000, 100000: 3000, 150000: 4500 },
        drawdownType: 'eod_trailing',
        profitTargetPct: 6,
        profitSplitPct: 90,
        leverageFx: 20,
        leverageMetals: 20,
        leverageIndices: 20,
        leverageCrypto: 1,
        consistencyRulePct: 50,
        weekendHolding: false,
        newsTrading: true,
        fees: {
          futuresMiniRT: 4.1,
          futuresMicroRT: 1.24,
          futuresGoldRT: 4.8,
          futuresMicroGoldRT: 1.64,
          futuresCrudeRT: 4.2,
          futuresMicroCrudeRT: 1.24,
          notes: 'Exchange + clearing + NFA fees: ~$4.10 RT Mini, ~$1.24 RT Micro (TopstepX zero platform commission).',
        },
      },
    ],
  },
  {
    id: 'alpha_capital',
    name: 'Alpha Capital Group',
    category: 'cfd',
    platforms: ['MT5', 'cTrader', 'DXtrade'],
    website: 'alphacapitalgroup.uk',
    termsSummary: 'Standard: $0 commission. Raw: $2.50/lot RT FX & Metals, Indices $0. Split 80%.',
    models: [
      {
        id: 'acg_pro_raw',
        name: 'Alpha Pro (Raw)',
        steps: '2-Step',
        sizes: [5000, 10000, 25000, 50000, 100000, 200000],
        dailyLossPct: 5,
        maxDrawdownPct: 10,
        drawdownType: 'static',
        profitTargetPct: 8,
        phase2TargetPct: 5,
        profitSplitPct: 80,
        leverageFx: 100,
        leverageMetals: 30,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: false,
        newsTrading: false,
        fees: { forexPerLotRT: 2.5, metalsPerLotRT: 2.5, indicesPerLotRT: 0, notes: 'Raw account: $2.50/lot RT FX & Metals. Indices $0.' },
      },
      {
        id: 'acg_pro_std',
        name: 'Alpha Pro (Standard $0 Comm)',
        steps: '2-Step',
        sizes: [5000, 10000, 25000, 50000, 100000, 200000],
        dailyLossPct: 5,
        maxDrawdownPct: 10,
        drawdownType: 'static',
        profitTargetPct: 8,
        phase2TargetPct: 5,
        profitSplitPct: 80,
        leverageFx: 100,
        leverageMetals: 30,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: false,
        newsTrading: false,
        fees: { forexPerLotRT: 0, metalsPerLotRT: 0, indicesPerLotRT: 0, notes: 'Standard spread-only account: $0 commission across FX, Metals & Indices.' },
      },
      {
        id: 'acg_swing',
        name: 'Alpha Swing',
        steps: '2-Step',
        sizes: [10000, 25000, 50000, 100000, 200000],
        dailyLossPct: 5,
        maxDrawdownPct: 10,
        drawdownType: 'static',
        profitTargetPct: 10,
        phase2TargetPct: 5,
        profitSplitPct: 80,
        leverageFx: 30,
        leverageMetals: 10,
        leverageIndices: 10,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: true,
        fees: { forexPerLotRT: 2.5, metalsPerLotRT: 2.5, indicesPerLotRT: 0, notes: 'Weekend & news holding enabled. 1:30 FX leverage.' },
      },
      {
        id: 'acg_one',
        name: 'Alpha One (1-Step)',
        steps: '1-Step',
        sizes: [5000, 10000, 25000, 50000, 100000],
        dailyLossPct: 4,
        maxDrawdownPct: 6,
        drawdownType: 'trailing',
        profitTargetPct: 10,
        profitSplitPct: 80,
        leverageFx: 50,
        leverageMetals: 20,
        leverageIndices: 10,
        leverageCrypto: 2,
        weekendHolding: false,
        newsTrading: false,
        fees: { forexPerLotRT: 2.5, metalsPerLotRT: 2.5, indicesPerLotRT: 0, notes: '1-Step trailing drawdown evaluation.' },
      },
    ],
  },
  {
    id: 'e8_markets',
    name: 'E8 Markets',
    category: 'cfd',
    platforms: ['Match-Trader', 'cTrader', 'TradeLocker'],
    website: 'e8markets.com',
    termsSummary: 'Raw: FX $5/lot RT, Metals & Indices $6/lot RT. Standard: $0 commission. Split 80–100%.',
    models: [
      {
        id: 'e8_one',
        name: 'E8 One (1-Step)',
        steps: '1-Step',
        sizes: [5000, 10000, 25000, 50000, 100000, 200000],
        dailyLossPct: 3,
        maxDrawdownPct: 6,
        drawdownType: 'eod_trailing',
        profitTargetPct: 9,
        profitSplitPct: 80,
        maxProfitSplitPct: 100,
        leverageFx: 50,
        leverageMetals: 20,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: true,
        fees: { forexPerLotRT: 5, metalsPerLotRT: 6, indicesPerLotRT: 6, notes: 'Raw spread: FX $5/lot RT, Metals & Indices $6/lot RT.' },
      },
      {
        id: 'e8_pro',
        name: 'E8 Pro (Static)',
        steps: '2-Step',
        sizes: [25000, 50000, 100000, 250000],
        dailyLossPct: 4,
        maxDrawdownPct: 8,
        drawdownType: 'static',
        profitTargetPct: 8,
        phase2TargetPct: 5,
        profitSplitPct: 80,
        maxProfitSplitPct: 100,
        leverageFx: 100,
        leverageMetals: 30,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: true,
        fees: { forexPerLotRT: 5, metalsPerLotRT: 6, indicesPerLotRT: 6, notes: 'Static drawdown protects post-payout growth.' },
      },
    ],
  },
  {
    id: 'apex_trader_funding',
    name: 'Apex Trader Funding',
    category: 'futures',
    platforms: ['Rithmic', 'Tradovate', 'WealthCharts'],
    website: 'apextraderfunding.com',
    termsSummary: 'Futures Eval & PA. Standard CME exchange/clearing fees per contract (~$4.10 RT mini / ~$1.20 RT micro). 100% first $25K / 90% after.',
    models: [
      {
        id: 'apex_intraday',
        name: 'Evaluation (Intraday Trailing)',
        steps: '1-Step',
        sizes: [25000, 50000, 100000, 150000],
        dailyLossPct: null,
        maxDrawdownPct: 5,
        maxDrawdownFixedBySize: { 25000: 1500, 50000: 2500, 100000: 3000, 150000: 5000 },
        drawdownType: 'trailing',
        profitTargetPct: 6,
        profitSplitPct: 90,
        maxProfitSplitPct: 100,
        leverageFx: 20,
        leverageMetals: 20,
        leverageIndices: 20,
        leverageCrypto: 1,
        weekendHolding: false,
        newsTrading: true,
        fees: { futuresMiniRT: 4.1, futuresMicroRT: 1.2, futuresGoldRT: 4.8, futuresMicroGoldRT: 1.6, futuresCrudeRT: 4.2, notes: 'Intraday trailing tracks open equity peak until Initial + $100.' },
      },
      {
        id: 'apex_eod',
        name: 'Evaluation (EOD Drawdown)',
        steps: '1-Step',
        sizes: [25000, 50000, 100000, 150000],
        dailyLossPct: 2,
        maxDrawdownPct: 4,
        maxDrawdownFixedBySize: { 25000: 1500, 50000: 2000, 100000: 3000, 150000: 4500 },
        drawdownType: 'eod_trailing',
        profitTargetPct: 6,
        profitSplitPct: 90,
        maxProfitSplitPct: 100,
        leverageFx: 20,
        leverageMetals: 20,
        leverageIndices: 20,
        leverageCrypto: 1,
        weekendHolding: false,
        newsTrading: true,
        fees: { futuresMiniRT: 4.1, futuresMicroRT: 1.2, futuresGoldRT: 4.8, futuresMicroGoldRT: 1.6, futuresCrudeRT: 4.2, notes: 'Updates trailing floor strictly at end-of-day close.' },
      },
    ],
  },
  {
    id: 'maven_trading',
    name: 'Maven Trading',
    category: 'cfd',
    platforms: ['MT5', 'cTrader', 'Match-Trader'],
    website: 'maventrading.com',
    termsSummary: 'Instant, 1-Step, 2-Step & 3-Step programs ($2K–$100K). Raw broker commission ~$5/lot RT FX/Metals, Indices $0. Split 80%.',
    models: [
      {
        id: 'maven_instant',
        name: 'Instant Funding',
        steps: 'Instant',
        sizes: [2000, 5000, 10000, 20000, 50000, 100000],
        dailyLossPct: 2,
        maxDrawdownPct: 3,
        drawdownType: 'trailing',
        profitTargetPct: null,
        profitSplitPct: 80,
        leverageFx: 75,
        leverageMetals: 20,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: false,
        fees: { forexPerLotRT: 5, metalsPerLotRT: 5, indicesPerLotRT: 0, notes: 'Trailing 3% overall, 2% daily. Raw broker fee ~$5/lot RT FX/Metals.' },
      },
      {
        id: 'maven_2step',
        name: '2-Step Challenge',
        steps: '2-Step',
        sizes: [2000, 5000, 10000, 20000, 50000, 100000],
        dailyLossPct: 4,
        maxDrawdownPct: 8,
        drawdownType: 'static',
        profitTargetPct: 8,
        phase2TargetPct: 5,
        profitSplitPct: 80,
        leverageFx: 75,
        leverageMetals: 20,
        leverageIndices: 20,
        leverageCrypto: 2,
        weekendHolding: true,
        newsTrading: true,
        fees: { forexPerLotRT: 5, metalsPerLotRT: 5, indicesPerLotRT: 0, notes: 'Static 8% drawdown, 4% daily limit. ~$5/lot RT FX/Metals.' },
      },
    ],
  },
];

export function getPropFirm(firmId?: string): PropFirm | undefined {
  return PROP_FIRMS.find((f) => f.id === firmId);
}

export function getPropFirmModel(firmId?: string, modelId?: string): PropFirmModel | undefined {
  return getPropFirm(firmId)?.models.find((m) => m.id === modelId);
}

/**
 * Exact commission calculation for a trade placed on a funded prop firm account.
 */
export function calculatePropFirmFee(params: {
  firmId?: string;
  modelId?: string;
  market: MarketType;
  symbol: string;
  lots: number;
  quantity: number;
  entryPrice: number;
  exitPrice?: number;
}): number {
  const model = getPropFirmModel(params.firmId, params.modelId);
  const firm = getPropFirm(params.firmId);
  if (!model || !firm) return 0;

  const f = model.fees;
  const sym = (params.symbol || '').toUpperCase();
  const lots = Math.max(0, params.lots || 0);
  const legs = params.exitPrice && params.exitPrice > 0 ? 1 : 0.5; // full RT when closed, entry leg when open
  const notionalRT = params.quantity * params.entryPrice + (params.exitPrice ? params.quantity * params.exitPrice : 0);

  if (firm.category === 'futures') {
    const isMicro = /^(M[A-Z]{2,3}|MYM|MES|MNQ|M2K|MGC|MCL)/.test(sym);
    if (/GC|GOLD|XAU/.test(sym)) return Number(((isMicro ? f.futuresMicroGoldRT ?? 1.6 : f.futuresGoldRT ?? 4.6) * lots * legs).toFixed(2));
    if (/CL|CRUDE/.test(sym)) return Number(((isMicro ? f.futuresMicroCrudeRT ?? 1.0 : f.futuresCrudeRT ?? 4.0) * lots * legs).toFixed(2));
    if (/6E|6B|6A|6J/.test(sym)) return Number((((f.futuresCurrencyRT ?? 4.8) * lots * legs)).toFixed(2));
    return Number((((isMicro ? f.futuresMicroRT ?? 1.0 : f.futuresMiniRT ?? 3.5) * lots * legs)).toFixed(2));
  }

  if (params.market === 'crypto') {
    if (f.cryptoPctNotionalRT !== undefined) return Number((notionalRT * f.cryptoPctNotionalRT * 0.5).toFixed(4));
    return Number((((f.cryptoPerLotRT ?? 0) * lots * legs)).toFixed(2));
  }
  if (params.market === 'metals') {
    if (f.metalsPctNotionalRT !== undefined) return Number((notionalRT * f.metalsPctNotionalRT * 0.5).toFixed(2));
    return Number((((f.metalsPerLotRT ?? 5) * lots * legs)).toFixed(2));
  }
  if (params.market === 'indices') {
    return Number((((f.indicesPerLotRT ?? 0) * lots * legs)).toFixed(2));
  }
  if (params.market === 'commodities') {
    return Number((((f.commoditiesPerLotRT ?? 0) * lots * legs)).toFixed(2));
  }
  if (params.market === 'stocks') {
    if (f.stocksPctNotionalRT !== undefined) return Number((notionalRT * f.stocksPctNotionalRT * 0.5).toFixed(2));
    return 0;
  }
  // Forex / Currency
  return Number((((f.forexPerLotRT ?? 5) * lots * legs)).toFixed(2));
}
