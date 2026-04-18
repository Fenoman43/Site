import React, { useEffect, useState, useMemo, useLayoutEffect, useCallback } from 'react';
import { X, Ban, Gift, Boxes, BookOpen, Layers, Image, MessageSquare, Crown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { UserProfile } from '../types';
import UserAvatar from './UserAvatar';
import { cn } from '../lib/utils';
import { toast } from 'sonner';
import { useSession } from '../lib/useSession';
import { formatDisplayRoles } from '../lib/roles';
import { resolveAssetUrl as resolveR2Asset } from '../lib/r2Client';
import { Palette, Sparkles, Sticker, Award } from 'lucide-react';
import { useConfirm } from './ConfirmContext';

const invIcons = {
  avatars: Palette,
  cover_static: Image,
  cover_gif: Image,
  nicks: Sparkles,
  texts: MessageSquare,
  chat: Sticker,
  badges: Award,
  premium: Crown
} as any;

export function openUserCard(uid: string) {
  window.dispatchEvent(new CustomEvent('open-user-card', { detail: { uid } }));
}

export function openUserCardWithEvent(uid: string, event: React.MouseEvent | React.TouchEvent | MouseEvent) {
  const target = event.currentTarget as HTMLElement;
  window.dispatchEvent(new CustomEvent('open-user-card', { detail: { uid, target } }));
}

export default function UserCardModal() {
  const { user: sessionUser, refresh: refreshSession } = useSession();
  const { confirm } = useConfirm();
  const [isOpen, setIsOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [worksCount, setWorksCount] = useState(0);
  
  // Dynamic Anchoring State
  const [triggerElement, setTriggerElement] = useState<HTMLElement | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number | string; maxWidth: number } | null>(null);
  
  const [isFollowing, setIsFollowing] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);

  /**
   * Repositions the modal based on the current position of the triggerElement.
   * This is called on scroll, resize, and initial open to ensure it stays "glued".
   */
  const syncPosition = useCallback(() => {
    if (!triggerElement || !isOpen) return;
    
    const rect = triggerElement.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const targetMaxWidth = 1000;
    const isMobile = viewportWidth < 640;
    
    const targetWidth = isMobile ? '92vw' : '75%';
    const actualWidthInPx = isMobile ? (viewportWidth * 0.92) : Math.min(viewportWidth * 0.75, targetMaxWidth);
    
    let targetLeft = rect.left + window.scrollX;
    
    // Boundary check so it doesn't go off context
    if (targetLeft + actualWidthInPx > viewportWidth + window.scrollX - 16) {
      targetLeft = Math.max(8 + window.scrollX, viewportWidth + window.scrollX - actualWidthInPx - 16);
    }
    
    setCoords({
      top: rect.bottom + window.scrollY + 12,
      left: targetLeft,
      width: targetWidth,
      maxWidth: targetMaxWidth
    });
  }, [triggerElement, isOpen]);

  useLayoutEffect(() => {
    if (isOpen) {
      syncPosition();
      window.addEventListener('scroll', syncPosition, { passive: true });
      window.addEventListener('resize', syncPosition);
      return () => {
        window.removeEventListener('scroll', syncPosition);
        window.removeEventListener('resize', syncPosition);
      };
    }
  }, [isOpen, syncPosition]);

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const customEvent = e as CustomEvent<{ uid: string, target?: HTMLElement }>;
      if (customEvent.detail?.uid) {
        setIsOpen(true);
        setTriggerElement(customEvent.detail.target || null);
        loadUser(customEvent.detail.uid);
      }
    };
    window.addEventListener('open-user-card', handleOpen);
    return () => window.removeEventListener('open-user-card', handleOpen);
  }, []);

  const loadUser = async (uid: string) => {
    setLoading(true);
    setCurrentUser(null);
    setWorksCount(0);
    setWorksCount(0);
    try {
      const [profileRes, seriesRes] = await Promise.all([
        api.getPublicProfile(uid),
        api.getSeries({ authorId: uid })
      ]);
      setCurrentUser(profileRes.user);
      setWorksCount(seriesRes.items?.length || 0);

      // Removed inventory load from here
    } catch (err: any) {
      toast.error(err.message || 'Kullanıcı bilgisi alınamadı.');
      setIsOpen(false);
    } finally {
      setLoading(false);
    }
  };

  // Removed internal inventory action handlers

  useEffect(() => {
    if (currentUser && sessionUser) {
       setIsBlocked(sessionUser.blockedUsers?.includes(currentUser.uid) || false);
       setIsFollowing(false); 
    }
  }, [currentUser, sessionUser]);

  const close = () => setIsOpen(false);

  const handleFollow = async () => {
    if (!currentUser || !sessionUser) return;
    const currentlyFollowing = isFollowing;
    setIsFollowing(!currentlyFollowing);
    try {
      if (currentlyFollowing) {
        await api.unfollowUser(currentUser.uid);
        toast.success(`${currentUser.displayName} takipten çıkarıldı.`);
      } else {
        await api.followUser(currentUser.uid);
        toast.success(`${currentUser.displayName} takip ediliyor.`);
      }
    } catch (err: any) {
      setIsFollowing(currentlyFollowing);
      toast.error('İşlem başarısız: ' + err.message);
    }
  };

  const handleBlock = async () => {
    if (!currentUser || !sessionUser) return;
    const currentlyBlocked = isBlocked;
    setIsBlocked(!currentlyBlocked);
    try {
      let resp;
      if (currentlyBlocked) {
        resp = await api.unblockUser(currentUser.uid);
        toast.success(`${currentUser.displayName} engeli kaldırıldı.`);
      } else {
        resp = await api.blockUser(currentUser.uid);
        toast.success(`${currentUser.displayName} engellendi.`);
      }
      if (resp && resp.success) refreshSession(); 
    } catch (err: any) {
      setIsBlocked(currentlyBlocked);
      toast.error('İşlem başarısız: ' + err.message);
    }
  };

  const handleGift = async () => {
    if (!currentUser || !sessionUser) return;
    const isConfirmed = await confirm(`${currentUser.displayName} adlı kullanıcıya destek olmak için 10 Puan göndermek istiyor musun?`);
    if (!isConfirmed) return;
    try {
      await api.sendGift(currentUser.uid, 'point_gift_10', 'point', 10);
      toast.success('Hediye gönderildi!');
    } catch (err: any) {
      toast.error('Hediye gönderilemedi: ' + err.message);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="absolute inset-x-0 top-0 z-[999] pointer-events-none">
      <div className="fixed inset-0 bg-transparent pointer-events-auto" onClick={close} />
      
      <div 
        style={coords ? {
          position: 'absolute',
          top: `${coords.top}px`,
          left: `${coords.left}px`,
          width: coords.width,
          maxWidth: `${coords.maxWidth}px`
        } : {
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '90vw',
          maxWidth: '540px'
        }}
        className="pointer-events-auto rounded-[2.5rem] border border-white/10 shadow-[0_45px_120px_rgba(0,0,0,0.95)] overflow-hidden animate-in fade-in zoom-in-95 duration-200 bg-[#0d0d0d]/40 backdrop-blur-3xl ring-1 ring-white/5 flex flex-col max-h-[90vh]"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-white/[0.03] to-transparent pointer-events-none" />
        
        <div className="flex-1 overflow-y-auto custom-scrollbar">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" />
          </div>
        ) : currentUser ? (
          <div className="relative flex flex-col w-full h-full">
            
            {/* Banner Cover - Optimized Height - No boxy overlays */}
            <div className="h-32 sm:h-44 w-full bg-black relative overflow-hidden group">
              {currentUser.activeProfileCover ? (
                <>
                  <div 
                    className="absolute inset-0 bg-cover bg-center transition-transform duration-1000 group-hover:scale-105"
                    style={{ backgroundImage: `url(${resolveR2Asset(currentUser.activeProfileCover)})` }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d] via-transparent to-black/20" />
                </>
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-[#1a1a1a] via-[#0d0d0d] to-[#0a0a0a]">
                  <div className="absolute inset-0 opacity-20 bg-[url('https://www.transparenttextures.com/patterns/dark-matter.png')]" />
                </div>
              )}
              
              <button 
                onClick={close}
                className="absolute right-4 top-4 rounded-xl bg-black/60 backdrop-blur-2xl p-2 border border-white/10 text-white/40 hover:bg-red-600 hover:text-white transition-all z-20 hover:rotate-90 active:scale-95"
              >
                <X size={18} />
              </button>
            </div>

            {/* Profile Header Block - Circular Clean Integration */}
            <div className="px-6 sm:px-10 pb-3 pt-0 -mt-16 sm:-mt-22 flex flex-col sm:flex-row relative z-10 gap-3 sm:gap-6 items-center sm:items-end">
               <div className="flex-shrink-0 drop-shadow-[0_15px_45px_rgba(0,0,0,1)] scale-90 sm:scale-100">
                  {/* Circular Ring only, ZERO boxy background */}
                  <UserAvatar 
                    src={currentUser.photoURL || undefined} 
                    size="xl" 
                    className="w-28 h-28 sm:w-36 sm:h-36 rounded-full object-cover ring-8 ring-[#0d0d0d]"
                    effectClass={currentUser.activeAvatarEffect || undefined} 
                  />
               </div>

               <div className="flex-1 min-w-0 pb-1.5 flex flex-col items-center sm:items-start text-center sm:text-left">
                   <h3 className="text-2xl sm:text-3xl font-black uppercase tracking-tight italic mb-1 drop-shadow-2xl">
                     <span className={cn(currentUser.activeNickEffect ? `nick-effect ${currentUser.activeNickEffect}` : 'text-white')}>
                       {currentUser.displayName}
                     </span>
                   </h3>
                  
                  <div className="flex flex-wrap gap-1 justify-center sm:justify-start">
                    {formatDisplayRoles(currentUser.roles).map((role) => (
                      <span key={role} className="rounded-lg bg-orange-600/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-orange-400 border border-orange-500/10 backdrop-blur-xl">
                        {role}
                      </span>
                    ))}
                    {currentUser.isBanned && (
                      <span className="rounded-lg bg-red-600/20 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-red-500 border border-red-500/20 backdrop-blur-xl">
                        BANLI
                      </span>
                    )}
                  </div>
               </div>
            </div>

            {/* Compact Footer Strip - Analytics Left, Actions Right */}
            <div className="px-6 sm:px-10 pb-4 pt-1 flex flex-col sm:flex-row items-center justify-between gap-4">
              
              {/* Analytics Group (Left) */}
              <div className="flex items-center gap-3 glass-analytics p-1 px-3 rounded-full bg-white/[0.03] border border-white/5 backdrop-blur-3xl shadow-inner">
                <div className="flex items-center gap-1.5 px-2 py-0.5 border-r border-white/5 group">
                  <span className="text-[7px] font-black uppercase tracking-widest text-white/40">Eser</span>
                  <span className="text-xs font-black text-white italic">{worksCount}</span>
                </div>
                <div className="flex items-center gap-1.5 px-2 py-0.5 border-r border-white/5 group">
                  <span className="text-[7px] font-black uppercase tracking-widest text-white/40">Seri</span>
                  <span className="text-xs font-black text-white italic">{currentUser.readSeriesCount || 0}</span>
                </div>
                <div className="flex items-center gap-1.5 px-2 py-0.5 group">
                  <span className="text-[7px] font-black uppercase tracking-widest text-white/40">Bölüm</span>
                  <span className="text-xs font-black text-white italic">{currentUser.readChaptersCount || 0}</span>
                </div>
              </div>

                {/* Actions Group (Right) */}
                {sessionUser && currentUser && (
                  <div className="flex flex-wrap gap-2 items-center justify-center sm:justify-end">
                    {String(sessionUser.uid) !== String(currentUser.uid) ? (
                      <>
                        <button 
                          onClick={handleFollow}
                          className={cn(
                            "flex items-center justify-center gap-2 rounded-xl px-4 py-1.5 text-[9px] font-black uppercase tracking-widest transition-all min-w-[100px]",
                            isFollowing ? "bg-white/10 text-white/70 hover:bg-white/20 border border-white/5" : "bg-orange-600 text-white hover:bg-orange-500 hover:scale-105 active:scale-95 shadow-md shadow-orange-900/20"
                          )}
                        >
                          {isFollowing ? 'Takipten Çık' : 'Takip Et'}
                        </button>
                        
                        <button 
                          onClick={handleGift}
                          className="flex items-center justify-center gap-2 rounded-xl bg-white/5 px-4 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/60 transition-all hover:bg-white/10 hover:scale-105 active:scale-95 border border-white/5"
                          title="Hediye Et"
                        >
                          <Gift size={12} className="text-orange-500" />
                        </button>
                      </>
                    ) : null}

                    <Link 
                      to={`/profile?userId=${currentUser.uid}`}
                      onClick={close}
                      className="flex items-center justify-center gap-2 rounded-xl bg-white/5 px-4 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/60 transition-all hover:bg-white/10 hover:scale-105 active:scale-95 border border-white/5"
                    >
                      Profil
                    </Link>

                    {String(sessionUser.uid) !== String(currentUser.uid) && (
                      <button 
                        onClick={handleBlock}
                        className="flex items-center justify-center gap-2 rounded-xl bg-red-900/10 px-3 py-1.5 text-red-500/40 transition-all hover:bg-red-600/20 hover:text-red-400 border border-transparent hover:border-red-500/20"
                        title={isBlocked ? "Engeli Aç" : "Engelle"}
                      >
                        <Ban size={12} />
                      </button>
                    )}
                  </div>
                )}

            </div>

            {/* Inventory Section Removed (Moved to FloatingBag) */}
          </div>
        ) : null}
        </div>
      </div>
    </div>
  );
}
