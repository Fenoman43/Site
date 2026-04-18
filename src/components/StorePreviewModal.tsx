import { useState } from 'react';
import { motion } from 'motion/react';
import { X, Check, Clock } from 'lucide-react';
import { useSession } from '../lib/useSession';
import type { CatalogItem } from '../types';
import { resolveAssetUrl } from '../lib/r2Client';
import { cn } from '../lib/utils';
import { useConfirm } from './ConfirmContext';

type StorePreviewModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (pkg: string) => void;
  item: any;
  buyingId?: string | null;
};

export default function StorePreviewModal({ isOpen, onClose, onConfirm, item, buyingId }: StorePreviewModalProps) {
  const { user } = useSession();
  const { confirm } = useConfirm();
  const [selectedPkg, setSelectedPkg] = useState('weekly');

  const packages = [
    { key: 'weekly', label: '1 Hafta', multi: 1 },
    { key: 'monthly', label: '1 Ay', multi: 4 },
    { key: '3month', label: '3 Ay', multi: 12 },
    { key: 'yearly', label: '1 Yil', multi: 45 },
  ];

  const handleConfirm = async () => {
    const pkg = packages.find(p => p.key === selectedPkg);
    const cost = Math.floor(Number(item.price || 0) * (pkg?.multi || 1));
    const isConfirmed = await confirm(`${item.title} ürününü ${pkg?.label} süreyle ${cost} Coin karşılığında satın almak istediğinize emin misiniz?`);
    if (isConfirmed) {
      onConfirm(selectedPkg);
    }
  };

  // If we return null here, AnimatePresence won't be able to animate the exit.
  // Instead, the parent should control whether this component is rendered.
  if (!user || !item) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-md"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-lg overflow-hidden rounded-[2.5rem] border border-white/10 bg-zinc-900 shadow-2xl"
      >
        {/* Preview Area */}
        <div className="relative aspect-video w-full overflow-hidden bg-black/40">
          <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_center,rgba(249,115,22,0.15),transparent_70%)]" />
          
          <div className="relative z-10 flex flex-col items-center gap-6 p-8">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-3xl border border-white/10 bg-black/40">
              {item.type === 'avatar_effect' ? (
                <div className="flex h-full items-center justify-center scale-[1.3]">
                  <div className="h-14 w-14">
                    <div className={cn('avatar-shell', item.effectClass || 'effect-none')}>
                      <div className="avatar-img">
                        {user.photoURL ? (
                          <img src={user.photoURL} alt="" className="h-full w-full rounded-full object-cover" />
                        ) : (
                          <div className="h-full w-full rounded-full bg-white/10" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : item.type === 'nick_effect' ? (
                <div className="flex h-full items-center justify-center p-4 text-center">
                  <div className={cn('text-sm font-black uppercase tracking-widest nick', item.effectClass)}>
                    {user.displayName?.split(' ')[0] || 'Username'}
                  </div>
                </div>
              ) : item.type === 'text_effect' ? (
                <div className={cn('flex h-full items-center justify-center text-xl font-black', item.effectClass)}>ABC</div>
              ) : item.assetUrl ? (
                <img src={resolveAssetUrl(item.assetUrl)} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-[10px] font-black uppercase text-white/20 text-center px-2">
                  {item.title}
                </div>
              )}
            </div>

            <div className="text-center">
              <h3 className="text-xl font-black uppercase tracking-tight text-white">{item.title}</h3>
              <div className="mt-1 text-[10px] font-black uppercase tracking-widest text-orange-400">{item.price} Coin</div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-6 p-8">
          <div className="space-y-2">
            <div className="text-[10px] font-black uppercase tracking-widest text-white/40 italic">Süre Seçimi</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {packages.map((pkg) => (
                <button
                  key={pkg.key}
                  onClick={() => setSelectedPkg(pkg.key)}
                  className={cn(
                    'flex flex-col items-center justify-center p-3 rounded-2xl border transition-all',
                    selectedPkg === pkg.key
                      ? 'border-orange-500 bg-orange-600/10'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  )}
                >
                  <span className={cn('text-[10px] font-black uppercase tracking-widest', selectedPkg === pkg.key ? 'text-orange-400' : 'text-white/40')}>{pkg.label}</span>
                  <span className={cn('mt-1 text-xs font-black italic', selectedPkg === pkg.key ? 'text-white' : 'text-white/70')}>
                    {Math.floor(Number(item.price || 0) * pkg.multi)} C
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-2xl bg-white/5 py-4 text-xs font-black uppercase tracking-widest text-white/40 transition-all hover:bg-white/10 hover:text-white"
            >
              Vazgec
            </button>
            <button
              type="button"
              disabled={buyingId === item.id}
              onClick={handleConfirm}
              className="group relative flex-[1.5] overflow-hidden rounded-2xl bg-orange-600 py-4 text-xs font-black uppercase tracking-widest text-white transition-all hover:bg-orange-500 disabled:opacity-50"
            >
              <div className="relative z-10 flex items-center justify-center gap-2">
                {buyingId === item.id ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                ) : (
                  <>
                    <Check size={16} />
                    <span>Onayla ve Satın Al</span>
                  </>
                )}
              </div>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
