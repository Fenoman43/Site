import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Image as ImageIcon, Smile } from 'lucide-react';
import type { StoreInventoryItem } from '../types';
import { api } from '../lib/api';
import { useSession } from '../lib/useSession';
import { cn } from '../lib/utils';

const STANDARD_EMOJIS = ['😀', '😂', '😍', '🤣', '😊', '🙏', '😭', '😘', '👍', '✨', '🔥', '❤️', '🤔', '🙌', '💀', '🎉', '😮', '😢', '😡', '👀'];

interface EmojiStickerPickerProps {
  onSelect: (value: string, type: 'emoji' | 'sticker' | 'gif') => void;
  className?: string;
  mode?: 'all' | 'emoji' | 'gif';
}

export default function EmojiStickerPicker({ onSelect, className, mode = 'all' }: EmojiStickerPickerProps) {
  const { user } = useSession();
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<'emoji' | 'sticker'>(mode === 'gif' ? 'sticker' : 'emoji');
  const [inventory, setInventory] = useState<StoreInventoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [panelStyle, setPanelStyle] = useState<{ bottom: number; left: number; isAbove: boolean } | null>(null);

  useEffect(() => {
    setTab(mode === 'gif' ? 'sticker' : 'emoji');
  }, [mode]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (pickerRef.current && !pickerRef.current.contains(target)) {
        // Also check if the click was inside the Portal
        const panel = document.querySelector('.EmojiStickerPicker-panel');
        if (panel && panel.contains(target)) {
          return;
        }
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!(isOpen && user && tab === 'sticker')) return;
    const loadInventory = async () => {
      setLoading(true);
      try {
        const res = await api.getUserInventory(user.uid);
        setInventory(
          res.items.filter((item) => {
            if (mode === 'gif') return item.type === 'gif';
            return item.type === 'sticker' || item.type === 'gif' || item.type === 'emoji_pack';
          }),
        );
      } catch (error) {
        console.error('Inventory error:', error);
      } finally {
        setLoading(false);
      }
    };
    void loadInventory();
  }, [isOpen, user, tab, mode]);

  useEffect(() => {
    const updatePosition = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const panelWidth = 288;
      
      const left = Math.min(Math.max(8, rect.right - panelWidth), window.innerWidth - panelWidth - 8);
      // Distance from the bottom of the viewport
      const bottom = window.innerHeight - rect.top + 8;

      setPanelStyle({ bottom, left, isAbove: true });
    };

    if (isOpen) {
      updatePosition();
      const timer = setTimeout(updatePosition, 10);
      window.addEventListener('resize', updatePosition);
      window.addEventListener('scroll', updatePosition, true);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('resize', updatePosition);
        window.removeEventListener('scroll', updatePosition, true);
      };
    }
  }, [isOpen, tab, inventory.length, loading]);

  useEffect(() => {
    if (!isOpen) {
      setPanelStyle(null);
    }
  }, [isOpen]);

  const showTabs = mode === 'all';
  const triggerTitle = mode === 'gif' ? 'Gif Ekle' : 'Emoji Ekle';

  return (
    <div className={cn('relative inline-block', className)} ref={pickerRef}>
      <button
        ref={triggerRef}
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (!isOpen) {
            const trigger = triggerRef.current;
            if (trigger) {
              const rect = trigger.getBoundingClientRect();
              const panelWidth = 288;
              const left = Math.min(Math.max(8, rect.right - panelWidth), window.innerWidth - panelWidth - 8);
              const bottom = window.innerHeight - rect.top + 8;
              setPanelStyle({ bottom, left, isAbove: true });
            }
          }
          setIsOpen((current) => !current);
        }}
        className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
        title={triggerTitle}
      >
        {mode === 'gif' ? <ImageIcon size={20} /> : <Smile size={20} />}
      </button>

      {isOpen && panelStyle && createPortal(
        <div
          className="fixed z-[99999] w-72 max-w-[calc(100vw-16px)] rounded-2xl border border-white/10 bg-[#0a0a0a] shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200 EmojiStickerPicker-panel"
          style={{ 
            bottom: panelStyle.bottom, 
            left: panelStyle.left,
            opacity: 1,
            transformOrigin: 'bottom right'
          }}
        >
          {showTabs ? (
            <div className="flex border-b border-white/10 p-2">
              <button
                type="button"
                onClick={() => setTab('emoji')}
                className={cn('flex flex-1 items-center justify-center gap-2 py-2 text-[10px] font-black uppercase tracking-widest transition-colors', tab === 'emoji' ? 'text-orange-500' : 'text-white/40')}
              >
                <Smile size={14} /> Emoji
              </button>
              <button
                type="button"
                onClick={() => setTab('sticker')}
                className={cn('flex flex-1 items-center justify-center gap-2 py-2 text-[10px] font-black uppercase tracking-widest transition-colors', tab === 'sticker' ? 'text-orange-500' : 'text-white/40')}
              >
                <ImageIcon size={14} /> Sticker
              </button>
            </div>
          ) : null}

          <div className="custom-scrollbar max-h-60 overflow-y-auto p-3">
            {tab === 'emoji' ? (
              <div className="grid grid-cols-6 gap-2">
                {STANDARD_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelect(emoji, 'emoji');
                      setIsOpen(false);
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-lg transition-transform hover:scale-125 hover:bg-white/5"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {loading ? (
                  <div className="py-8 text-center text-[10px] font-bold uppercase tracking-widest text-white/20">Yukleniyor...</div>
                ) : inventory.length === 0 ? (
                  <div className="py-8 text-center text-[10px] font-bold uppercase tracking-widest text-white/20">{mode === 'gif' ? 'Gif bulunamadi' : 'Sticker bulunamadi'}</div>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {inventory.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onSelect(item.assetUrl, item.type as 'sticker' | 'gif');
                          setIsOpen(false);
                        }}
                        className="group relative aspect-square overflow-hidden rounded-lg bg-white/5 p-1 transition-all hover:bg-white/10"
                        title={item.title}
                      >
                        <img src={item.assetUrl} alt={item.title} className="h-full w-full object-contain transition-transform group-hover:scale-110" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
