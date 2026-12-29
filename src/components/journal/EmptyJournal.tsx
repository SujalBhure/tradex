import React, { useRef, useState } from 'react';
import { BarChart3, Plus, Upload } from 'lucide-react';

interface EmptyJournalProps {
  onAddTradeClick: () => void;
  onImportCsv: (file: File) => Promise<void> | void;
}

export const EmptyJournal: React.FC<EmptyJournalProps> = ({ onAddTradeClick, onImportCsv }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);

  const handleImportFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setIsImporting(true);
    try {
      await onImportCsv(file);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="glass-card flex flex-col items-center justify-center text-center px-6 py-14 sm:py-16">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.xlsx,.xls,.htm,.html,text/csv,text/html,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        onChange={handleImportFileChange}
      />
      <div className="w-12 h-12 rounded-xl bg-[#141923] border border-white/[0.08] flex items-center justify-center mb-4">
        <BarChart3 className="w-5 h-5 text-[#34D399]" />
      </div>
      <h2 className="text-lg sm:text-xl font-bold text-text-primary tracking-tight">
        Track. Analyze. Refine.
      </h2>
      <p className="text-text-secondary max-w-sm mt-1.5 mb-6 text-xs sm:text-sm leading-relaxed">
        No trades logged in this account yet. Record your first position manually, speak it aloud, or import an MT5/broker statement.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button type="button" onClick={onAddTradeClick} className="primary-button h-9 px-4 text-xs flex items-center gap-1.5">
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Add First Trade
        </button>
        <button
          type="button"
          disabled={isImporting}
          onClick={() => fileInputRef.current?.click()}
          className="secondary-button h-9 px-4 text-xs flex items-center gap-1.5"
        >
          <Upload className="w-3.5 h-3.5" />
          {isImporting ? 'Importing...' : 'Import CSV / MT5'}
        </button>
      </div>
    </div>
  );
};
