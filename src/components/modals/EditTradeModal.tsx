import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { X, Edit, Calendar, Clock, Shield, Target as TargetIcon, UploadCloud, Trash2 } from 'lucide-react';
import { useForm, Controller } from 'react-hook-form';
import toast from 'react-hot-toast';
import { LoadingSpinner } from '../ui/LoadingSpinner';
import { FormInput } from '../ui/FormInput';
import { CustomSelect } from '../ui/CustomSelect';
import { CryptoSelect } from '../ui/CryptoSelect';
import { LeverageSlider } from '../ui/LeverageSlider';
import { BrokerType, Trade, TradingSetup } from '../../types/trading';
import { CurrencyDisplay } from '../ui/CurrencyDisplay';
import { MarketType, getSymbolsForBroker } from '../../utils/market';
import { compressScreenshot } from '../../utils/imageUtils';
import {
  getLotSize,
  calculatePnL,
  getTradeNetPnL,
  calculateBrokerFees,
  calculateMargin,
  getFundingPipsDefaultLeverage,
  getFundingPipsFeeDescription,
  getFundingPipsUnitLabel,
} from '../../utils/tradingCalculations';

interface EditTradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdateTrade: (trade: Trade) => void;
  trade: Trade;
  market: MarketType;
  setups?: TradingSetup[];
}

type TradeFormData = {
  date: string;
  time: string;
  symbol: string;
  otherSymbolName?: string;
  side: 'long' | 'short';
  entryPrice: string;
  lots: string;
  quantity: string;
  marginUsed?: string;
  leverage: number;
  stopLoss?: string;
  target?: string;
  exitPrice?: string;
};

const SIDE_OPTIONS = [
  { value: 'long', label: 'Long' },
  { value: 'short', label: 'Short' },
];

