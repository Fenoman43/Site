import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Palette, Image, Sparkles, MessageSquare, Sticker, Award, Crown,
  Check, X, Trash2, Loader2, ShoppingBag, ChevronRight, Package,
} from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/useSession';
import { resolveAssetUrl } from '../lib/r2Client';
import { STORE_TYPE_GROUPS } from '../lib/cosmetics';
import { cn } from '../lib/utils';
import { toast } from 'sonner';
import UserAvatar from './UserAvatar';
import { Link } from 'react-router-dom';
import { useConfirm } from './ConfirmContext';

const tabIcons: Record<string, React.ElementType> = {
  avatars: Palette,
  cover_static: Image,
  cover_gif: Image,
  nicks: Sparkles,
  texts: MessageSquare,
  chat: Sticker,
  badges: Award,
  premium: Crown,
};

// ─── Panel İçeriği ───────────────────────────────────────────────────────────
function InventoryPanel({ onClose }: { onClose: () => void }) {
  const { user, refresh } = useSession();
  const { confirm } = useConfirm();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('avatars');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);

  const loadInventory = useCallback(async () => {
    try {
      const res = await api.getMyStoreItems();
      setItems(res.items || []);
    } catch (err) {
      console.error('Inventory load failed:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadInventory(); }, [loadInventory]);

  const NICK_SORT_ORDER = [
    'ice1', 'neon2', 'elem1', 'neon1', 'elem3', 'rose2', 'gold1', 'ember1', 'shadow1', 'merlin4', 'silver1', 'silver6'
  ];
  const TEXT_SORT_ORDER = [
    'textfx-7dcfff', 'textfx-89b4fa', 'textfx-34d399', 'textfx-f472b6', 'textfx-bb9af7', 'textfx-fcd34d', 'textfx-fb923c', 'textfx-d1d5db', 'textfx-94a3b8'
  ];

  const filteredItems = useMemo(() => {
    const group = STORE_TYPE_GROUPS.find(g => g.key === activeTab);
    if (!group) return [];
    
    const unfiltered = items.filter(item => (group.types as readonly string[]).includes(item.type));

    // Sort by color groups (matching the store order)
    if (activeTab === 'nicks') {
      return [...unfiltered].sort((a, b) => {
        const idxA = NICK_SORT_ORDER.indexOf(a.effectClass || '');
        const idxB = NICK_SORT_ORDER.indexOf(b.effectClass || '');
        if (idxA === -1 && idxB === -1) return 0;
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
      });
    }
    if (activeTab === 'texts') {
      return [...unfiltered].sort((a, b) => {
        const idxA = TEXT_SORT_ORDER.indexOf(a.effectClass || '');
        const idxB = TEXT_SORT_ORDER.indexOf(b.effectClass || '');
        if (idxA === -1 && idxB === -1) return 0;
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
      });
    }

    return unfiltered;
  }, [items, activeTab]);

  const totalCount = items.length;

  const handleAction = async (itemId: string, action: 'activate' | 'deactivate' | 'delete') => {
    setBusyId(itemId);
    try {
      if (action === 'activate') {
        await api.activateStoreItem(itemId);
        toast.success('Eşya aktif edildi.');
      } else if (action === 'deactivate') {
        await api.deactivateStoreItem(itemId);
        toast.success('Eşya devre dışı bırakıldı.');
      } else {
        const isConfirmed = await confirm('Bu eşyayı envanterinden tamamen silmek istediğine emin misin?');
        if (!isConfirmed) { setBusyId(null); return; }
        await api.deleteStoreItem(itemId);
        setSelectedItem((s: any) => s?.id === itemId ? null : s);
        toast.success('Eşya envanterden silindi.');
      }
      await Promise.all([loadInventory(), refresh()]);
    } catch (err: any) {
      toast.error('İşlem başarısız: ' + (err?.message || 'Hata'));
    } finally {
      setBusyId(null);
    }
  };

  const renderPreview = (item: any, large = false) => {
    const sz = large ? 'text-sm' : 'text-[10px]';
    if (item.type === 'avatar_effect') {
      return (
        <div className={cn('flex items-center justify-center', large ? 'scale-110' : 'scale-90')}>
          <UserAvatar src={user?.photoURL || undefined} size={large ? 'lg' : 'md'} effectClass={item.effectClass} />
        </div>
      );
    }
    if (item.type === 'nick_effect') {
      return (
        <div className="flex items-center justify-center w-full px-2">
          <span className={cn('font-black uppercase italic tracking-tighter nick-effect truncate', sz, item.effectClass)}>
            {user?.displayName || 'NICKNAME'}
          </span>
        </div>
      );
    }
    if (item.type === 'text_effect' || item.type === 'text_color') {
      return (
        <div className="flex items-center justify-center w-full px-2">
          <span className={cn('font-black uppercase tracking-widest truncate', sz, item.effectClass)}>
            {user?.displayName || 'MESSAGE'}
          </span>
        </div>
      );
    }
    if ((item.type.includes('cover') || item.type === 'badge' || item.type === 'sticker') && item.assetUrl) {
      return (
        <img
          src={resolveAssetUrl(item.assetUrl)}
          alt={item.title}
          className={cn('object-contain', large ? 'max-h-40' : 'max-h-full')}
        />
      );
    }
    return <Package size={large ? 32 : 20} className="text-white/20" />;
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600/10">
            <ShoppingBag size={18} className="text-orange-500" />
          </div>
          <div>
            <div className="text-sm font-black uppercase tracking-widest text-white">Envanterim</div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">{totalCount} eşya</div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {/* Coin Balance */}
          {user && (
            <div className="hidden sm:flex items-center gap-2 rounded-2xl border border-yellow-500/20 bg-yellow-500/5 px-3 py-1.5 shadow-lg shadow-yellow-950/10 transition-all hover:bg-yellow-500/10">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-yellow-500 text-[10px] font-black text-black">C</div>
              <div className="flex flex-col leading-none">
                <span className="text-[10px] font-black text-yellow-500">{user.coinBalance || 0}</span>
                <span className="text-[7px] font-bold uppercase tracking-widest text-yellow-500/50">COIN</span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Link
              to="/store"
              onClick={onClose}
              className="flex items-center gap-1.5 rounded-full border border-orange-600/30 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-orange-400 transition-all hover:bg-orange-600/10"
            >
              Mağazaya Git
              <ChevronRight size={12} />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-white/40 transition-all hover:bg-white/10 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-1 border-b border-white/5 bg-black/20 px-4 py-2">
        {STORE_TYPE_GROUPS.map((group) => {
          const Icon = tabIcons[group.key] || Palette;
          const isActive = activeTab === group.key;
          const count = items.filter(i => (group.types as readonly string[]).includes(i.type)).length;
          return (
            <button
              key={group.key}
              onClick={() => { setActiveTab(group.key); setSelectedItem(null); }}
              className={cn(
                'relative flex items-center justify-center rounded-xl p-3 transition-all',
                isActive
                  ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20'
                  : 'text-white/40 hover:bg-white/5 hover:text-white/70'
              )}
              title={group.title}
            >
              <Icon size={18} />
              {count > 0 && (
                <span className={cn(
                  'absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[8px] font-black',
                  isActive ? 'bg-white text-orange-600' : 'bg-orange-600 text-white'
                )}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Grid */}
        <div className="flex-1 overflow-y-auto">
          {/* Active Tab Header */}
          {(() => {
            const activeGroup = STORE_TYPE_GROUPS.find(g => g.key === activeTab);
            const ActiveIcon = activeGroup ? (tabIcons[activeGroup.key] || Palette) : Palette;
            return activeGroup ? (
              <div className="flex items-center gap-2 border-b border-white/5 bg-white/[0.02] px-4 py-3">
                <ActiveIcon size={14} className="text-orange-400" />
                <span className="text-[10px] font-black uppercase tracking-widest text-white/60">{activeGroup.title}</span>
                <span className="ml-auto text-[9px] font-bold uppercase tracking-widest text-white/25">{filteredItems.length} eşya</span>
              </div>
            ) : null;
          })()}

          <div className="p-4">
            {loading ? (
              <div className="flex h-48 flex-col items-center justify-center gap-3">
                <Loader2 className="h-7 w-7 animate-spin text-orange-500" />
                <span className="text-[10px] font-black uppercase tracking-widest text-white/30">Yükleniyor</span>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center gap-3 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/5 bg-white/[0.02]">
                  <Sticker size={28} className="text-white/15" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-white/30">Bu kategoride eşyan yok</p>
                  <Link to="/store" onClick={onClose} className="mt-2 block text-[10px] font-bold uppercase tracking-widest text-orange-500 hover:underline">
                    Mağazaya git →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {filteredItems.map((item) => {
                  const isSelected = selectedItem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedItem(isSelected ? null : item)}
                      className={cn(
                        'group relative flex flex-col overflow-hidden rounded-2xl border text-left transition-all',
                        isSelected
                          ? 'border-orange-500/50 bg-orange-600/8 ring-2 ring-orange-500/20'
                          : item.isActive
                          ? 'border-emerald-500/30 bg-emerald-500/5 hover:border-emerald-500/50'
                          : 'border-white/5 bg-white/[0.02] hover:border-white/10 hover:bg-white/[0.04]'
                      )}
                    >
                      {/* Preview */}
                      <div className="relative flex aspect-square items-center justify-center bg-black/30 p-3">
                        {renderPreview(item)}
                        {item.isActive && (
                          <div className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/30">
                            <Check size={10} className="text-white" />
                          </div>
                        )}
                      </div>
                      {/* Name */}
                      <div className="border-t border-white/5 px-2 py-1.5 flex items-center justify-between gap-1">
                        <div className="truncate text-[9px] font-black uppercase tracking-widest text-white/50">{item.title}</div>
                        {item.expiresAt && (
                          <div className="shrink-0 text-[8px] font-bold text-orange-400/80">
                            {(() => {
                              const days = Math.ceil((new Date(item.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                              return days > 0 ? `${days}G` : 'Süre Doldu';
                            })()}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Detail Panel */}
        <AnimatePresence>
          {selectedItem && (
            <motion.div
              initial={{ opacity: 0, x: 20, width: 0 }}
              animate={{ opacity: 1, x: 0, width: 200 }}
              exit={{ opacity: 0, x: 20, width: 0 }}
              className="flex flex-col border-l border-white/10 bg-black/30 overflow-hidden"
              style={{ minWidth: 0 }}
            >
              <div className="flex flex-col h-full p-4 gap-4">
                {/* Big Preview */}
                <div className="flex aspect-square items-center justify-center rounded-2xl border border-white/5 bg-black/40 p-4 overflow-hidden">
                  {renderPreview(selectedItem, true)}
                </div>

                {/* Info */}
                <div className="space-y-1">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white">{selectedItem.title}</div>
                  <div className="text-[9px] font-bold uppercase tracking-widest text-white/35">{selectedItem.type}</div>
                  {selectedItem.isActive && (
                    <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-black uppercase text-emerald-400">
                      <Check size={8} /> Aktif
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-auto space-y-2">
                  {selectedItem.isActive ? (
                    <button
                      disabled={busyId === selectedItem.id}
                      onClick={() => void handleAction(selectedItem.id, 'deactivate')}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/5 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/50 transition-all hover:bg-white/10 hover:text-white disabled:opacity-40"
                    >
                      {busyId === selectedItem.id ? <Loader2 size={12} className="animate-spin" /> : <X size={12} />}
                      Kapat
                    </button>
                  ) : (
                    <button
                      disabled={busyId === selectedItem.id}
                      onClick={() => void handleAction(selectedItem.id, 'activate')}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-[10px] font-black uppercase tracking-widest text-white transition-all hover:bg-emerald-500 disabled:opacity-40"
                    >
                      {busyId === selectedItem.id ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                      Aktif Et
                    </button>
                  )}
                  <button
                    disabled={busyId === selectedItem.id}
                    onClick={() => void handleAction(selectedItem.id, 'delete')}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600/10 py-2.5 text-[10px] font-black uppercase tracking-widest text-red-400 transition-all hover:bg-red-600 hover:text-white disabled:opacity-40"
                  >
                    {busyId === selectedItem.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                    Sil
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── Slide-Over Wrapper ───────────────────────────────────────────────────────
interface InventorySlideOverProps {
  isOpen: boolean;
  onClose: () => void;
}

export function InventorySlideOver({ isOpen, onClose }: InventorySlideOverProps) {
  // ESC tuşu ile kapat
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    if (isOpen) document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  // Scroll kilit
  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm"
          />
          {/* Panel */}
          <motion.div
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed right-0 top-0 z-[111] flex h-full w-full max-w-[520px] flex-col overflow-hidden border-l border-white/10 bg-zinc-950 shadow-2xl shadow-black/50"
          >
            <InventoryPanel onClose={onClose} />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ─── Default export (eski kullanım için) ─────────────────────────────────────
export default function UserInventory() {
  return <InventoryPanel onClose={() => {}} />;
}
