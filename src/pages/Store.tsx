import { useEffect, useMemo, useState } from 'react';
import { Clock, Crown, Gift, Palette, Sparkles, Sticker, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { AVATAR_EFFECT_FAMILIES, AVATAR_EFFECT_OPTIONS, NICK_EFFECT_OPTIONS, STORE_TYPE_GROUPS, TEXT_EFFECT_OPTIONS, getAvatarEffectFamily } from '../lib/cosmetics';
import { resolveAssetUrl } from '../lib/r2Client';
import { useSession } from '../lib/useSession';
import type { SiteSettings, StoreInventoryItem } from '../types';
import { cn } from '../lib/utils';
import UserAvatar from '../components/UserAvatar';
import StorePreviewModal from '../components/StorePreviewModal';
import { useConfirm } from '../components/ConfirmContext';

const sectionIcons = {
  avatars: Palette,
  cover_static: Palette,
  cover_gif: Sparkles,
  nicks: Sparkles,
  texts: Sparkles,
  chat: Sticker,
  badges: Sparkles,
  premium: Crown,
} as const;

const formatRemainingTime = (expiresAt: string | null) => {
  if (!expiresAt) return 'Süresiz';
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Süresi Doldu';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days > 0) return `${days} Gün Kaldı`;
  const hours = Math.floor(diff / (1000 * 60 * 60));
  if (hours > 0) return `${hours} Saat Kaldı`;
  return 'Az Kaldı';
};

type CatalogItem = NonNullable<NonNullable<SiteSettings['storeConfig']>['catalogItems']>[number];

export default function Store() {
  const { user, refresh, setUser } = useSession();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [inventory, setInventory] = useState<StoreInventoryItem[]>([]);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<CatalogItem | null>(null);
  const [activeGroup, setActiveGroup] = useState<(typeof STORE_TYPE_GROUPS)[number]['key']>('avatars');
  const [loading, setLoading] = useState(true);

  const loadStoreState = async () => {
    setLoading(true);
    try {
      const [settingsRes, inventoryRes, sessionUser] = await Promise.all([
        api.getSettings(),
        api.getMyStoreItems(),
        refresh(),
      ]);
      setSettings(settingsRes.settings);
      setInventory(inventoryRes.items);
      if (sessionUser) setUser(sessionUser);
    } catch {
      setSettings(null);
      setInventory([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStoreState();
  }, []);

  const storeConfig = settings?.storeConfig;
  const catalog = storeConfig?.catalogItems?.filter((item) => item.enabled) || [];
  const ownedByItemId = useMemo(() => new Map(inventory.map((item) => [item.itemId, item])), [inventory]);
  const [durationModalItem, setDurationModalItem] = useState<{ id: string; type: string; label: string; weeklyPrice: number } | null>(null);

  const activeMembership = useMemo(() => {
    if (inventory.some((item) => item.type === 'premium_plus' && item.isActive)) return 'premium_plus';
    if (inventory.some((item) => item.type === 'premium' && item.isActive)) return 'premium';
    return null;
  }, [inventory]);
  const premiumCards = useMemo(() => {
    const weekly = Number(storeConfig?.weeklyPremiumPrice || 0);
    const weeklyPlus = Number(storeConfig?.weeklyPremiumPlusPrice || 0);
    return [
      { label: 'Premium', type: 'premium', weekly, month: weekly * 4, quarter: weekly * 12, year: weekly * 45 },
      { label: 'Premium+', type: 'premium_plus', weekly: weeklyPlus, month: weeklyPlus * 4, quarter: weeklyPlus * 12, year: weeklyPlus * 45 },
    ];
  }, [storeConfig?.weeklyPremiumPrice, storeConfig?.weeklyPremiumPlusPrice]);
  const activeSection = STORE_TYPE_GROUPS.find((group) => group.key === activeGroup) || STORE_TYPE_GROUPS[0];
  const activeItems = useMemo(
    () =>
      catalog
        .filter((item) => (activeSection.types as readonly string[]).includes(item.type))
        .sort((left, right) => {
          const leftOwned = ownedByItemId.has(left.id) ? 1 : 0;
          const rightOwned = ownedByItemId.has(right.id) ? 1 : 0;
          if (leftOwned !== rightOwned) return rightOwned - leftOwned;
          return Number(left.price || 0) - Number(right.price || 0);
        }),
    [activeSection.types, catalog, ownedByItemId],
  );
  const avatarSections = useMemo(() => {
    if (activeGroup !== 'avatars') return [];
    return AVATAR_EFFECT_FAMILIES.map((family) => ({
      ...family,
      items: activeItems.filter((item) => getAvatarEffectFamily(item.effectClass)?.key === family.key),
    })).filter((family) => family.items.length > 0);
  }, [activeGroup, activeItems]);

  const syncAfterStoreMutation = async () => {
    const [inventoryRes, nextUser] = await Promise.all([api.getMyStoreItems(), refresh()]);
    setInventory(inventoryRes.items);
    if (nextUser) setUser(nextUser);
  };

  const runInventoryAction = async (catalogItemId: string, action: () => Promise<unknown>, successMessage: string) => {
    try {
      setBusyItemId(catalogItemId);
      await action();
      await syncAfterStoreMutation();
      toast.success(successMessage);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Islem basarisiz.');
    } finally {
      setBusyItemId(null);
    }
  };

  if (!user) {
    return (
      <div className="rounded-[2rem] border border-white/10 bg-white/5 p-6 text-sm text-white/60">
        Magazaya sadece uyeler erisebilir.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(249,115,22,0.2),transparent_30%),linear-gradient(135deg,#0b0b0b,#121212)] p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="text-[10px] font-black uppercase tracking-[0.32em] text-orange-300">Member Store</div>
            <h1 className="mt-2 text-3xl font-black uppercase italic tracking-tighter sm:text-4xl">Magaza Merkezi</h1>
            <p className="mt-3 text-sm leading-7 text-white/55">Kozmetiklerini, premium paketlerini ve aktif kullandigin urunlerini tek yerden yonet.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="inline-flex min-w-[10rem] flex-col rounded-[1.5rem] border border-orange-500/20 bg-black/30 px-4 py-3">
              <span className="text-[10px] font-black uppercase tracking-[0.26em] text-white/40">Bakiyen</span>
              <span className="mt-2 text-2xl font-black uppercase tracking-tight text-orange-300">{user.coinBalance ?? 0} coin</span>
            </div>
            <div className="inline-flex min-w-[10rem] flex-col rounded-[1.5rem] border border-white/10 bg-black/30 px-4 py-3">
              <span className="text-[10px] font-black uppercase tracking-[0.26em] text-white/40">Uyelik</span>
              <span className="mt-2 text-sm font-black uppercase tracking-[0.18em] text-white">
                {activeMembership === 'premium_plus' ? 'Premium+' : activeMembership === 'premium' ? 'Premium' : 'Standart'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        {premiumCards.map((card) => {
          const isActive = activeMembership === card.type;
          return (
            <div key={card.label} className={cn('relative overflow-hidden rounded-[1.5rem] border p-4 transition-all hover:border-orange-500/30', isActive ? 'border-orange-500/40 bg-orange-600/10' : 'border-white/10 bg-white/5')}>
              {isActive && <div className="absolute -right-8 -top-8 h-16 w-16 rotate-45 bg-orange-500/20" />}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-white">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/20 text-orange-400">
                    <Crown size={18} />
                  </div>
                  {card.label}
                </div>
                <button
                  type="button"
                  onClick={() => setDurationModalItem({ id: card.type, type: card.type, label: card.label, weeklyPrice: card.weekly })}
                  className={cn('rounded-full px-4 py-1.5 text-[9px] font-black uppercase tracking-[0.22em] transition-all', isActive ? 'bg-emerald-600 text-white' : 'bg-orange-600 text-white hover:bg-orange-700')}
                >
                  {isActive ? 'Uzat' : 'Satin Al'}
                </button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-center"><div className="text-[9px] font-black uppercase tracking-widest text-white/40">1 Hafta</div><div className="mt-1 text-xs font-black text-white">{card.weekly} coin</div></div>
                <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-center"><div className="text-[9px] font-black uppercase tracking-widest text-white/40">1 Ay</div><div className="mt-1 text-xs font-black text-white">{Math.floor(card.weekly * 4)} coin</div></div>
                <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-center"><div className="text-[9px] font-black uppercase tracking-widest text-white/40">3 Ay</div><div className="mt-1 text-xs font-black text-white">{Math.floor(card.weekly * 10)} coin</div></div>
                <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-center"><div className="text-[9px] font-black uppercase tracking-widest text-white/40">1 Yil</div><div className="mt-1 text-xs font-black text-white">{Math.floor(card.weekly * 50)} coin</div></div>
              </div>
            </div>
          );
        })}
      </section>

      <section className="rounded-[2rem] border border-white/10 bg-white/5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          {STORE_TYPE_GROUPS.filter(g => g.key !== 'premium').map((group) => {
            const Icon = sectionIcons[group.key as keyof typeof sectionIcons];
            const active = activeGroup === group.key;
            const activeCount = catalog.filter((item) => (group.types as readonly string[]).includes(item.type)).length;
            return (
              <button
                key={group.key}
                type="button"
                onClick={() => setActiveGroup(group.key)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[10px] font-black uppercase tracking-[0.22em] transition',
                  active ? 'border-orange-500 bg-orange-600 text-white' : 'border-white/10 bg-black/20 text-white/65 hover:text-white',
                )}
              >
                {Icon && <Icon size={14} />}
                {group.title}
                <span className={cn('rounded-full px-2 py-0.5 text-[8px]', active ? 'bg-white/15 text-white' : 'bg-white/10 text-white/60')}>{activeCount}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 rounded-[1.5rem] border border-white/10 bg-black/20 p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-xs font-black uppercase tracking-[0.22em] text-white">{activeSection.title}</div>
              <div className="mt-2 text-xs leading-6 text-white/55">{activeSection.note}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white/45">
              {loading ? 'Yukleniyor' : `${activeItems.length} urun`}
            </div>
          </div>
          {activeGroup === 'cover_gif' && (
            <div className="mt-3 rounded-xl border border-blue-500/30 bg-blue-600/10 p-3 text-[10px] font-black uppercase tracking-widest text-blue-200">
              Hareketli profil arkaplanlari icin aktif Premium veya Premium+ paketi gerekir.
            </div>
          )}
          {activeGroup === 'avatars' ? (
            <div className="mt-4 space-y-6">
              {avatarSections.map((family) => (
                <div key={family.key} className="space-y-3">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <div className="text-xs font-black uppercase tracking-[0.22em] text-orange-200">{family.title}</div>
                      <div className="mt-1 text-[11px] leading-5 text-white/50">{family.note}</div>
                    </div>
                    <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[9px] font-black uppercase tracking-[0.2em] text-white/45">
                      {family.items.length} renk / varyasyon
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {family.items.map((item) => {
                      const ownedEntry = ownedByItemId.get(item.id);
                      const isActive = Boolean(ownedEntry?.isActive);
                      const isBusy = busyItemId === item.id;
                      return (
                        <div key={item.id} className="rounded-[1.25rem] border border-white/10 bg-white/[0.03] p-3">
                          <div className="flex items-start gap-3">
                            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/5">
                              <div className="h-14 w-14">
                                <div className={cn('avatar-shell', item.effectClass || AVATAR_EFFECT_OPTIONS[0].key)}>
                                  <div className="avatar-img">
                                    {user?.photoURL ? <img src={user.photoURL} alt={user.displayName} className="h-full w-full rounded-full object-cover" referrerPolicy="no-referrer" /> : <div className="h-full w-full rounded-full bg-black/30" />}
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-orange-200">{item.price} coin</span>
                                {item.durationDays && !ownedEntry ? <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white/55">{item.durationDays} gun</span> : null}
                                {ownedEntry ? <span className={cn('rounded-full border border-white/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest', isActive ? 'bg-emerald-600 text-white' : 'bg-white/10 text-white/60')}>{formatRemainingTime(ownedEntry.expiresAt)}</span> : null}
                                {isActive ? <span className="rounded-full bg-emerald-600 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white">Aktif</span> : null}
                              </div>
                              <div className="mt-2 line-clamp-1 text-xs font-black uppercase tracking-[0.18em] text-white">{item.title}</div>
                              <div className="mt-1 line-clamp-2 text-[11px] leading-5 text-white/55">{item.description || 'Aciklama yok.'}</div>
                              <div className="mt-3 flex flex-wrap gap-2">
                                {isActive && ownedEntry ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void runInventoryAction(item.id, () => api.deactivateStoreItem(ownedEntry.id), 'Urun kaldirildi.')}
                                    className="rounded-full bg-red-600 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.22em] text-white disabled:opacity-50"
                                  >
                                    {isBusy ? 'Bekle' : 'Kaldir'}
                                  </button>
                                ) : ownedEntry ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void runInventoryAction(item.id, () => api.activateStoreItem(ownedEntry.id), 'Urun aktif edildi.')}
                                    className="rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.22em] text-white disabled:opacity-50"
                                  >
                                    {isBusy ? 'Bekle' : 'Aktif Et'}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setPreviewItem(item)}
                                    className="rounded-full bg-orange-600 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.22em] text-white disabled:opacity-50"
                                  >
                                    {isBusy ? 'Bekle' : 'Satin Al'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setPreviewItem(item)}
                                  className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.22em] text-white/70 transition hover:text-white"
                                >
                                  Onizle
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {activeItems.map((item) => {
              const ownedEntry = ownedByItemId.get(item.id);
              const isActive = Boolean(ownedEntry?.isActive);
              const isBusy = busyItemId === item.id;
              return (
                <div key={item.id} className="rounded-[1.25rem] border border-white/10 bg-white/[0.03] p-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/5">
                      {item.type === 'avatar_effect' ? (
                        <div className="h-14 w-14">
                          <div className={cn('avatar-shell', item.effectClass || AVATAR_EFFECT_OPTIONS[0].key)}>
                            <div className="avatar-img">
                              {user?.photoURL ? <img src={user.photoURL} alt={user.displayName} className="h-full w-full rounded-full object-cover" referrerPolicy="no-referrer" /> : <div className="h-full w-full rounded-full bg-black/30" />}
                            </div>
                          </div>
                        </div>
                      ) : item.type === 'nick_effect' ? (
                        <div className="flex items-center justify-center p-2 text-center pointer-events-none">
                          <div className={cn('text-[10px] uppercase nick', item.effectClass || NICK_EFFECT_OPTIONS[0].key)}>
                            {user?.displayName || 'Nick'}
                          </div>
                        </div>
                      ) : item.type === 'text_effect' ? (
                        <div className={cn('text-xs font-black line-clamp-1', item.effectClass || TEXT_EFFECT_OPTIONS[0].key)}>
                          {user?.displayName || 'Nick'}
                        </div>
                      ) : item.assetUrl ? (
                        <img src={resolveAssetUrl(item.assetUrl)} alt={item.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="text-[10px] font-black uppercase tracking-widest text-white/35">{item.type}</div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-orange-200">{item.price} coin</span>
                        {item.durationDays && !ownedEntry ? <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white/55">{item.durationDays} gun</span> : null}
                        {ownedEntry ? <span className={cn('rounded-full border border-white/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest', isActive ? 'bg-emerald-600 text-white' : 'bg-white/10 text-white/60')}>{formatRemainingTime(ownedEntry.expiresAt)}</span> : null}
                        {isActive ? <span className="rounded-full bg-emerald-600 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white">Aktif</span> : null}
                      </div>
                      <div className="mt-2 line-clamp-1 text-xs font-black uppercase tracking-[0.18em] text-white">{item.title}</div>
                      <div className="mt-1 line-clamp-2 text-[11px] leading-5 text-white/55">{item.description || 'Aciklama yok.'}</div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {isActive && ownedEntry ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void runInventoryAction(item.id, () => api.deactivateStoreItem(ownedEntry.id), 'Urun kaldirildi.')}
                            className="rounded-full bg-red-600 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.22em] text-white disabled:opacity-50"
                          >
                            {isBusy ? 'Bekle' : 'Kaldir'}
                          </button>
                        ) : ownedEntry ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void runInventoryAction(item.id, () => api.activateStoreItem(ownedEntry.id), 'Urun aktif edildi.')}
                            className="rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.22em] text-white disabled:opacity-50"
                          >
                            {isBusy ? 'Bekle' : 'Aktif Et'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setPreviewItem(item)}
                            className="rounded-full bg-orange-600 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.22em] text-white disabled:opacity-50"
                          >
                            {isBusy ? 'Bekle' : 'Satin Al'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            {!loading && activeItems.length === 0 && <div className="rounded-[1.25rem] border border-dashed border-white/10 bg-black/20 px-4 py-6 text-sm text-white/40">Bu sekmede urun yok.</div>}
          </div>
          )}
        </div>
      </section>


      <StorePreviewModal
        isOpen={!!previewItem}
        onClose={() => setPreviewItem(null)}
        item={previewItem}
        buyingId={busyItemId}
        onConfirm={async (pkg) => {
          if (!previewItem) return;
          const targetItem = previewItem;
          await runInventoryAction(targetItem.id, () => api.purchaseStoreItem(targetItem.id, pkg as any), 'Urun satin alindi ve hesabina uygulandi.');
          setPreviewItem(null);
        }}
      />

      <AnimatePresence>
        {durationModalItem && (
          <ItemDurationModal
            item={durationModalItem}
            onClose={() => setDurationModalItem(null)}
            onPurchase={async (item, pkg) => {
              await runInventoryAction(item.id, () => api.purchaseStoreItem(item.id, pkg), 'Urun satin alindi ve hesabina uygulandi.');
              setDurationModalItem(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function ItemDurationModal({ 
  item, 
  onClose, 
  onPurchase 
}: { 
  item: { id: string; type: string; label: string; weeklyPrice: number } | null; 
  onClose: () => void; 
  onPurchase: (item: any, pkg: any) => Promise<void> 
}) {
  const { confirm } = useConfirm();

  if (!item) return null;

  const packages = [
    { key: 'weekly', label: '1 Hafta', multi: 1 },
    { key: 'monthly', label: '1 Ay', multi: 4 },
    { key: '3month', label: '3 Ay', multi: 12 },
    { key: 'yearly', label: '1 Yil', multi: 45 },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[120] flex items-center justify-center p-4"
    >
      <div 
        onClick={onClose}
        className="absolute inset-0 bg-black/90 backdrop-blur-2xl"
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }} 
        animate={{ opacity: 1, scale: 1, y: 0 }} 
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-xl space-y-8 rounded-[3.5rem] border border-white/10 bg-zinc-900 shadow-2xl p-8 sm:p-12"
      >
        <button onClick={onClose} className="absolute right-8 top-8 text-white/40 hover:text-white transition-colors">
          <X size={28} />
        </button>
        
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-orange-600/10 text-orange-500 shadow-[0_0_40px_rgba(234,88,12,0.15)]">
            <Clock size={38} className="animate-pulse" />
          </div>
          <div className="space-y-1">
            <h2 className="text-4xl font-black uppercase italic tracking-tighter text-white">Süre Seçimi</h2>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-orange-500/80">{item.label}</p>
          </div>
          <p className="text-xs font-bold uppercase tracking-widest text-white/40 italic">Bu urun icin kullanim suresini belirleyin</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {packages.map((pkg) => (
            <button
              key={pkg.key}
              onClick={async () => {
                const cost = Math.floor(item.weeklyPrice * pkg.multi);
                const isConfirmed = await confirm(`${item.label} paketi için ${pkg.label} süreliğine ${cost} Coin karşılığında satın almak istediğinize emin misiniz?`);
                if (isConfirmed) {
                  void onPurchase(item, pkg.key);
                }
              }}
              className="group relative flex flex-col items-center gap-3 overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/5 p-8 transition-all hover:scale-[1.05] hover:border-orange-600/50 hover:bg-orange-600/10 hover:shadow-[0_20px_40px_rgba(0,0,0,0.3)]"
            >
              <div className="text-[11px] font-black uppercase tracking-[0.25em] text-white/40 group-hover:text-orange-400">{pkg.label}</div>
              <div className="flex items-baseline gap-1">
                <div className="text-3xl font-black italic text-white">{Math.floor(item.weeklyPrice * pkg.multi)}</div>
                <div className="text-[10px] font-black uppercase tracking-widest text-white/20 group-hover:text-white/40">Coin</div>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-1 translate-y-full bg-orange-600 transition-transform group-hover:translate-y-0" />
            </button>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}