export const EditTradeModal: React.FC<EditTradeModalProps> = ({
  isOpen,
  onClose,
  onUpdateTrade,
  trade,
  setups,
}) => {
  const [loading, setLoading] = useState(false);
  const [broker, setBroker] = useState<BrokerType>(trade?.broker || 'delta');
  const [swapFree, setSwapFree] = useState(false);
  const [feeInput, setFeeInput] = useState<string>(String(trade?.fees ?? 0));
  const [feeTouched, setFeeTouched] = useState(false);
  const [notes, setNotes] = useState(trade?.notes || '');
  const [selectedSetup, setSelectedSetup] = useState<string>(trade?.setup || '');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [currentScreenshotUrl, setCurrentScreenshotUrl] = useState<string | undefined>(trade.screenshotUrl);
  const [previewModalUrl, setPreviewModalUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [positionDetails, setPositionDetails] = useState({
    potentialProfit: 0,
    potentialLoss: 0,
    margin: 0,
    fees: trade?.fees ?? 0,
    autoFees: 0,
    exitGrossPnl: null as number | null,
  });

  const lastEditedField = useRef<'lots' | 'quantity' | null>(null);
  const symbolOptions = useMemo(() => {
    const base = getSymbolsForBroker(broker);
    const merged = trade?.symbol && !base.includes(trade.symbol) && trade.symbol !== 'OTHER'
      ? [trade.symbol, ...base]
      : base;
    return [...merged, 'OTHER'];
  }, [broker, trade?.symbol]);
  const isMT5 = broker === 'mt5';

  const {
    handleSubmit,
    watch,
    reset,
    setValue,
    control,
    formState: { errors, isValid, isSubmitting },
  } = useForm<TradeFormData>({
    mode: 'onChange',
    shouldUnregister: false,
    defaultValues: {
      date: '',
      time: '',
      symbol: 'BTC',
      otherSymbolName: '',
      side: 'long',
      entryPrice: '',
      lots: '',
      quantity: '',
      marginUsed: '',
      leverage: 25,
      stopLoss: '',
      target: '',
      exitPrice: '',
    },
  });

  useEffect(() => {
    if (trade && isOpen) {
      const nextBroker: BrokerType = trade.broker || 'delta';
      const base = getSymbolsForBroker(nextBroker);
      const opts = trade.symbol && !base.includes(trade.symbol) && trade.symbol !== 'OTHER'
        ? [trade.symbol, ...base, 'OTHER']
        : [...base, 'OTHER'];
      const entryDate = new Date(trade.openedAt);
      const isKnownSymbol = opts.includes(trade.symbol);
      lastEditedField.current = null;
      setBroker(nextBroker);
      setSwapFree(false);
      setFeeInput(Number(trade.fees || 0).toFixed(2));
      setFeeTouched(false);
      reset({
        date: entryDate.toISOString().split('T')[0],
        time: entryDate.toTimeString().slice(0, 5),
        symbol: isKnownSymbol ? trade.symbol : 'OTHER',
        otherSymbolName: isKnownSymbol ? '' : trade.symbol,
        side: trade.side,
        entryPrice: String(trade.entryPrice),
        lots: String(trade.lots),
        quantity: String(trade.quantity),
        marginUsed: String(trade.margin),
        leverage: Math.min(200, Math.max(1, trade.leverage || 25)),
        stopLoss: trade.stopLoss ? String(trade.stopLoss) : '',
        target: trade.target ? String(trade.target) : '',
        exitPrice: trade.exitPrice ? String(trade.exitPrice) : '',
      });
      setNotes(trade.notes || '');
      setSelectedSetup(trade.setup || '');
      setCurrentScreenshotUrl(trade.screenshotUrl);
      setScreenshotFile(null);
    }
  }, [trade, isOpen, reset]);

  const { lots, quantity, entryPrice, leverage, symbol, side, stopLoss, target, exitPrice, marginUsed, otherSymbolName } = watch();
  const isOtherSymbol = symbol === 'OTHER';
  const fallbackSym = isMT5 ? 'XAUUSD' : 'BTC';
  const activeSymbol = (isOtherSymbol ? (otherSymbolName || '') : (symbol || '')) || trade?.symbol || fallbackSym;
  const recommendedLev = isMT5 ? getFundingPipsDefaultLeverage(activeSymbol, swapFree) : undefined;

  const handleBrokerSwitch = (nextBroker: BrokerType) => {
    setBroker(nextBroker);
    setFeeTouched(false);
    const nextSymbols = getSymbolsForBroker(nextBroker);
    if (!nextSymbols.includes(symbol) && symbol !== 'OTHER') {
      const nextSym = nextSymbols[0] || (nextBroker === 'mt5' ? 'XAUUSD' : 'BTC');
      setValue('symbol', nextSym, { shouldValidate: true });
      if (nextBroker === 'mt5') {
        setValue('leverage', getFundingPipsDefaultLeverage(nextSym, swapFree));
      }
    }
    lastEditedField.current = 'lots';
  };

  useEffect(() => {
    if (!isOpen) return;
    const lotsNum = parseFloat(lots || '0');
    const quantityNum = parseFloat(quantity || '0');
    const marginUsedNum = parseFloat(marginUsed || '0');
    const leverageNum = Math.min(200, Math.max(1, parseInt(leverage?.toString() || '1', 10) || 1));
    const lotSize = getLotSize(symbol || 'BTC', broker);

    const source = lastEditedField.current;

    if (!isOtherSymbol && lotSize > 0) {
      if (source === 'lots' && lotsNum > 0) {
        const newQuantity = lotsNum * lotSize;
        if (Math.abs(newQuantity - quantityNum) > 1e-9) {
          setValue('quantity', Number(newQuantity.toFixed(6)).toString(), { shouldValidate: true });
        }
      } else if (source === 'quantity' && quantityNum > 0) {
        const newLots = quantityNum / lotSize;
        if (Math.abs(newLots - lotsNum) > 1e-9) {
          setValue('lots', Number(newLots.toFixed(6)).toString(), { shouldValidate: true });
        }
      }
    }

    const finalLots = parseFloat(watch('lots') || '0');
    const finalQuantity = parseFloat(watch('quantity') || '0');
    const finalEntryPrice = parseFloat(watch('entryPrice') || '0');
    const stopLossNum = stopLoss ? parseFloat(stopLoss) : 0;
    const targetNum = target ? parseFloat(target) : 0;
    const exitPriceNum = exitPrice ? parseFloat(exitPrice) : 0;
    const effectiveQuantity = isOtherSymbol && marginUsedNum > 0 && finalEntryPrice > 0 && leverageNum > 0
      ? (marginUsedNum * leverageNum) / finalEntryPrice
      : finalQuantity;
    const effectiveMargin = isOtherSymbol
      ? marginUsedNum
      : calculateMargin(effectiveQuantity, finalEntryPrice, leverageNum, activeSymbol, broker);

    const isUnchangedCore =
      broker === (trade.broker || 'delta') &&
      activeSymbol === trade.symbol &&
      Math.abs(finalLots - trade.lots) < 1e-8 &&
      Math.abs(finalEntryPrice - trade.entryPrice) < 1e-8 &&
      !swapFree;

    if (effectiveQuantity > 0 && finalEntryPrice > 0 && effectiveMargin > 0) {
      const tempTrade = {
        broker,
        symbol: activeSymbol,
        side,
        quantity: effectiveQuantity,
        entryPrice: finalEntryPrice,
        margin: effectiveMargin,
        fees: 0,
      };
      const profitCalc = targetNum > 0 ? calculatePnL(tempTrade as any, targetNum) : { grossPnl: 0 };
      const lossCalc = stopLossNum > 0 ? calculatePnL(tempTrade as any, stopLossNum) : { grossPnl: 0 };
      const exitCalc = exitPriceNum > 0
        ? (!isUnchangedCore || trade.grossPnl === undefined ? calculatePnL(tempTrade as any, exitPriceNum).grossPnl : trade.grossPnl)
        : null;
      const autoFees = calculateBrokerFees(finalLots, effectiveQuantity, finalEntryPrice, activeSymbol, broker, { swapFree });
      const parsedManualFee = parseFloat(feeInput);
      const fees = feeTouched && Number.isFinite(parsedManualFee)
        ? parsedManualFee
        : isUnchangedCore
        ? trade.fees
        : autoFees;

      setPositionDetails({
        potentialProfit: profitCalc.grossPnl,
        potentialLoss: lossCalc.grossPnl,
        margin: effectiveMargin,
        fees,
        autoFees,
        exitGrossPnl: exitCalc,
      });
    } else {
      setPositionDetails({ potentialProfit: 0, potentialLoss: 0, margin: 0, fees: 0, autoFees: 0, exitGrossPnl: null });
    }
  }, [isOpen, lots, quantity, entryPrice, leverage, symbol, activeSymbol, side, stopLoss, target, exitPrice, marginUsed, setValue, watch, isOtherSymbol, broker, swapFree, trade, feeInput, feeTouched]);

  const onSubmit = async (data: TradeFormData) => {
    setLoading(true);

    try {
      let finalScreenshotUrl = currentScreenshotUrl;
      if (screenshotFile) {
        try {
          finalScreenshotUrl = await compressScreenshot(screenshotFile);
        } catch (uploadError) {
          console.error('Screenshot processing error:', uploadError);
          toast.error('Failed to process new screenshot.');
        }
      } else if (currentScreenshotUrl === undefined) {
        finalScreenshotUrl = undefined;
      }

      const openedAt = new Date(`${data.date}T${data.time}:00`).toISOString();
      const lotsNum = parseFloat(data.lots);
      const quantityNum = parseFloat(data.quantity);
      const marginUsedNum = parseFloat(data.marginUsed || '0');
      const entryPriceNum = parseFloat(data.entryPrice);
      const stopLossNum = data.stopLoss ? parseFloat(data.stopLoss) : undefined;
      const targetNum = data.target ? parseFloat(data.target) : undefined;
      const exitPriceNum = data.exitPrice ? parseFloat(data.exitPrice) : undefined;
      const isOtherTrade = data.symbol === 'OTHER';
      const customSymbol = (data.otherSymbolName || '').trim().toUpperCase();
      const resolvedSymbol = isOtherTrade ? customSymbol : data.symbol;

      if (isOtherTrade && !resolvedSymbol) {
        toast.error('Custom asset name is required for OTHER.');
        setLoading(false);
        return;
      }

      if (isOtherTrade && marginUsedNum <= 0) {
        toast.error('Enter a valid margin used for OTHER.');
        setLoading(false);
        return;
      }

      const safeLev = Math.min(200, Math.max(1, Number(data.leverage) || 1));
      const margin = isOtherTrade
        ? marginUsedNum
        : calculateMargin(quantityNum, entryPriceNum, safeLev, resolvedSymbol, broker);
      const quantityFromMargin = entryPriceNum > 0 && safeLev > 0 ? (margin * safeLev) / entryPriceNum : 0;
      const resolvedQuantity = isOtherTrade ? quantityFromMargin : quantityNum;
      const resolvedLots = isOtherTrade ? 0 : lotsNum;

      const didCoreChange =
        broker !== (trade.broker || 'delta') ||
        resolvedSymbol !== trade.symbol ||
        data.side !== trade.side ||
        Math.abs(resolvedLots - trade.lots) > 1e-8 ||
        Math.abs(resolvedQuantity - trade.quantity) > 1e-6 ||
        Math.abs(entryPriceNum - trade.entryPrice) > 1e-8 ||
        Math.abs((exitPriceNum ?? 0) - (trade.exitPrice ?? 0)) > 1e-8 ||
        swapFree;

      const parsedManualFee = parseFloat(feeInput);
      const fees = feeTouched && Number.isFinite(parsedManualFee)
        ? parsedManualFee
        : didCoreChange
        ? calculateBrokerFees(resolvedLots, resolvedQuantity, entryPriceNum, resolvedSymbol, broker, { swapFree })
        : trade.fees;

      const updatedTrade: Trade = {
        ...trade,
        broker,
        symbol: resolvedSymbol,
        side: data.side,
        lots: resolvedLots,
        quantity: resolvedQuantity,
        capitalUsed: margin,
        entryPrice: entryPriceNum,
        stopLoss: stopLossNum,
        target: targetNum,
        exitPrice: exitPriceNum,
        leverage: safeLev,
        margin,
        status: exitPriceNum ? 'closed' : 'open',
        openedAt,
        closedAt: exitPriceNum ? (trade.closedAt || new Date().toISOString()) : undefined,
        notes: notes || undefined,
        fees,
        screenshotUrl: finalScreenshotUrl,
        setup: selectedSetup.trim() || undefined,
      };

      if (updatedTrade.status === 'closed' && updatedTrade.exitPrice) {
        if (!didCoreChange && (trade.grossPnl !== undefined || trade.netPnl !== undefined)) {
          updatedTrade.grossPnl = trade.grossPnl ?? trade.netPnl;
          updatedTrade.netPnl = getTradeNetPnL(updatedTrade);
          updatedTrade.roi = margin > 0 ? (updatedTrade.netPnl / margin) * 100 : 0;
        } else {
          const pnl = calculatePnL(updatedTrade, updatedTrade.exitPrice);
          updatedTrade.grossPnl = pnl.grossPnl;
          updatedTrade.netPnl = pnl.netPnl;
          updatedTrade.roi = pnl.roi;
        }
      }

      await onUpdateTrade(updatedTrade);
      toast.success('Trade updated successfully!');
      onClose();
    } catch (error) {
      toast.error((error as Error).message || 'Failed to update trade.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleFocus = useCallback((fieldName: 'lots' | 'quantity') => {
    lastEditedField.current = fieldName;
  }, []);

  if (!isOpen) return null;

  const exitNetPnl = positionDetails.exitGrossPnl !== null ? positionDetails.exitGrossPnl - positionDetails.fees : null;

  return (
    <div className="fixed inset-0 modal-backdrop flex items-center justify-center p-4">
      <motion.div
        className="modal-content w-full max-w-4xl max-h-[95vh] flex flex-col"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.3 }}
      >
        <div className="flex items-center justify-between p-6 border-b border-border flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <Edit className="w-4 h-4 text-black" />
            </div>
            <h2 className="text-xl font-bold text-text-primary">Edit Trade</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-white/10">
            <X className="w-5 h-5 text-text-secondary" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex-grow flex flex-col overflow-hidden">
          <div className="flex-grow overflow-y-auto p-6">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-x-8">
              <div className="md:col-span-3 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-background border border-border">
                  <div className="flex items-center gap-1 p-0.5 rounded-md bg-black/40 border border-white/10">
                    <button
                      type="button"
                      onClick={() => handleBrokerSwitch('delta')}
                      className={`px-3 py-1 rounded text-xs font-semibold transition-all ${
                        !isMT5 ? 'bg-primary text-black' : 'text-text-secondary hover:text-white'
                      }`}
                    >
                      Delta Exchange
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBrokerSwitch('mt5')}
                      className={`px-3 py-1 rounded text-xs font-semibold transition-all ${
                        isMT5 ? 'bg-primary text-black' : 'text-text-secondary hover:text-white'
                      }`}
                    >
                      MT5 (FundingPips)
                    </button>
                  </div>
                  {isMT5 && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-text-primary pr-1">
                      <input
                        type="checkbox"
                        checked={swapFree}
                        onChange={(e) => {
                          setSwapFree(e.target.checked);
                          setFeeTouched(false);
                        }}
                        className="accent-[#00FF88]"
                      />
                      Swap-Free ($10/lot)
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormInput name="date" label="Date" type="date" icon={Calendar} control={control} errors={errors} rules={{ required: 'Date is required' }} />
                  <FormInput name="time" label="Time" type="time" icon={Clock} control={control} errors={errors} rules={{ required: 'Time is required' }} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Controller
                    name="symbol"
                    control={control}
                    rules={{ required: 'Symbol is required' }}
                    render={({ field }) => (
                      <CryptoSelect
                        label="Symbol"
                        options={symbolOptions}
                        value={field.value}
                        onChange={(sym) => {
                          lastEditedField.current = 'lots';
                          field.onChange(sym);
                          if (isMT5 && sym !== 'OTHER') {
                            setValue('leverage', getFundingPipsDefaultLeverage(sym, swapFree));
                          }
                        }}
                      />
                    )}
                  />
                  <Controller
                    name="side"
                    control={control}
                    render={({ field }) => (
                      <CustomSelect
                        label="Side"
                        name="side"
                        options={SIDE_OPTIONS}
                        value={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                </div>

                {isOtherSymbol && (
                  <FormInput
                    name="otherSymbolName"
                    label="Custom Asset Name"
                    placeholder="e.g. NAS100"
                    control={control}
                    errors={errors}
                    rules={{ required: 'Custom asset name is required' }}
                  />
                )}

                <FormInput name="entryPrice" label="Entry Price" placeholder="0.00" control={control} errors={errors} rules={{ required: 'Entry Price is required' }} />

                {isOtherSymbol ? (
                  <FormInput
                    name="marginUsed"
                    label="Margin Used"
                    placeholder="0.00"
                    control={control}
                    errors={errors}
                    rules={{ required: 'Margin used is required', min: { value: 0.00000001, message: 'Must be positive' } }}
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <FormInput name="lots" label="Lot Size" placeholder={isMT5 ? '0.01' : '0.0'} control={control} errors={errors} onFocus={() => handleFocus('lots')} rules={{ required: 'This field is required' }} />
                    <FormInput name="quantity" label="Quantity" placeholder="0.0" control={control} errors={errors} onFocus={() => handleFocus('quantity')} rules={{ required: 'This field is required' }} />
                  </div>
                )}

                {isMT5 && (
                  <p className="text-[11px] text-text-muted -mt-2">
                    1 lot = {getLotSize(activeSymbol, 'mt5').toLocaleString()} {getFundingPipsUnitLabel(activeSymbol).split(' ')[0]} · Fee: {getFundingPipsFeeDescription(activeSymbol, swapFree)}
                  </p>
                )}

                <Controller
                  name="leverage"
                  control={control}
                  render={({ field }) => (
                    <LeverageSlider
                      label="Leverage (1x – 200x)"
                      value={field.value}
                      onChange={field.onChange}
                      recommended={recommendedLev}
                      recommendedLabel={recommendedLev ? `FP ${recommendedLev}x` : undefined}
                    />
                  )}
                />

                {/* Editable Fees Deducted Box */}
                <div className="bg-background p-3.5 rounded-lg border border-border space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-text-secondary">
                      Fees Deducted ($)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setFeeTouched(true);
                        setFeeInput(positionDetails.autoFees.toFixed(2));
                      }}
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      Auto (${positionDetails.autoFees.toFixed(2)})
                    </button>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-400 text-sm font-semibold">$</span>
                    <input
                      type="number"
                      step="0.01"
                      value={feeTouched ? feeInput : positionDetails.fees.toFixed(2)}
                      onChange={(e) => {
                        setFeeTouched(true);
                        setFeeInput(e.target.value);
                      }}
                      placeholder="0.00"
                      className="w-full py-2 pl-7 pr-3 bg-[#1C1C2E] border border-amber-500/30 rounded-lg focus:outline-none focus:border-amber-400 text-sm font-semibold text-amber-300 tabular-nums"
                    />
                  </div>
                  <p className="text-[10px] text-text-muted">
                    Shows the exact commission + swap deducted from your balance (negative = swap credit).
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormInput name="stopLoss" label="Stop Loss" placeholder="Optional" icon={Shield} control={control} errors={errors} />
                  <FormInput name="target" label="Target" placeholder="Optional" icon={TargetIcon} control={control} errors={errors} />
                </div>
                <FormInput name="exitPrice" label="Exit Price (if closed)" placeholder="Leave empty for open position" control={control} errors={errors} />
              </div>

              <div className="md:col-span-2 space-y-6 mt-6 md:mt-0">
                <div className="bg-background p-4 rounded-lg border border-border">
                  <h3 className="text-base font-semibold text-text-primary mb-3">Position Details</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between items-center">
                      <span className="text-text-secondary">Broker</span>
                      <span className="text-primary text-xs font-semibold">{isMT5 ? 'MT5 · FundingPips' : 'Delta Exchange'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-text-secondary">Fees Deducted</span>
                      <CurrencyDisplay value={positionDetails.fees} className="text-amber-400 font-semibold justify-end" inrContainerClassName="flex-col items-end" />
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-text-secondary">Total Margin (Inc. Fees)</span>
                      <CurrencyDisplay value={positionDetails.margin + positionDetails.fees} className="text-text-primary font-bold text-lg justify-end" inrContainerClassName="flex-col items-end" />
                    </div>
                    {positionDetails.exitGrossPnl !== null && exitNetPnl !== null && (
                      <>
                        <hr className="border-border/50" />
                        <div className="flex justify-between items-center">
                          <span className="text-text-secondary">Gross P&amp;L</span>
                          <CurrencyDisplay value={positionDetails.exitGrossPnl} className={`${positionDetails.exitGrossPnl >= 0 ? 'text-success' : 'text-danger'} font-medium justify-end`} inrContainerClassName="flex-col items-end" />
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-text-secondary font-medium">Net P&amp;L (After Fees)</span>
                          <CurrencyDisplay value={exitNetPnl} className={`${exitNetPnl >= 0 ? 'text-success' : 'text-danger'} font-bold justify-end`} inrContainerClassName="flex-col items-end" />
                        </div>
                      </>
                    )}
                    <hr className="border-border/50" />
                    <div className="flex justify-between items-center">
                      <span className="text-text-secondary">Potential Profit</span>
                      <CurrencyDisplay value={positionDetails.potentialProfit} className="text-success font-medium justify-end" inrContainerClassName="flex-col items-end" />
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-text-secondary">Potential Loss</span>
                      <CurrencyDisplay value={Math.abs(positionDetails.potentialLoss)} className="text-danger font-medium justify-end" inrContainerClassName="flex-col items-end" />
                    </div>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-text-secondary">Trading Setup</label>
                    {selectedSetup && (
                      <button
                        type="button"
                        onClick={() => setSelectedSetup('')}
                        className="text-xs text-rose-400 hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <select
                    value={selectedSetup}
                    onChange={(e) => setSelectedSetup(e.target.value)}
                    className="w-full p-2.5 bg-background border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:border-primary"
                  >
                    <option value="">Select a setup (Optional)</option>
                    {(setups || []).map((s) => (
                      <option key={s.id || s.name} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-text-secondary mb-2">Notes</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={4}
                    placeholder="Add trading notes, strategy, or market analysis..."
                    className="w-full p-3 bg-background border border-border rounded-lg focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary text-text-primary transition-all duration-200 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-text-secondary mb-2">Screenshot</label>
                  <div className="mt-2">
                    <input
                      type="file"
                      accept="image/*"
                      ref={fileInputRef}
                      onChange={(e) => {
                        const file = e.target.files ? e.target.files[0] : null;
                        setScreenshotFile(file);
                        if (file) setCurrentScreenshotUrl(URL.createObjectURL(file));
                      }}
                      className="hidden"
                    />
                    {screenshotFile ? (
                      <div className="p-3 bg-background-light rounded-lg border border-border flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 overflow-hidden">
                          {currentScreenshotUrl && (
                            <img
                              src={currentScreenshotUrl}
                              alt="Screenshot Preview"
                              className="w-16 h-12 rounded object-cover border border-white/10 cursor-pointer hover:opacity-80 transition-opacity"
                              onClick={() => setPreviewModalUrl(currentScreenshotUrl)}
                            />
                          )}
                          <div className="overflow-hidden">
                            <span className="text-sm text-text-primary font-medium truncate block">{screenshotFile.name}</span>
                            <span className="text-xs text-text-muted">Click thumbnail to expand</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setScreenshotFile(null);
                            setCurrentScreenshotUrl(trade.screenshotUrl);
                          }}
                          className="p-1.5 text-danger hover:bg-danger/10 rounded-full"
                          title="Remove attached image"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : currentScreenshotUrl ? (
                      <div className="p-3 bg-background-light rounded-lg border border-border flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 overflow-hidden">
                          <img
                            src={currentScreenshotUrl}
                            alt="Screenshot Preview"
                            className="w-16 h-12 rounded object-cover border border-white/10 cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => setPreviewModalUrl(currentScreenshotUrl)}
                          />
                          <div className="overflow-hidden">
                            <span className="text-sm text-text-primary font-medium truncate block">Attached Screenshot</span>
                            <span className="text-xs text-text-muted">Click thumbnail to view full image</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-2.5 py-1 text-xs text-primary hover:bg-primary/10 rounded-lg border border-primary/20 transition-colors"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCurrentScreenshotUrl(undefined);
                              setScreenshotFile(null);
                            }}
                            className="p-1.5 text-danger hover:bg-danger/10 rounded-full"
                            title="Remove screenshot"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full flex justify-center items-center gap-2 px-4 py-6 border-2 border-border border-dashed rounded-lg text-text-secondary hover:border-primary hover:text-primary transition-colors"
                      >
                        <UploadCloud className="w-5 h-5" />
                        <span>Click to upload a screenshot</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>

        <div className="p-6 border-t border-border flex justify-end space-x-3 flex-shrink-0">
          <button type="button" onClick={onClose} className="secondary-button px-5 py-2.5">Cancel</button>
          <button type="submit" onClick={handleSubmit(onSubmit)} disabled={!isValid || isSubmitting} className="primary-button px-5 py-2.5 flex items-center gap-2">
            {loading && <LoadingSpinner size="sm" />}
            Save Changes
          </button>
        </div>
      </motion.div>

      {previewModalUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPreviewModalUrl(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center">
            <button
              onClick={() => setPreviewModalUrl(null)}
              className="absolute -top-10 right-0 text-white/80 hover:text-white p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewModalUrl}
              alt="Screenshot Preview"
              className="max-h-[85vh] max-w-full rounded-xl object-contain shadow-2xl border border-white/15"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
};
