import { useState, useEffect, useRef, memo } from 'react';
import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Crown, AlertCircle, MoreVertical, Trash2, Hammer, Bell, Volume2, ChevronDown, MessageSquare, X, Quote } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/useSession';
import UserAvatar from './UserAvatar';
import type { GlobalChatMessage } from '../types';
import { cn } from '../lib/utils';
import { useConfirm } from './ConfirmContext';
import { formatDisplayRoles } from '../lib/roles';
import { openUserCardWithEvent } from './UserCardModal';
import EmojiStickerPicker from './EmojiStickerPicker';
import { renderTextWithCosmetics } from '../lib/textRenderer';
import TextEditorToolbar from './TextEditorToolbar';
const BAN_DURATIONS = [
  { days: 5/1440, label: '5 Dakika' },
  { days: 15/1440, label: '15 Dakika' },
  { days: 30/1440, label: '30 Dakika' },
  { days: 1/24, label: '1 Saat' },
  { days: 3/24, label: '3 Saat' },
  { days: 5/24, label: '5 Saat' },
  { days: 10/24, label: '10 Saat' },
  { days: 1, label: '1 Gün' },
  { days: 3, label: '3 Gün' },
  { days: 7, label: '7 Gün' }
];

const ChatMessageMemo = memo(({ msg, user, isPingingAll, activeMenu, setActiveMenu, deleteMessage, applyBan }: any) => {
  const pClass = isPingingAll ? 'bg-red-500/10 border border-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.2)]' : 'bg-white/5 border border-white/5';
  
  return (
    <motion.div
      id={`msg-${msg.id}`}
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className={`relative flex gap-4 p-2.5 rounded-2xl ${pClass} transition-colors hover:bg-white/10 group mb-3 shadow-sm`}
    >
      <div className="relative shrink-0 mt-1">
         <button type="button" onClick={(e) => openUserCardWithEvent(msg.userId, e)} className="transition-transform hover:scale-105">
           <UserAvatar 
             src={msg.userPhoto}
             alt={msg.userName}
             size="sm"
             effectClass={msg.activeAvatarEffect || undefined}
             tierSlug={msg.tierSlug}
           />
           {msg.isPremium && (
              <div className="absolute -bottom-1 -right-1 bg-amber-500 rounded-full p-0.5 border border-black shadow-[0_0_10px_rgba(245,158,11,0.5)] z-20">
                <Crown size={8} className="text-black" />
              </div>
           )}
         </button>
      </div>
      <div className="flex-1 min-w-0 relative">
         <div className="absolute top-0 right-0 flex flex-col items-end z-10">
            <span className="text-[10px] font-black text-white/30 tabular-nums">
              {new Date(msg.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
            </span>
            {user?.roles.includes('admin') && (
              <button 
                id={`menu-trigger-${msg.id}`}
                onClick={() => setActiveMenu(activeMenu === msg.id ? null : msg.id)}
                className="chat-menu-trigger p-1 hover:bg-white/10 rounded-lg transition-all text-white/10 hover:text-white"
              >
                 <MoreVertical size={14} />
              </button>
            )}
         </div>

         <div className="pr-10 pl-4">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`text-[13px] font-black uppercase tracking-tight nick truncate ${msg.activeNickEffect || 'text-white'}`}>
                <button type="button" onClick={(e) => openUserCardWithEvent(msg.userId, e)} className="hover:text-orange-400 transition-colors uppercase">{msg.userName}</button>
              </span>
              {formatDisplayRoles(msg.userRoles).map((role: string) => (
                <span key={role} className="rounded border border-orange-600/30 bg-orange-600/10 px-1 py-0 text-[7px] font-black uppercase text-orange-400">
                  {role}
                </span>
              ))}
            </div>
            
            <div className={`text-[13px] leading-tight whitespace-pre-wrap ${msg.activeTextEffect || 'text-white/80'}`}>
              {renderTextWithCosmetics(msg.content || '')}
            </div>
         </div>
      </div>
    </motion.div>
  );
});

export default function GlobalChat() {
  const { user } = useSession();
  const { confirm } = useConfirm();
  const [messages, setMessages] = useState<GlobalChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [activeSubMenu, setActiveSubMenu] = useState<boolean>(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; isAbove: boolean } | null>(null);
  const [tagNotifications, setTagNotifications] = useState<GlobalChatMessage[]>([]);
  const [siteSettings, setSiteSettings] = useState<any>(null);
  const siteSettingsRef = useRef<any>(null);
  const [randomQuote, setRandomQuote] = useState<string | null>(null);

  useEffect(() => {
    if (!activeMenu) {
      setMenuPos(null);
      return;
    }

    const updateMenuPos = () => {
      const trigger = document.getElementById(`menu-trigger-${activeMenu}`);
      if (!trigger) {
        setMenuPos(null);
        return;
      }
      
      const rect = trigger.getBoundingClientRect();
      if (rect.top === 0 && rect.bottom === 0) return;

      const menuWidth = 176;
      const menuHeight = 220;
      
      let left = rect.left - menuWidth + rect.width;
      if (left < 10) left = 10;
      if (left + menuWidth > window.innerWidth - 10) left = window.innerWidth - menuWidth - 10;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      
      // If we have significantly more space above than below, or space below is too small
      const showAbove = spaceBelow < menuHeight && spaceAbove > spaceBelow;

      setMenuPos({
        top: showAbove ? rect.top - 4 : rect.bottom + 4,
        left: left,
        isAbove: showAbove
      });
    };

    updateMenuPos();
    const timer = setTimeout(updateMenuPos, 10);
    
    window.addEventListener('resize', updateMenuPos);
    window.addEventListener('scroll', updateMenuPos, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateMenuPos);
      window.removeEventListener('scroll', updateMenuPos, true);
    };
  }, [activeMenu]);

  const scrollToBottom = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  };

  const scrollToMessage = (msgId: string) => {
     const element = document.getElementById(`msg-${msgId}`);
     if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        // remove notification
        setTagNotifications(prev => prev.filter(n => n.id !== msgId));
     }
  };

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px';
    }
  }, [inputValue]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (activeMenu) {
        const target = e.target as HTMLElement;
        if (!target.closest('.chat-menu-trigger') && !target.closest('.ChatMessageMemo-menu') && !target.closest('.EmojiStickerPicker-panel')) {
          setActiveMenu(null);
          setActiveSubMenu(false);
        }
      }
    };
    
    if (activeMenu) {
       const scrollY = window.scrollY;
       document.body.style.position = 'fixed';
       document.body.style.top = `-${scrollY}px`;
       document.body.style.left = '0';
       document.body.style.right = '0';
       document.body.style.overflowY = 'hidden';
       document.documentElement.style.overflow = 'hidden';
    } else {
       const scrollY = document.body.style.top;
       document.body.style.position = '';
       document.body.style.top = '';
       document.body.style.left = '';
       document.body.style.right = '';
       document.body.style.overflowY = '';
       document.documentElement.style.overflow = '';
       if (scrollY) {
         window.scrollTo(0, parseInt(scrollY || '0') * -1);
       }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.body.style.position = '';
      document.body.style.overflowY = '';
      document.documentElement.style.overflow = '';
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [activeMenu]);

  useEffect(() => {
    // Fetch initial config for announcement
    api.getSettings().then(res => {
        setSiteSettings(res.settings);
        siteSettingsRef.current = res.settings;
        if (res.settings?.systemConfig?.chatAnnouncement) {
          setAnnouncement(res.settings.systemConfig.chatAnnouncement);
        }
        if (res.settings?.quotes && res.settings.quotes.length > 0) {
          const quotes = res.settings.quotes;
          setRandomQuote(quotes[Math.floor(Math.random() * quotes.length)]);
        }
    }).catch(console.error);

    let lastFetch = 0;
    const loadMessages = () => {
      const now = Date.now();
      if (now - lastFetch < 3000) return; // Prevent over-polling
      lastFetch = now;

      fetch('/api/chat', { headers: { 'Accept': 'application/json' } })
        .then(res => res.json())
        .then(data => {
          if (data.messages) {
            const newMsgs = data.messages as GlobalChatMessage[];
            setMessages(prev => {
              // Scroll to bottom on initial empty load
              if (prev.length === 0 && newMsgs.length > 0) {
                setTimeout(scrollToBottom, 200);
              }

              // Only update if the last message is different
              if (prev.length > 0 && newMsgs.length > 0 && prev[prev.length - 1].id === newMsgs[newMsgs.length - 1].id && prev.length === newMsgs.length) {
                return prev;
              }

              if (user && prev.length > 0) {
                const myDisplayName = user.displayName;
                const actuallyNew = newMsgs.filter(m => !prev.some(old => old.id === m.id));
                const tagged = actuallyNew.filter(m => 
                   m.userName !== myDisplayName && 
                   ((m.content || '').includes(`@${myDisplayName}`) || (m.content || '').includes('@all'))
                );
                
                if (tagged.length > 0) {
                   setTagNotifications(current => [...current, ...tagged]);
                   const soundUrl = siteSettingsRef.current?.systemConfig?.chatSoundUrl || 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3';
                   const audio = new Audio(soundUrl);
                   (audio as any).dataset.siteAudioType = 'notification';
                   audio.volume = 0.5;
                   audio.loop = false;
                   audio.play().catch(() => {});
                   window.setTimeout(() => {
                     audio.pause();
                     audio.currentTime = 0;
                   }, 1800);
                }
              }
              return newMsgs;
            });
            setLoading(false);
          }
        })
        .catch((err) => {
          console.error('Chat yuklenemedi:', err);
          setLoading(false);
        });
    };

    loadMessages();
    const interval = setInterval(loadMessages, 5000);
    return () => clearInterval(interval);
  }, [user]);

  const insertAtCursor = (val: string) => {
    if (!textareaRef.current) {
       setInputValue(prev => prev + val);
       return;
    }
    const start = textareaRef.current.selectionStart;
    const end = textareaRef.current.selectionEnd;
    const text = inputValue;
    const before = text.substring(0, start);
    const after = text.substring(end, text.length);
    setInputValue(before + val + after);
    
    // Focus back and move cursor
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const newPos = start + val.length;
        textareaRef.current.setSelectionRange(newPos, newPos);
      }
    }, 0);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || !user || sending) return;

    setSending(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ content: inputValue })
      });
      const data = await res.json();
      if (data.error) {
        alert(data.error);
      } else {
        setInputValue('');
        setMessages(prev => [...prev, {
          id: data.id,
          userId: user.uid,
          userName: user.displayName || 'Kullanici',
          content: inputValue,
          createdAt: new Date().toISOString()
        } as GlobalChatMessage]);
        setTimeout(scrollToBottom, 100);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  const isAtAllTag = (content: string) => (content || '').includes('@all');

  const handleScroll = async () => {
    if (!scrollContainerRef.current || loadingMore || !hasMore || messages.length === 0) return;
    if (scrollContainerRef.current.scrollTop === 0) {
      setLoadingMore(true);
      try {
        const oldestMsg = messages[0];
        const res = await fetch(`/api/chat?before=${encodeURIComponent(oldestMsg.createdAt)}`, { headers: { 'Accept': 'application/json' } });
        const data = await res.json();
        if (data.messages && data.messages.length > 0) {
           const scrollHeightBefore = scrollContainerRef.current.scrollHeight;
           setMessages(prev => [...data.messages, ...prev]);
           setTimeout(() => {
             if (scrollContainerRef.current) {
               scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight - scrollHeightBefore;
             }
           }, 0);
        } else {
           setHasMore(false);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingMore(false);
      }
    }
  };

  const clearChat = async () => {
    const isConfirmed = await confirm({
      title: 'Sohbeti Temizle',
      body: 'Tüm sohbet geçmişini silmek istediğinize emin misiniz? BU İŞLEM GERİ ALINAMAZ!',
      tone: 'danger',
      confirmLabel: 'Temizle'
    });
    
    if (!isConfirmed) return;
    
    try {
      await fetch('/api/chat/clear', { method: 'POST' });
      setMessages([]);
    } catch (err) {
      console.error(err);
    }
  };

  const deleteMessage = async (id: string) => {
    const isConfirmed = await confirm({
      title: 'Mesajı Sil',
      body: 'Bu mesajı silmek istiyor musunuz?',
      tone: 'warning',
      confirmLabel: 'Sil'
    });
    
    if (!isConfirmed) return;
    
    try {
      await fetch('/api/chat/delete', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ id }) 
      });
      setMessages(prev => prev.filter(m => m.id !== id));
      setActiveMenu(null);
    } catch (err) {
      console.error(err);
    }
  };

  const applyBan = async (userId: string, targetName: string, type: 'chat' | 'comment' | 'review', days: number, reason?: string) => {
    const isConfirmed = await confirm({
      title: 'Kullanıcıyı Banla',
      body: `${targetName} isimli kullanıcı ${days} gün boyunca ${type === 'chat' ? 'sohbetten' : 'yorumlardan'} uzaklaştırılacak. Sebep: ${reason || 'Kural ihlali'}`,
      tone: 'danger',
      confirmLabel: 'Banla'
    });
    
    if (!isConfirmed) return;
    
    try {
      await fetch('/api/chat/ban', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ userId, type, days, reason }) 
      });
      setActiveMenu(null);
    } catch (err) {
      console.error('Ban error:', err);
      toast.error('Ban islemi sirasinda hata olustu.');
    }
  };

  const deleteMessageStable = useRef(deleteMessage);
  deleteMessageStable.current = deleteMessage;
  const applyBanStable = useRef(applyBan);
  applyBanStable.current = applyBan;
  const setActiveMenuStable = useRef(setActiveMenu);
  setActiveMenuStable.current = setActiveMenu;

  return (
      <div className="site-shell px-1 py-4 sm:px-0">
      <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-orange-500/50 to-transparent mb-4" />

      <div className="relative rounded-[2rem] border border-white/10 bg-black/40 backdrop-blur-3xl overflow-hidden flex flex-col h-[540px] shadow-2xl">
        {/* Glow Effects */}
        <div className="absolute top-[-50px] left-[-50px] w-64 h-64 rounded-full bg-cyan-600/20 blur-[80px] pointer-events-none" />
        <div className="absolute bottom-[-50px] right-[-50px] w-64 h-64 rounded-full bg-orange-600/20 blur-[80px] pointer-events-none" />

        <div className="relative z-10 flex flex-col pt-4">
          {tagNotifications.length > 0 && (
            <div className="flex items-center gap-2 bg-red-600/20 px-4 py-2 border-b border-red-500/10">
              <div className="flex items-center gap-1.5 animate-bounce">
                 <Bell size={12} className="text-red-500" />
                 <div className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
              </div>
              <div className="flex-1 flex gap-2 overflow-x-auto custom-scrollbar-hidden py-1">
                 {tagNotifications.map((notif, idx) => (
                    <button 
                      key={`${notif.id}-${idx}`} 
                      onClick={() => scrollToMessage(notif.id)}
                      className="shrink-0 flex items-center gap-2 bg-red-600/20 hover:bg-red-600/40 px-3 py-1 rounded-lg border border-red-500/20 transition-all active:scale-95"
                    >
                       <span className="text-[9px] font-black uppercase text-red-200">@{notif.userName}</span>
                       <span className="text-[9px] text-red-100/60 line-clamp-1 max-w-[100px]">{notif.content}</span>
                    </button>
                 ))}
              </div>
            </div>
          )}
        </div>

        {/* Messages Area */}
        <div 
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="global-chat-scroll-container flex-1 overflow-y-auto px-4 pt-4 pb-0 custom-scrollbar scroll-smooth"
        >
            {loading ? (
               <div className="flex h-full items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-600 border-t-transparent" /></div>
            ) : (
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                   <ChatMessageMemo 
                     key={msg.id} 
                     msg={msg} 
                     user={user} 
                     isPingingAll={isAtAllTag(msg.content)} 
                     activeMenu={activeMenu} 
                     setActiveMenu={setActiveMenuStable.current} 
                     deleteMessage={deleteMessageStable.current} 
                     applyBan={applyBanStable.current} 
                   />
                ))}
              </AnimatePresence>
            )}
            <div ref={messagesEndRef} className="h-1" />
          </div>

        {/* Input Area */}
        <div className="relative z-10 px-4 pb-3 pt-0 bg-white/[0.02] border-t border-white/5 backdrop-blur-md">
           {!user ? (
              <div className="text-center p-4 rounded-2xl bg-white/5 border border-white/10">
                  <p className="text-sm font-medium text-white/60 mb-2">Sohbete katilmak icin giris yapmalisiniz.</p>
                  <button 
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent('open-auth-modal', { detail: { mode: 'login' } }))}
                    className="inline-block px-4 py-1.5 bg-orange-600 rounded-lg text-xs font-bold uppercase text-white hover:bg-orange-700 transition"
                  >
                    Giris Yap
                  </button>
               </div>
           ) : (() => {
               const chatBanUntil = (user as any).chatBanUntil;
               const isChatBanned = chatBanUntil && new Date(chatBanUntil) > new Date();
               
               if (isChatBanned) {
                 return (
                   <div className="text-center p-4 rounded-3xl bg-red-950/20 border border-red-500/20 backdrop-blur-md max-w-2xl mx-auto">
                      <div className="flex flex-col items-center gap-1">
                        <Hammer className="text-red-500" size={20} />
                        <p className="text-xs font-black uppercase tracking-widest text-red-400">Sohbetten Uzaklastirildiniz</p>
                        <p className="text-[10px] text-white/40">Yasak bitişi: {new Date(chatBanUntil).toLocaleString('tr-TR')}</p>
                      </div>
                   </div>
                 );
               }

               return (
                 <form onSubmit={handleSend} className="flex gap-4 max-w-6xl mx-auto w-full items-end pb-1">
                   {/* Compact Input Side */}
                   <div className="flex-1 flex gap-3 rounded-2xl border border-white/10 bg-white/5 p-2 items-end transition-all focus-within:bg-white/[0.08] focus-within:border-white/20">
                     <UserAvatar src={user.photoURL || undefined} alt={user.displayName} size="sm" className="mb-0.5" />
                     <div className="flex-1 min-w-0">
                       <textarea 
                         ref={textareaRef}
                         value={inputValue}
                         onChange={e => setInputValue(e.target.value)}
                         onKeyDown={e => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleSend(e);
                            }
                         }}
                         placeholder="Sohbete katıl..."
                         className="w-full border-none bg-transparent px-1 py-1.5 text-sm text-white focus:outline-none focus:ring-0 resize-none min-h-[38px] max-h-[120px] custom-scrollbar overflow-y-auto"
                         rows={1}
                         maxLength={500}
                       />
                     </div>
                   </div>

                   {/* Actions Side */}
                   <div className="flex flex-col items-center gap-2 shrink-0 mb-1">
                      <div className="text-[9px] font-black uppercase tracking-widest text-white/30 tabular-nums">
                        {inputValue.length}/500
                      </div>
                      <div className="flex items-center gap-2">
                         <EmojiStickerPicker 
                           mode="emoji" 
                           onSelect={(val) => insertAtCursor(val)} 
                         />
                         <EmojiStickerPicker 
                           mode="gif" 
                           onSelect={(val, type) => {
                             if (type === 'sticker' || type === 'gif') {
                               insertAtCursor(`||${val}||`);
                             } else {
                               insertAtCursor(val);
                             }
                           }} 
                         />
                         
                         <button 
                           type="submit" 
                           disabled={!inputValue.trim() || sending}
                           className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white transition-all hover:bg-orange-700 hover:scale-105 active:scale-95 disabled:opacity-30 disabled:hover:scale-100 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(234,88,12,0.3)]"
                         >
                           {sending ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Send size={18} />}
                         </button>
                      </div>
                   </div>
                 </form>
               );
            })()}
        </div>
      {/* Unified Global Context Menu */}
      {activeMenu && menuPos && createPortal(
        (() => {
          const activeMsg = messages.find(m => m.id === activeMenu);
          if (!activeMsg || !menuPos) return null;
          return (
            <div 
              className="fixed z-[99999] w-44 bg-[#0d0d0d] border border-white/10 rounded-[1.25rem] shadow-[0_20px_50px_rgba(0,0,0,0.8)] p-1.5 animate-in fade-in zoom-in-95 duration-200 ChatMessageMemo-menu"
              style={{ 
                top: menuPos.top ?? 0, 
                left: menuPos.left ?? 0,
                transform: menuPos.isAbove ? 'translateY(-100%)' : 'none',
                opacity: 1,
                transformOrigin: menuPos.isAbove ? 'bottom right' : 'top right' 
              }}
            >
               <button onClick={() => deleteMessageStable.current(activeMsg.id)} className="w-full flex items-center gap-2 px-3 py-2 text-[10px] font-black uppercase text-rose-400 hover:bg-rose-500/10 rounded-xl transition">
                  <Trash2 size={12} /> Mesajı Sil
               </button>
               
               <div className="relative">
                  <button 
                    onClick={() => setActiveSubMenu(!activeSubMenu)}
                    className="w-full flex items-center justify-between px-3 py-2 text-[10px] font-black uppercase text-orange-400 hover:bg-orange-500/10 rounded-xl transition"
                  >
                     <div className="flex items-center gap-2"><Hammer size={12} /> Sohbet Banı</div>
                     <ChevronDown size={12} className={cn("transition-transform", activeSubMenu ? "rotate-0" : "-rotate-90")} />
                  </button>
                  {activeSubMenu && (
                    <div className={cn(
                       "absolute top-0 w-32 bg-[#0d0d0d] border border-white/10 rounded-xl p-1.5 shadow-2xl z-[10006] animate-in slide-in-from-right-1 fade-in duration-200",
                       menuPos && menuPos.left < 200 ? "left-full ml-1" : "right-full mr-1"
                    )}>
                        <div className="text-[8px] font-black uppercase text-white/20 px-2 py-1 mb-1 border-b border-white/5">Süre Seçin</div>
                        <div className="px-1.5 py-1 space-y-2">
                           <select 
                             className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-[10px] font-black uppercase text-white/70 outline-none focus:border-orange-600/50 transition-all [&>option]:bg-[#0d0d0d]"
                             id="chat-ban-reason"
                           >
                             <option value="Spam / Reklam">Spam / Reklam</option>
                             <option value="Hakaret / Nefret söylemi">Hakaret / Nefret söylemi</option>
                             <option value="Taciz / Zorbalık">Taciz / Zorbalık</option>
                             <option value="Uygunsuz içerik">Uygunsuz içerik</option>
                             <option value="Diğer">Diğer</option>
                           </select>
                           <select 
                             onChange={(e) => {
                               const days = Number(e.target.value);
                               const reasonInput = document.getElementById('chat-ban-reason') as HTMLSelectElement;
                               const reasonValue = reasonInput?.value || 'Kural ihlali';
                               if (days) applyBanStable.current(activeMsg.userId, activeMsg.userName, 'chat', days, reasonValue);
                               setActiveMenu(null);
                             }}
                             className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-[10px] font-black uppercase text-white/70 outline-none focus:border-orange-600/50 transition-all [&>option]:bg-[#0d0d0d]"
                           >
                             <option value="">Süre Seçin</option>
                             {BAN_DURATIONS.map((d: any) => (
                               <option key={d.label} value={d.days}>{d.label}</option>
                             ))}
                           </select>
                        </div>
                    </div>
                  )}
               </div>
            </div>
          );
        })(),
        document.body
      )}
      </div>
    </div>
  );
}
