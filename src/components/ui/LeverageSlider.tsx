import React from 'react';

interface LeverageSliderProps {
  label?: string;
  value: number;
  onChange: (leverage: number) => void;
  min?: number;
  max?: number;
  presets?: number[];
  recommended?: number;
  recommendedLabel?: string;
}

const DEFAULT_PRESETS = [1, 10, 20, 30, 50, 100, 200];

export const LeverageSlider: React.FC<LeverageSliderProps> = ({
  label = 'Leverage',
  value,
  onChange,
  min = 1,
  max = 200,
  presets = DEFAULT_PRESETS,
  recommended,
  recommendedLabel,
}) => {
  const safeValue = Math.min(max, Math.max(min, Math.round(Number(value) || min)));
  const pct = ((safeValue - min) / (max - min)) * 100;

  const handleNumberInput = (raw: string) => {
    if (raw === '') return;
    const parsed = parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return;
    onChange(Math.min(max, Math.max(min, parsed)));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-sm font-medium text-text-secondary">{label}</label>
        <div className="flex items-center gap-2">
          {recommended !== undefined && recommended !== safeValue && (
            <button
              type="button"
              onClick={() => onChange(recommended)}
              className="text-[11px] font-medium text-primary hover:underline whitespace-nowrap"
            >
              Use {recommendedLabel || `${recommended}x`}
            </button>
          )}
          <div className="flex items-center bg-[#1C1C2E] border border-border rounded-lg px-2 py-1">
            <input
              type="number"
              min={min}
              max={max}
              step={1}
              value={safeValue}
              onChange={(e) => handleNumberInput(e.target.value)}
              aria-label="Custom leverage value"
              className="w-12 bg-transparent text-right text-sm font-bold text-primary focus:outline-none tabular-nums"
            />
            <span className="text-xs font-bold text-text-muted ml-0.5">x</span>
          </div>
        </div>
      </div>

      <div className="relative flex items-center h-6">
        <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-primary transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={safeValue}
          onChange={(e) => onChange(parseInt(e.target.value, 10) || min)}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          aria-label={`${label} slider`}
        />
        <div
          className="pointer-events-none absolute w-4 h-4 rounded-full bg-primary border-2 border-[#0a0e14] shadow-md shadow-primary/40 -translate-x-1/2"
          style={{ left: `${pct}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-1 flex-wrap">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
              safeValue === p
                ? 'bg-primary text-black'
                : 'bg-white/5 text-text-muted hover:text-text-primary hover:bg-white/10'
            }`}
          >
            {p}x
          </button>
        ))}
      </div>
    </div>
  );
};
