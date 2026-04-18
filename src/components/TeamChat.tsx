import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Pencil, Plus, Send, Trash2, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import type { TeamChatChannel, TeamChatMessage } from '../types';
import { useSession } from '../lib/useSession';
import { cn } from '../lib/utils';
import UserAvatar from './UserAvatar';

const TEAM_ROLES = new Set(['admin', 'uploader', 'yazar', 'çevirmen', 'editör', 'dizgici']);

const normalizeRoleKey = (value: unknown) => {
  const key = String(value || '').trim().normalize('NFC').toLocaleLowerCase('tr-TR');
  const skeleton = key
    .replace(/ã§/g, 'ç')
    .replace(/ã¼/g, 'ü')
    .replace(/ã¶/g, 'ö')
    .replace(/ã±/g, 'ı')
    .replace(/[?]/g, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');
  if (['cevirmen', 'evirmen'].includes(skeleton)) return 'çevirmen';
  if (['editor', 'ditor'].includes(skeleton)) return 'editör';
  if (['uye', 'ye'].includes(skeleton)) return 'üye';
  if (['kidemli', 'demli'].includes(skeleton)) return 'kıdemli';
  if (['buyukusta', 'uyukusta'].includes(skeleton)) return 'büyük usta';
  return key;
};

const isTeamUser = (roles: string[] = []) => roles.some((role) => TEAM_ROLES.has(normalizeRoleKey(role)));

export default function TeamChat() {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const [channels, setChannels] = useState<TeamChatChannel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState('');
  const [messages, setMessages] = useState<TeamChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const canUse = useMemo(() => isTeamUser(user?.roles || []), [user?.roles]);
  const isAdmin = useMemo(() => (user?.roles || []).some((role) => normalizeRoleKey(role) === 'admin'), [user?.roles]);

  useEffect(() => {
    if (!canUse || !open) return;
    api.getTeamChatChannels()
      .then((res) => {
        setChannels(res.items);
        setActiveChannelId((current) => current || res.items[0]?.id || '');
      })
      .catch((error) => toast.error(error instanceof Error ? error.message : 'Ekip sohbeti yuklenemedi.'));
  }, [canUse, open]);

  useEffect(() => {
    if (!canUse || !open || !activeChannelId) return;
    let cancelled = false;
    const load = () => {
      setLoading(true);
      api.getTeamChatMessages(activeChannelId)
        .then((res) => {
          if (!cancelled) setMessages(res.items);
        })
        .catch((error) => {
          if (!cancelled) toast.error(error instanceof Error ? error.message : 'Mesajlar yuklenemedi.');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    };
    load();
    const timer = window.setInterval(load, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeChannelId, canUse, open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, open, activeChannelId]);

  if (!canUse) return null;

  const activeChannel = channels.find((item) => item.id === activeChannelId);

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeChannelId || !draft.trim() || sending) return;
    setSending(true);
    try {
      const res = await api.createTeamChatMessage(activeChannelId, draft.trim());
      setMessages((current) => [...current, res.message]);
      setDraft('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Mesaj gonderilemedi.');
    } finally {
      setSending(false);
    }
  };

  const createChannel = async () => {
    const name = window.prompt('Yeni sohbet adi', 'Yeni Sohbet')?.trim();
    if (!name) return;
    try {
      const res = await api.createTeamChatChannel(name);
      setChannels((current) => [...current, res.channel]);
      setActiveChannelId(res.channel.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sohbet acilamadi.');
    }
  };

  const saveRename = async (id: string) => {
    if (!renameDraft.trim()) return;
    try {
      const res = await api.updateTeamChatChannel(id, renameDraft.trim());
      setChannels((current) => current.map((item) => (item.id === id ? res.channel : item)));
      setRenaming(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sohbet adi degistirilemedi.');
    }
  };

  const deleteChannel = async (channel: TeamChatChannel) => {
    const confirmed = window.confirm(`"${channel.name}" sekmesi silinsin mi?`);
    if (!confirmed) return;
    try {
      await api.deleteTeamChatChannel(channel.id);
      setChannels((current) => {
        const next = current.filter((item) => item.id !== channel.id);
        const fallbackId = next[0]?.id || '';
        setActiveChannelId((currentId) => (currentId === channel.id ? fallbackId : currentId));
        return next;
      });
      setMessages((current) => (activeChannelId === channel.id ? [] : current));
      toast.success('Sohbet sekmesi silindi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sohbet sekmesi silinemedi.');
    }
  };

  const deleteMessage = async (message: TeamChatMessage) => {
    if (!activeChannelId) return;
    const confirmed = window.confirm('Bu mesaj silinsin mi?');
    if (!confirmed) return;
    try {
      await api.deleteTeamChatMessage(activeChannelId, message.id);
      setMessages((current) => current.filter((item) => item.id !== message.id));
      toast.success('Mesaj silindi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Mesaj silinemedi.');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'fixed right-0 top-1/2 z-40 flex -translate-y-1/2 items-center gap-2 rounded-l-2xl border border-r-0 border-orange-500/25 bg-[#0b0b0b]/95 px-2 py-4 text-orange-300 shadow-2xl backdrop-blur-xl transition-transform hover:-translate-x-1 hover:bg-orange-600 hover:text-white',
          open && 'translate-x-full',
        )}
        title="Ekip Sohbeti"
      >
        <MessageSquare size={18} />
        <span className="vertical-rl text-[10px] font-black uppercase tracking-widest [writing-mode:vertical-rl]">Ekip</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[90] flex justify-end bg-black/30">
          <button type="button" className="absolute inset-0" onClick={() => setOpen(false)} />
          <aside className="relative z-10 flex h-full w-[min(94vw,28rem)] flex-col border-l border-white/10 bg-[#080808] shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 p-4">
              <div>
                <div className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-white">
                  <Users size={16} className="text-orange-400" />
                  Ekip Sohbeti
                </div>
                <div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/35">Sadece ekip uyeleri gorur</div>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-white/10 p-2 text-white/65 hover:text-white">
                <X size={16} />
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto border-b border-white/10 p-3 custom-scrollbar">
              {channels.map((channel) => (
                <div key={channel.id} className={cn('flex shrink-0 items-center gap-1 rounded-full border px-2 py-1.5', activeChannelId === channel.id ? 'border-orange-500/50 bg-orange-600/15' : 'border-white/10 bg-white/5')}>
                  {renaming === channel.id ? (
                    <input
                      value={renameDraft}
                      onChange={(event) => setRenameDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') void saveRename(channel.id);
                        if (event.key === 'Escape') setRenaming(null);
                      }}
                      className="w-28 bg-transparent text-[10px] font-black uppercase tracking-widest text-white outline-none"
                      autoFocus
                    />
                  ) : (
                    <button type="button" onClick={() => setActiveChannelId(channel.id)} className="text-[10px] font-black uppercase tracking-widest text-white/80">
                      {channel.name}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRenaming(channel.id);
                      setRenameDraft(channel.name);
                    }}
                    className="rounded-full p-1 text-white/35 hover:bg-white/10 hover:text-white"
                  >
                    <Pencil size={10} />
                  </button>
                  {!channel.isDefault && (
                    <button
                      type="button"
                      onClick={() => void deleteChannel(channel)}
                      className="rounded-full p-1 text-white/35 hover:bg-red-500/10 hover:text-red-300"
                      title="Sekmeyi sil"
                    >
                      <Trash2 size={10} />
                    </button>
                  )}
                </div>
              ))}
              <button type="button" onClick={createChannel} className="shrink-0 rounded-full border border-white/10 bg-white/5 p-2 text-white/60 hover:bg-white/10 hover:text-white">
                <Plus size={14} />
              </button>
            </div>

            <div ref={listRef} className="custom-scrollbar flex-1 space-y-3 overflow-y-auto p-4">
              {loading && messages.length === 0 ? <div className="py-12 text-center text-xs font-bold uppercase tracking-widest text-white/25">Yukleniyor</div> : null}
              {!loading && messages.length === 0 ? <div className="py-12 text-center text-xs font-bold uppercase tracking-widest text-white/25">Bu sohbette henuz mesaj yok.</div> : null}
              {messages.map((message) => (
                <div key={message.id} className={cn('flex gap-3', message.userId === user?.uid && 'flex-row-reverse')}>
                  <UserAvatar src={message.userPhoto} alt={message.userName} size="sm" effectClass={message.activeAvatarEffect || undefined} />
                  <div className={cn('max-w-[78%] rounded-2xl border px-3 py-2', message.userId === user?.uid ? 'border-orange-500/25 bg-orange-600/15 text-right' : 'border-white/10 bg-white/[0.04]')}>
                    <div className={cn('flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/40', message.userId === user?.uid ? 'justify-end' : 'justify-between')}>
                      <div className={cn('flex items-center gap-2', message.userId === user?.uid && 'order-2')}>
                        {(message.userId === user?.uid || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => void deleteMessage(message)}
                            className="rounded-full p-1 text-white/30 transition hover:bg-red-500/10 hover:text-red-300"
                            title="Mesaji sil"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                      <span className="truncate text-white/70">{message.userName}</span>
                      <span>{new Date(message.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-white/80">{message.content}</div>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleSend} className="border-t border-white/10 p-3">
              <div className="mb-2 truncate text-[10px] font-black uppercase tracking-widest text-white/35">{activeChannel?.name || 'Sohbet sec'}</div>
              <div className="flex gap-2">
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  rows={1}
                  maxLength={700}
                  placeholder="Ekibe mesaj yaz..."
                  className="custom-scrollbar max-h-28 min-h-11 flex-1 resize-none rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none focus:border-orange-500/50"
                />
                <button type="submit" disabled={sending || !draft.trim() || !activeChannelId} className="rounded-2xl bg-orange-600 px-4 text-white transition hover:bg-orange-500 disabled:opacity-40">
                  <Send size={16} />
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
