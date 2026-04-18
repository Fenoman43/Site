import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

type ChapterEditorModalProps = {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
};

export default function ChapterEditorModal({ open, title, subtitle, onClose, children, footer }: ChapterEditorModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-3 sm:items-center sm:p-6">
          <button type="button" onClick={onClose} className="absolute inset-0" />
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="relative z-10 flex h-[75vh] w-[75vw] max-h-[75vh] max-w-[75vw] min-w-[min(92vw,40rem)] flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-zinc-900 p-4 sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-xl font-black uppercase italic text-white">{title}</div>
                {subtitle ? <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.24em] text-white/40">{subtitle}</div> : null}
              </div>
              <button type="button" onClick={onClose} className="rounded-full bg-white/10 p-2 text-white/70">
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-1">
              {children}
            </div>
            {footer ? <div className="mt-4 flex flex-wrap gap-2">{footer}</div> : null}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
