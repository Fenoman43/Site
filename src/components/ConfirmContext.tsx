import React, { createContext, useContext, useState, ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';

interface ConfirmOptions {
  title?: string;
  message?: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'info';
}

interface ConfirmContextType {
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used within ConfirmProvider');
  return context;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [resolver, setResolver] = useState<(value: boolean) => void>();

  const confirm = (opts: ConfirmOptions | string) => {
    let parsedOpts: ConfirmOptions;
    if (typeof opts === 'string') {
      parsedOpts = { message: opts };
    } else {
      parsedOpts = opts;
    }
    setOptions(parsedOpts);
    setIsOpen(true);
    return new Promise<boolean>((resolve) => {
      setResolver(() => resolve);
    });
  };

  const handleConfirm = () => {
    resolver?.(true);
    setIsOpen(false);
  };

  const handleCancel = () => {
    resolver?.(false);
    setIsOpen(false);
  };

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      <AnimatePresence>
        {isOpen && options && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleCancel}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-sm rounded-[2rem] border border-white/10 bg-zinc-900 overflow-hidden shadow-2xl p-6 flex flex-col items-center text-center"
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-orange-600/20 text-orange-500">
                <AlertCircle size={32} />
              </div>
              {options.title && <h3 className="mb-2 text-xl font-black uppercase tracking-tight text-white">{options.title}</h3>}
              <p className="mb-8 text-sm font-medium text-white/60">{options.message || options.body}</p>
              
              <div className="flex w-full gap-3">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="flex-1 rounded-2xl bg-white/5 py-3 text-xs font-black uppercase tracking-widest text-white/40 transition-all hover:bg-white/10 hover:text-white"
                >
                  {options.cancelLabel || 'İptal'}
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className={cn(
                    "flex-1 rounded-2xl py-3 text-xs font-black uppercase tracking-widest text-white transition-all",
                    options.tone === 'danger' ? "bg-red-600 hover:bg-red-500" : 
                    options.tone === 'warning' ? "bg-amber-600 hover:bg-amber-500" : 
                    "bg-orange-600 hover:bg-orange-500"
                  )}
                >
                  {options.confirmLabel || 'Onayla'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </ConfirmContext.Provider>
  );
}
