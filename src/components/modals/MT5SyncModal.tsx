import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Upload, Download, Copy, Check, FileCode2, FileSpreadsheet, Layers } from 'lucide-react';
import toast from 'react-hot-toast';
import type { Trade, TradingAccount } from '../../types/trading';
import { downloadMT5ExporterScript, MT5_EXPORTER_MQ5_SOURCE, parseMT5File, type MT5ParseResult } from '../../lib/importers/mt5Importer';

interface MT5SyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingTrades: Trade[];
  accounts: TradingAccount[];
  activeAccountId: string;
  onImportTrades: (trades: Trade[]) => Promise<void>;
}

export const MT5SyncModal: React.FC<MT5SyncModalProps> = ({
  isOpen,
  onClose,
  existingTrades,
  accounts,
  activeAccountId,
  onImportTrades,
}) => {
  const [tab, setTab] = useState<'import' | 'ea'>('import');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    activeAccountId !== 'all' ? activeAccountId : accounts.find((a) => a.broker === 'mt5')?.id || accounts[0]?.id || ''
  );
  const [parseResult, setParseResult] = useState<MT5ParseResult | null>(null);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const existingTickets = new Set(
    existingTrades
      .map((t) => t.ticket || (t.id.startsWith('mt5_pos_') ? t.id.replace('mt5_pos_', '') : ''))
      .filter(Boolean)
  );

  const handleFile = async (file: File) => {
    setParsing(true);
    try {
      const res = await parseMT5File(file, existingTickets, selectedAccountId || undefined);
      setParseResult(res);
      if (res.trades.length === 0 && res.skippedDuplicates === 0) {
        toast.error('No positions found. Export History → Report → HTML (or CSV) from MT5.');
      } else {
        toast.success(`Parsed ${res.trades.length} new MT5 trades${res.skippedDuplicates ? ` (${res.skippedDuplicates} duplicates skipped)` : ''}`);
      }
    } catch (err) {
      toast.error((err as Error).message || 'Could not parse MT5 file.');
    } finally {
      setParsing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!parseResult || parseResult.trades.length === 0) return;
    setImporting(true);
    try {
      await onImportTrades(parseResult.trades.map((t) => ({ ...t, accountId: selectedAccountId || t.accountId })));
      setParseResult(null);
      onClose();
    } finally {
      setImporting(false);
    }
  };

  const handleCopySource = async () => {
    await navigator.clipboard.writeText(MT5_EXPORTER_MQ5_SOURCE);
    setCopied(true);
    toast.success('Copied TradeX_MT5_Exporter.mq5');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 modal-backdrop flex items-center justify-center p-3 sm:p-6 z-[1100]">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 16 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="modal-content w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center">
                <Layers className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">MetaTrader 5 (MT5) Hub</h2>
                <p className="text-xs text-text-muted">HTML / CSV / XLSX statement importer + Auto-Export EA</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 rounded-lg text-text-muted hover:text-white hover:bg-white/10 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex gap-2 px-5 pt-4">
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all active:scale-[0.97] ${
                tab === 'import' ? 'bg-primary text-black' : 'bg-white/5 text-text-secondary hover:bg-white/10'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Import Report
            </button>
            <button
              type="button"
              onClick={() => setTab('ea')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all active:scale-[0.97] ${
                tab === 'ea' ? 'bg-primary text-black' : 'bg-white/5 text-text-secondary hover:bg-white/10'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5" />
              Auto-Export EA (.mq5)
            </button>
          </div>

          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            {tab === 'import' ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <label className="text-xs text-text-muted shrink-0">Target Account:</label>
                  <select
                    value={selectedAccountId}
                    onChange={(e) => setSelectedAccountId(e.target.value)}
                    className="w-full sm:flex-1 rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-xs text-white focus:border-primary focus:outline-none"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.broker.toUpperCase()} · {a.baseCurrency})
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  ref={fileRef}
                  type="file"
                  accept=".htm,.html,.csv,.xlsx,.xls"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) handleFile(f);
                  }}
                />

                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const f = e.dataTransfer.files?.[0];
                    if (f) handleFile(f);
                  }}
                  className="w-full rounded-2xl border-2 border-dashed border-primary/30 hover:border-primary/60 bg-primary/[0.03] hover:bg-primary/[0.06] transition-all p-7 text-center cursor-pointer active:scale-[0.99]"
                >
                  <Upload className="w-8 h-8 text-primary mx-auto mb-2.5" />
                  <p className="text-sm font-semibold text-white">
                    {parsing ? 'Parsing MT5 file...' : 'Drop MT5 Report (.htm / .html / .csv / .xlsx)'}
                  </p>
                  <p className="text-xs text-text-muted mt-1">
                    MT5 Desktop: Toolbox → History → Right-click → Report → HTML (or Open XML/CSV). Duplicate tickets auto-skip.
                  </p>
                </button>

                {parseResult && (
                  <div className="rounded-xl border border-white/10 bg-black/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary font-bold">
                          {parseResult.trades.length} new trades
                        </span>
                        {parseResult.skippedDuplicates > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-semibold">
                            {parseResult.skippedDuplicates} duplicates skipped
                          </span>
                        )}
                        {parseResult.accountNumber && (
                          <span className="text-text-muted">Acct #{parseResult.accountNumber}</span>
                        )}
                        {parseResult.brokerName && (
                          <span className="text-text-muted">{parseResult.brokerName}</span>
                        )}
                      </div>
                      <span className="text-text-muted uppercase">{parseResult.sourceFormat}</span>
                    </div>

                    {parseResult.trades.length > 0 && (
                      <div className="max-h-52 overflow-y-auto overflow-x-auto rounded-lg border border-white/5">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-white/5 text-text-muted sticky top-0">
                            <tr>
                              <th className="px-2.5 py-2">Symbol</th>
                              <th className="px-2.5 py-2">Side</th>
                              <th className="px-2.5 py-2 text-right">Lots</th>
                              <th className="px-2.5 py-2 text-right">Entry</th>
                              <th className="px-2.5 py-2 text-right">Exit</th>
                              <th className="px-2.5 py-2 text-right">Net P&L</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5 tabular-nums">
                            {parseResult.trades.slice(0, 50).map((t) => (
                              <tr key={t.id}>
                                <td className="px-2.5 py-1.5 font-semibold text-white">{t.symbol}</td>
                                <td className={`px-2.5 py-1.5 uppercase font-semibold ${t.side === 'long' ? 'text-primary' : 'text-danger'}`}>
                                  {t.side}
                                </td>
                                <td className="px-2.5 py-1.5 text-right">{t.lots.toFixed(2)}</td>
                                <td className="px-2.5 py-1.5 text-right">{t.entryPrice}</td>
                                <td className="px-2.5 py-1.5 text-right">{t.exitPrice ?? '-'}</td>
                                <td className={`px-2.5 py-1.5 text-right font-semibold ${(t.netPnl ?? 0) >= 0 ? 'text-primary' : 'text-danger'}`}>
                                  {(t.netPnl ?? 0) >= 0 ? '+' : ''}{(t.netPnl ?? 0).toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl bg-white/5 border border-white/10 p-4 text-xs text-text-secondary space-y-1.5">
                  <p className="font-semibold text-white">3-Step Automated MT5 Export Setup</p>
                  <p>1. Download <code className="text-primary">TradeX_MT5_Exporter.mq5</code> below and place it inside <code className="text-white/90">MT5 → File → Open Data Folder → MQL5/Experts/</code>.</p>
                  <p>2. Open MetaEditor (<kbd className="px-1.5 py-0.5 rounded bg-black/60 border border-white/10">F4</kbd>) and press <strong>Compile</strong> (<kbd className="px-1.5 py-0.5 rounded bg-black/60 border border-white/10">F7</kbd>), then drag it onto any chart in MT5.</p>
                  <p>3. It auto-writes <code className="text-primary">MQL5/Files/tradex_mt5.csv</code> every 60s—drop that file into the Import tab anytime with automatic duplicate skipping.</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={downloadMT5ExporterScript}
                    className="primary-button px-4 py-2 text-xs flex items-center gap-2 active:scale-[0.97]"
                  >
                    <Download className="w-4 h-4" />
                    Download TradeX_MT5_Exporter.mq5
                  </button>
                  <button
                    type="button"
                    onClick={handleCopySource}
                    className="secondary-button px-4 py-2 text-xs flex items-center gap-2 active:scale-[0.97]"
                  >
                    {copied ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Copied' : 'Copy MQL5 Code'}
                  </button>
                </div>

                <pre className="max-h-56 overflow-auto rounded-xl bg-black/70 border border-white/10 p-3 text-[11px] leading-relaxed text-slate-300 font-mono">
                  {MT5_EXPORTER_MQ5_SOURCE}
                </pre>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-white/10 bg-black/30">
            <button type="button" onClick={onClose} className="secondary-button px-4 py-2 text-xs active:scale-[0.97]">
              Close
            </button>
            {tab === 'import' && (
              <button
                type="button"
                disabled={!parseResult || parseResult.trades.length === 0 || importing}
                onClick={handleConfirmImport}
                className="primary-button px-4 py-2 text-xs active:scale-[0.97]"
              >
                {importing ? 'Importing...' : `Import ${parseResult?.trades.length || 0} Trades`}
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
