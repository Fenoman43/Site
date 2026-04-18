import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import type { UserProfile } from '../../types';
import { cn } from '../../lib/utils';

type BanMenuProps = {
  user: UserProfile;
  onGeneralBanToggle: () => void;
  onApplyCommentBan: (days: number, reason: string) => void;
  onApplyReviewBan: (days: number, reason: string) => void;
  onApplyChatBan: (days: number, reason: string) => void;
  onClearCommentBan: () => void;
  onClearReviewBan: () => void;
  onClearChatBan: () => void;
  onGeneralBanToggle: (reason?: string) => void;
  openUp?: boolean;
  disabled?: boolean;
  align?: 'left' | 'right';
};

const BAN_DAYS = [1, 3, 7, 30];
const BAN_REASONS = [
  'Spam / Reklam',
  'Hakaret / Nefret söylemi',
  'Taciz / Zorbalık',
  'Uygunsuz içerik',
  'Diğer',
];

export default function AdminBanMenu({
  user,
  onGeneralBanToggle,
  onApplyCommentBan,
  onApplyReviewBan,
  onApplyChatBan,
  onClearCommentBan,
  onClearReviewBan,
  onClearChatBan,
  openUp = false,
  disabled = false,
  align = 'right',
}: BanMenuProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState(BAN_REASONS[0]);

  const runAction = async (action: () => void | Promise<void>) => {
    if (busy || disabled) return;
    setBusy(true);
    try {
      await action();
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const triggerRef = useRef<HTMLButtonElement>(null);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

  useEffect(() => {
    if (open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const style: React.CSSProperties = {
        position: 'fixed',
        zIndex: 9999,
        width: 'min(92vw, 24rem)',
      };

      if (openUp) {
        style.bottom = `${window.innerHeight - rect.top + 8}px`;
      } else {
        style.top = `${rect.bottom + 8}px`;
      }

      if (align === 'left') {
        style.left = `${rect.left}px`;
      } else {
        style.right = `${window.innerWidth - rect.right}px`;
      }
      
      setMenuStyle(style);
    }
  }, [open, openUp, align]);

  return (
    <div className="inline-block">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || busy}
        onClick={() => setOpen((current) => !current)}
        className={cn('inline-flex items-center gap-2 rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest', disabled ? 'cursor-not-allowed bg-white/10 text-white/35' : 'bg-yellow-600 text-black')}
      >
        Banla
        <ChevronDown size={14} className={cn("transition-transform", open && "rotate-180")} />
      </button>

      {open && createPortal(
        <>
          <div className="fixed inset-0 z-[9998]" onClick={() => setOpen(false)} />
          <div
            style={menuStyle}
            className="rounded-3xl border border-white/10 bg-[#0b0b0b] p-4 shadow-2xl"
          >
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Ban Sebebi</div>
                  <select 
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white/70 outline-none focus:border-orange-600/50 transition-all [&>option]:bg-[#0b0b0b]"
                  >
                    {BAN_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>

                <div className="space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Genel Ban</div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction(() => onGeneralBanToggle(reason))}
                    className={cn(
                      'w-full rounded-2xl px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest disabled:opacity-50',
                      user.isBanned ? 'bg-green-600 text-white' : 'bg-red-600 text-white',
                    )}
                  >
                    {user.isBanned ? 'Genel Bani Kaldir' : 'Genel Ban Uygula'}
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Yorum Bani</div>
                  <div className="flex items-center gap-2">
                    <select 
                      onChange={(e) => {
                        const day = Number(e.target.value);
                        if (day) runAction(() => onApplyCommentBan(day, reason));
                        e.target.value = "";
                      }}
                      className="flex-1 rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white/70 outline-none focus:border-orange-600/50 transition-all [&>option]:bg-[#0b0b0b]"
                    >
                      <option value="">Süre Seçin</option>
                      {BAN_DAYS.map(day => <option key={day} value={day}>{day} Gün</option>)}
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction(onClearCommentBan)}
                      className="rounded-2xl bg-red-700/20 border border-red-500/20 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                    >
                      Kaldir
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Inceleme Bani</div>
                  <div className="flex items-center gap-2">
                    <select 
                      onChange={(e) => {
                        const day = Number(e.target.value);
                        if (day) runAction(() => onApplyReviewBan(day, reason));
                        e.target.value = "";
                      }}
                      className="flex-1 rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white/70 outline-none focus:border-orange-600/50 transition-all [&>option]:bg-[#0b0b0b]"
                    >
                      <option value="">Süre Seçin</option>
                      {BAN_DAYS.map(day => <option key={day} value={day}>{day} Gün</option>)}
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction(onClearReviewBan)}
                      className="rounded-2xl bg-red-700/20 border border-red-500/20 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                    >
                      Kaldir
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Sohbet Bani</div>
                  <div className="flex items-center gap-2">
                    <select 
                      onChange={(e) => {
                        const day = Number(e.target.value);
                        if (day) runAction(() => onApplyChatBan(day, reason));
                        e.target.value = "";
                      }}
                      className="flex-1 rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white/70 outline-none focus:border-orange-600/50 transition-all [&>option]:bg-[#0b0b0b]"
                    >
                      <option value="">Süre Seçin</option>
                      {BAN_DAYS.map(day => <option key={day} value={day}>{day} Gün</option>)}
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction(onClearChatBan)}
                      className="rounded-2xl bg-red-700/20 border border-red-500/20 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                    >
                      Kaldir
                    </button>
                  </div>
                </div>
              </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}
