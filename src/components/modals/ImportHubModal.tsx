import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Upload, ClipboardList, Image as ImageIcon, Download, Sparkles, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import type { BrokerId, Trade, TradingAccount } from '../../types/trading';
import { BROKER_LABELS, CRYPTO_EXCHANGES, INDIAN_BROKERS } from '../../utils/market';
import { downloadSampleCsv, parsePastedRows, parseUniversalBrokerFile } from '../../lib/importers/brokerImporters';
import { parseTradeScreenshotsWithAI } from '../../utils/nlTradeParser';

interface ImportHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingTrades: Trade[];
  accounts: TradingAccount[];
  activeAccountId: string;
  onImportTrades: (trades: Trade[]) => Promise<void>;
  onOpenMT5?: () => void;
}

export const ImportHubModal: React.FC<ImportHubModalProps> = ({
  isOpen,
  onClose,
  existingTrades,
  accounts,
  activeAccountId,
  onImportTrades,
  onOpenMT5,
}) => {
  const [tab, setTab] = useState<'file' | 'paste' | 'screenshots'>('file');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    activeAccountId !== 'all' ? activeAccountId : accounts[0]?.id || ''
  );
  const [brokerOverride, setBrokerOverride] = useState<BrokerId | ''>('');
  const [pasteText, setPasteText] = useState('');
  const [screenshots, setScreenshots] = useState<File[]>([]);
  const [previewTrades, setPreviewTrades] = useState<Trade[]>([]);
  const [detectedLabel, setDetectedLabel] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const existingIds = new Set(existingTrades.flatMap((t) => [t.id, t.ticket || '']).filter(Boolean));

  const handleFile = async (file: File) => {
    setBusy(true);
    try {
      const res = await parseUniversalBrokerFile(file, existingIds, brokerOverride || undefined, selectedAccountId || undefined);
      setPreviewTrades(res.trades);
      setDetectedLabel(res.detectedLabel);
      if (res.trades.length === 0) toast.error('No new trades detected in file.');
      else toast.success(`Detected ${res.detectedLabel}: ${res.trades.length} trade(s) ready.`);
    } catch (err) {
      toast.error((err as Error).message || 'Failed to parse file.');
    } finally {
      setBusy(false);
    }
  };

  const handleParsePaste = () => {
    try {
      const parsed = parsePastedRows(pasteText, brokerOverride || 'manual', selectedAccountId || undefined);
      setPreviewTrades(parsed);
      setDetectedLabel(brokerOverride ? BROKER_LABELS[brokerOverride] : 'Pasted CSV Rows');
      if (parsed.length === 0) toast.error('Could not parse rows. Check header line.');
      else toast.success(`Parsed ${parsed.length} trade(s).`);
    } catch {
      toast.error('Invalid pasted format.');
    }
  };

  const handleParseScreenshots = async () => {
    if (screenshots.length === 0) return;
    setBusy(true);
    try {
      const trades = await parseTradeScreenshotsWithAI(screenshots, selectedAccountId || undefined);
      setPreviewTrades(trades);
      setDetectedLabel(`Screenshot AI (${screenshots.length} images)`);
      if (trades.length === 0) toast.error('No trades extracted from screenshots.');
      else toast.success(`Extracted ${trades.length} trade(s) from screenshots!`);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async () => {
    if (previewTrades.length === 0) return;
    setBusy(true);
    try {
      await onImportTrades(previewTrades.map((t) => ({ ...t, accountId: selectedAccountId || t.accountId })));
      setPreviewTrades([]);
      setPasteText('');
      setScreenshots([]);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const allPresets: BrokerId[] = ['mt5', ...INDIAN_BROKERS, ...CRYPTO_EXCHANGES];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 modal-backdrop flex items-center justify-center p-3 sm:p-6 z-[1100]">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 16 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="modal-content w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">Universal Import Hub</h2>
              <p className="text-xs text-text-muted">Auto-detects MT5 + 12 brokers/exchanges, pasted CSV, or up to 8 screenshots</p>
            </div>
            <button onClick={onClose} className="p-2 rounded-lg text-text-muted hover:text-white hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4">
            <div className="flex gap-1.5 bg-black/40 p-1 rounded-xl border border-white/10">
              {[
                { id: 'file', label: 'CSV / Excel / MT5', icon: Upload },
                { id: 'paste', label: 'Paste Rows', icon: ClipboardList },
                { id: 'screenshots', label: 'Screenshots (AI)', icon: ImageIcon },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id as 'file' | 'paste' | 'screenshots');
                      setPreviewTrades([]);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-[0.97] ${
                      tab === t.id ? 'bg-primary text-black' : 'text-text-secondary hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden xs:inline">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {onOpenMT5 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMT5();
                }}
                className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 px-2.5 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25"
              >
                MT5 EA Exporter →
              </button>
            )}
          </div>

          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-text-muted block mb-1">Target Account</label>
                <select
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-xs text-white focus:border-primary focus:outline-none"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({BROKER_LABELS[a.broker]})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-text-muted block mb-1">Broker Preset</label>
                <select
                  value={brokerOverride}
                  onChange={(e) => setBrokerOverride(e.target.value as BrokerId | '')}
                  className="w-full rounded-lg bg-[#12161f] border border-white/15 px-3 py-2 text-xs text-white focus:border-primary focus:outline-none"
                >
                  <option value="">Auto-detect format (recommended)</option>
                  {allPresets.map((b) => (
                    <option key={b} value={b}>{BROKER_LABELS[b]}</option>
                  ))}
                </select>
              </div>
            </div>

            {tab === 'file' && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls,.htm,.html"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) handleFile(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const f = e.dataTransfer.files?.[0];
                    if (f) handleFile(f);
                  }}
                  className="w-full rounded-2xl border-2 border-dashed border-primary/30 hover:border-primary/60 bg-primary/[0.03] hover:bg-primary/[0.06] p-7 text-center transition-all active:scale-[0.99]"
                >
                  <Upload className="w-8 h-8 text-primary mx-auto mb-2" />
                  <p className="text-sm font-semibold text-white">
                    {busy ? 'Reading file...' : 'Drop CSV, Excel (.xlsx), or MT5 HTML report'}
                  </p>
                  <p className="text-xs text-text-muted mt-1">
                    Presets: MT5, Zerodha, Dhan, Upstox, Fyers, Angel One, Groww, Delta, Binance, Bybit, CoinDCX, CoinSwitch, Bitunix
                  </p>
                </button>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={downloadSampleCsv}
                    className="text-xs text-primary hover:underline flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download sample CSV
                  </button>
                </div>
              </>
            )}

            {tab === 'paste' && (
              <div className="space-y-3">
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  rows={7}
                  placeholder="Date,Symbol,Side,Quantity,Entry Price,Exit Price,Stop Loss,Fees&#10;2026-12-29,XAUUSD,long,10,2640,2655,2634,7"
                  className="w-full rounded-xl bg-[#12161f] border border-white/15 p-3 text-xs font-mono text-white placeholder:text-text-muted/60 focus:border-primary focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <button type="button" onClick={downloadSampleCsv} className="text-xs text-primary hover:underline flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5" />
                    Download sample CSV
                  </button>
                  <button type="button" onClick={handleParsePaste} className="secondary-button px-4 py-2 text-xs active:scale-[0.97]">
                    Preview Rows
                  </button>
                </div>
              </div>
            )}

            {tab === 'screenshots' && (
              <div className="space-y-3">
                <input
                  ref={imgInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []).slice(0, 8);
                    e.target.value = '';
                    setScreenshots((prev) => [...prev, ...files].slice(0, 8));
                  }}
                />
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  className="w-full rounded-2xl border-2 border-dashed border-cyan-500/30 hover:border-cyan-400/60 bg-cyan-500/[0.03] p-6 text-center transition-all"
                >
                  <Sparkles className="w-7 h-7 text-cyan-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-white">Upload up to 8 broker / orderbook / chart screenshots</p>
                  <p className="text-xs text-text-muted mt-1">
                    Uses your BYOK Gemini or OpenAI API key to read orders and match buys to sells before saving.
                  </p>
                </button>
                {screenshots.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-text-secondary">{screenshots.length} screenshot(s) queued</span>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setScreenshots([])} className="secondary-button px-3 py-1.5 text-xs">
                        Clear
                      </button>
                      <button type="button" disabled={busy} onClick={handleParseScreenshots} className="primary-button px-4 py-1.5 text-xs">
                        {busy ? 'Reading...' : 'Extract Trades with AI'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {previewTrades.length > 0 && (
              <div className="rounded-xl border border-primary/25 bg-black/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-primary font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    {previewTrades.length} trade(s) ready · {detectedLabel}
                  </span>
                </div>
                <div className="max-h-44 overflow-auto rounded-lg border border-white/5">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-white/5 text-text-muted sticky top-0">
                      <tr>
                        <th className="px-2.5 py-1.5">Symbol</th>
                        <th className="px-2.5 py-1.5">Market</th>
                        <th className="px-2.5 py-1.5">Side</th>
                        <th className="px-2.5 py-1.5 text-right">Qty</th>
                        <th className="px-2.5 py-1.5 text-right">Entry</th>
                        <th className="px-2.5 py-1.5 text-right">Exit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 tabular-nums">
                      {previewTrades.slice(0, 40).map((t) => (
                        <tr key={t.id}>
                          <td className="px-2.5 py-1.5 font-semibold text-white">{t.symbol}</td>
                          <td className="px-2.5 py-1.5 text-text-muted uppercase">{t.market}</td>
                          <td className={`px-2.5 py-1.5 uppercase font-semibold ${t.side === 'long' ? 'text-primary' : 'text-danger'}`}>{t.side}</td>
                          <td className="px-2.5 py-1.5 text-right">{t.quantity}</td>
                          <td className="px-2.5 py-1.5 text-right">{t.entryPrice}</td>
                          <td className="px-2.5 py-1.5 text-right">{t.exitPrice ?? '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-white/10 bg-black/30">
            <button type="button" onClick={onClose} className="secondary-button px-4 py-2 text-xs">Cancel</button>
            <button
              type="button"
              disabled={previewTrades.length === 0 || busy}
              onClick={handleImport}
              className="primary-button px-4 py-2 text-xs active:scale-[0.97]"
            >
              Import {previewTrades.length} Trade(s)
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
