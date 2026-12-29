import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { 
  TrendingUp, 
  TrendingDown, 
  Target, 
  ClipboardList, 
  Ratio, 
  Flame, 
  ZapOff, 
  PlusCircle, 
  MinusCircle, 
  Award, 
  Scale, 
  CalendarRange, 
  CalendarDays, 
  Trophy, 
  ShieldAlert, 
  Percent, 
  Sparkles 
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { TradingMetrics } from '../../types/trading';
import { formatPercentage } from '../../utils/tradingCalculations';
import { CurrencyDisplay } from '../ui/CurrencyDisplay';
import { useMobileDetection } from '../ui/MagicBento';

interface MetricsGridProps {
  metrics: TradingMetrics;
}

export const MetricsGrid: React.FC<MetricsGridProps> = ({ metrics }) => {
  const gridRef = useRef<HTMLDivElement>(null);
  const isMobile = useMobileDetection();
  
  const hasTrades = metrics.totalTrades > 0;
  const neutralColor = 'text-text-primary';
  const neutralBg = 'bg-white/[0.05]';
  const fmtShortUsd = (val: number) => {
    const rounded = Math.round(val || 0);
    return `${rounded < 0 ? '-' : ''}$${Math.abs(rounded)}`;
  };

  const metricCards = [
    {
      title: 'Total P&L',
      value: metrics.totalPnL,
      isCurrency: true,
      icon: metrics.totalPnL >= 0 ? TrendingUp : TrendingDown,
      color: !hasTrades || metrics.totalPnL === 0 ? neutralColor : metrics.totalPnL > 0 ? 'text-[#34D399]' : 'text-danger',
      bgColor: !hasTrades || metrics.totalPnL === 0 ? neutralBg : metrics.totalPnL > 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10',
    },
    {
      title: 'Win Rate',
      value: metrics.winRate,
      formatter: (val: number) => formatPercentage(val),
      icon: Target,
      color: !hasTrades ? neutralColor : 'text-[#34D399]',
      bgColor: !hasTrades ? neutralBg : 'bg-emerald-500/10',
    },
    {
      title: 'R-Factor',
      value: metrics.rFactor,
      formatter: (val: number) => `${val >= 0 ? '+' : ''}${val.toFixed(2)}R`,
      icon: Award,
      color: !hasTrades || metrics.rFactor === 0 ? neutralColor : metrics.rFactor > 0 ? 'text-[#34D399]' : 'text-danger',
      bgColor: !hasTrades || metrics.rFactor === 0 ? neutralBg : metrics.rFactor > 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10',
    },
    {
      title: 'Profit Factor',
      value: metrics.profitFactor,
      formatter: (val: number) => (val >= 99.99 ? '∞' : val.toFixed(2)),
      icon: Scale,
      color: !hasTrades ? neutralColor : metrics.profitFactor >= 1.2 ? 'text-[#34D399]' : metrics.profitFactor >= 1 ? 'text-amber-300' : 'text-danger',
      bgColor: !hasTrades ? neutralBg : metrics.profitFactor >= 1.2 ? 'bg-emerald-500/10' : metrics.profitFactor >= 1 ? 'bg-amber-500/10' : 'bg-rose-500/10',
    },
    {
      title: 'Total Trades',
      value: metrics.totalTrades,
      formatter: (val: number) => Math.round(val).toString(),
      icon: ClipboardList,
      color: neutralColor,
      bgColor: neutralBg,
    },
    {
      title: 'Avg. Win',
      value: metrics.avgWin,
      isCurrency: true,
      icon: PlusCircle,
      color: metrics.avgWin > 0 ? 'text-[#34D399]' : neutralColor,
      bgColor: metrics.avgWin > 0 ? 'bg-emerald-500/10' : neutralBg,
    },
    {
      title: 'Avg. Loss',
      value: metrics.avgLoss,
      isCurrency: true,
      icon: MinusCircle,
      color: metrics.avgLoss > 0 ? 'text-danger' : neutralColor,
      bgColor: metrics.avgLoss > 0 ? 'bg-rose-500/10' : neutralBg,
    },
    {
      title: 'Avg. R:R',
      value: metrics.avgRiskRewardRatio,
      formatter: (val: number) => `${val.toFixed(2)}R`,
      icon: Ratio,
      color: !hasTrades ? neutralColor : metrics.avgRiskRewardRatio >= 1 ? 'text-[#34D399]' : 'text-danger',
      bgColor: !hasTrades ? neutralBg : metrics.avgRiskRewardRatio >= 1 ? 'bg-emerald-500/10' : 'bg-rose-500/10',
    },
    {
      title: 'Win Streak',
      value: metrics.winStreak,
      formatter: (val: number) => Math.round(val).toString(),
      icon: Flame,
      color: metrics.winStreak > 0 ? 'text-[#34D399]' : neutralColor,
      bgColor: metrics.winStreak > 0 ? 'bg-emerald-500/10' : neutralBg,
    },
    {
      title: 'Losing Streak',
      value: metrics.losingStreak,
      formatter: (val: number) => Math.round(val).toString(),
      icon: ZapOff,
      color: metrics.losingStreak > 0 ? 'text-danger' : neutralColor,
      bgColor: metrics.losingStreak > 0 ? 'bg-rose-500/10' : neutralBg,
    },
  ];

  const growthCards = [
    {
      title: 'Week vs Last Week',
      value: Number.isFinite(metrics.weekOverWeekGrowth) ? metrics.weekOverWeekGrowth : 0,
      formatter: (val: number) => `${val >= 0 ? '+' : ''}${(Number.isFinite(val) ? val : 0).toFixed(1)}%`,
      subtitle: `This: ${fmtShortUsd(metrics.thisWeekPnL || 0)} | Last: ${fmtShortUsd(metrics.lastWeekPnL || 0)}`,
      icon: CalendarRange,
      color: !metrics.weekOverWeekGrowth ? neutralColor : metrics.weekOverWeekGrowth > 0 ? 'text-[#34D399]' : 'text-danger',
      bgColor: !metrics.weekOverWeekGrowth ? neutralBg : metrics.weekOverWeekGrowth > 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10',
    },
    {
      title: 'Month vs Last Month',
      value: Number.isFinite(metrics.monthOverMonthGrowth) ? metrics.monthOverMonthGrowth : 0,
      formatter: (val: number) => `${val >= 0 ? '+' : ''}${(Number.isFinite(val) ? val : 0).toFixed(1)}%`,
      subtitle: `This: ${fmtShortUsd(metrics.thisMonthPnL || 0)} | Last: ${fmtShortUsd(metrics.lastMonthPnL || 0)}`,
      icon: CalendarDays,
      color: !metrics.monthOverMonthGrowth ? neutralColor : metrics.monthOverMonthGrowth > 0 ? 'text-[#34D399]' : 'text-danger',
      bgColor: !metrics.monthOverMonthGrowth ? neutralBg : metrics.monthOverMonthGrowth > 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10',
    },
    {
      title: 'Capital Growth %',
      value: Number.isFinite(metrics.capitalGrowthPercent) ? metrics.capitalGrowthPercent : 0,
      formatter: (val: number) => `${val >= 0 ? '+' : ''}${(Number.isFinite(val) ? val : 0).toFixed(1)}%`,
      subtitle: 'Net Account ROI',
      icon: Percent,
      color: !metrics.capitalGrowthPercent ? neutralColor : metrics.capitalGrowthPercent > 0 ? 'text-[#34D399]' : 'text-danger',
      bgColor: !metrics.capitalGrowthPercent ? neutralBg : metrics.capitalGrowthPercent > 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10',
    },
    {
      title: 'Best Day Profit',
      value: metrics.bestDayProfit || 0,
      isCurrency: true,
      subtitle: `Date: ${metrics.bestDayDate || '-'}`,
      icon: Trophy,
      color: (metrics.bestDayProfit || 0) > 0 ? 'text-[#34D399]' : neutralColor,
      bgColor: (metrics.bestDayProfit || 0) > 0 ? 'bg-emerald-500/10' : neutralBg,
    },
    {
      title: 'Worst Day Profit',
      value: metrics.worstDayProfit || 0,
      isCurrency: true,
      subtitle: `Date: ${metrics.worstDayDate || '-'}`,
      icon: ShieldAlert,
      color: (metrics.worstDayProfit || 0) < 0 ? 'text-danger' : neutralColor,
      bgColor: (metrics.worstDayProfit || 0) < 0 ? 'bg-rose-500/10' : neutralBg,
    },
  ];

  return (
    <div className="space-y-6" ref={gridRef}>
      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 lg:gap-5">
        {metricCards.map((metric, index) => {
          const Icon = metric.icon;
          
          return (
            <motion.div
              key={metric.title}
              initial={isMobile ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={isMobile ? { duration: 0 } : { delay: index * 0.03, duration: 0.25 }}
            >
              <GlassCard hover className="text-center !h-full !min-h-0">
                <div className="flex flex-col items-center justify-center h-full p-2">
                  <div className="flex items-center justify-center mb-2 mt-1">
                    <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center ${metric.bgColor} shadow-sm transition-transform duration-200 group-hover:scale-105`}>
                      <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${metric.color}`} />
                    </div>
                  </div>
                  
                  <h3 className="text-slate-200 text-xs sm:text-sm font-semibold mb-1 truncate w-full">
                    {metric.title}
                  </h3>
                  
                  <div className={`text-base sm:text-xl lg:text-2xl font-bold w-full ${metric.color}`}>
                    {metric.isCurrency ? (
                        <AnimatedNumber
                            value={metric.value}
                            formatter={() => ''}
                            children={(animatedValue) => (
                                <CurrencyDisplay 
                                  value={animatedValue} 
                                  className="justify-center text-base sm:text-xl lg:text-2xl font-bold drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]" 
                                  inrContainerClassName="flex-col items-center"
                                />
                            )}
                        />
                    ) : (
                        <AnimatedNumber
                            value={metric.value}
                            formatter={metric.formatter}
                        />
                    )}
                  </div>
                </div>
              </GlassCard>
            </motion.div>
          );
        })}
      </div>

      {/* Growth & Daily Extremes Section */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-primary" />
          <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
            Growth Velocity & Daily Extremes
          </h2>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 lg:gap-5">
          {growthCards.map((metric, index) => {
            const Icon = metric.icon;

            return (
              <motion.div
                key={metric.title}
                initial={isMobile ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={isMobile ? { duration: 0 } : { delay: (index + 10) * 0.03, duration: 0.25 }}
                className={index === 4 ? 'col-span-2 md:col-span-1' : ''}
              >
                <GlassCard hover className="text-center !h-full !min-h-0 border border-white/10">
                  <div className="flex flex-col items-center justify-center h-full p-2 sm:p-3">
                    <div className="flex items-center justify-center mb-2 mt-1">
                      <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center ${metric.bgColor} shadow-sm`}>
                        <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${metric.color}`} />
                      </div>
                    </div>
                    
                    <h3 className="text-slate-200 text-xs sm:text-sm font-semibold mb-1 truncate w-full">
                      {metric.title}
                    </h3>
                    
                    <div className={`text-base sm:text-xl lg:text-2xl font-bold mb-1 w-full ${metric.color}`}>
                      {metric.isCurrency ? (
                          <AnimatedNumber
                              value={metric.value}
                              formatter={() => ''}
                              children={(animatedValue) => (
                                  <CurrencyDisplay 
                                    value={animatedValue} 
                                    className="justify-center text-base sm:text-xl lg:text-2xl font-bold drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]" 
                                    inrContainerClassName="flex-col items-center"
                                  />
                              )}
                          />
                      ) : (
                          <AnimatedNumber
                              value={metric.value}
                              formatter={metric.formatter}
                          />
                      )}
                    </div>

                    <p className="text-[11px] text-slate-300 truncate w-full font-medium">
                      {metric.subtitle}
                    </p>
                  </div>
                </GlassCard>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

