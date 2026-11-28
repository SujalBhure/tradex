import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, X, AlertTriangle } from 'lucide-react';

interface ResetChecklistModalProps {
  isOpen: boolean;
  date: string;
  onClose: () => void;
  onConfirmReset: () => void;
}

export const ResetChecklistModal: React.FC<ResetChecklistModalProps> = ({
  isOpen,
  date,
  onClose,
  onConfirmReset,
}) => {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 modal-backdrop flex items-center justify-center p-4">
        <motion.div
          className="modal-content p-6 sm:p-7 w-full max-w-md bg-[#0f131a] border border-white/10 rounded-2xl shadow-2xl backdrop-blur-2xl"
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-amber-500/15 border border-amber-500/30 rounded-xl flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-text-primary">Reset Daily Checklist</h2>
                <p className="text-xs text-text-muted">Analysis for {date}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-text-muted hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="text-sm text-text-secondary leading-relaxed mb-6">
            Are you sure you want to reset your analysis checklist for{' '}
            <span className="font-semibold text-white">{date}</span>? All completed market structure checkboxes, selected Fib/FRVP timeframe chips, written market bias, and entry confirmations will be cleared.
          </p>

          <div className="flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="secondary-button px-4 py-2.5 text-xs sm:text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirmReset();
                onClose();
              }}
              className="px-4 py-2.5 bg-rose-500/90 hover:bg-rose-500 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 shadow-lg shadow-rose-500/20 active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Confirm Reset</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
