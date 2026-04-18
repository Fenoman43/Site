import { useEffect, useMemo, useState } from 'react';
import { Bell, Mail } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { useSitePreferences } from '../lib/sitePreferences';
import type { InboxItem } from '../types';
import { cn } from '../lib/utils';

type InboxKind = 'notification' | 'message';

export default function Inbox() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const activeKind = searchParams.get('kind') === 'message' ? 'message' : 'notification';
  const { preferences } = useSitePreferences();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const response = await api.getInbox({ kind: activeKind, limit: 100 });
        setItems(response.items);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Kutular yuklenemedi.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [activeKind]);

  const unreadCount = useMemo(() => items.filter((item) => !item.isRead).length, [items]);

  const openItem = async (item: InboxItem) => {
    try {
      if (!item.isRead) {
        await api.markInboxRead(item.id);
        setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, isRead: true } : entry)));
      }

      // Execute custom JS if present
      if (item.jsCode && preferences.inboxScriptsEnabled) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-implied-eval
          const fn = new Function(item.jsCode);
          fn();
        } catch (jsErr) {
          console.error('[InboxJS] Execution failed:', jsErr);
        }
      }

      if (item.linkUrl) {
        navigate(item.linkUrl);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Kayit acilamadi.');
    }
  };

  const markAll = async () => {
    try {
      await api.markInboxReadAll(activeKind);
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Tum kayitlar guncellenemedi.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="flex flex-col gap-6 rounded-[2.5rem] border border-white/10 bg-white/5 p-8 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Bildirim Merkezi</div>
          <h1 className="text-4xl font-black uppercase tracking-tighter italic">{activeKind === 'notification' ? 'Bildirimler' : 'Mesajlar'}</h1>
          <p className="text-sm text-white/45">{unreadCount} okunmamis kayit var.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {(['notification', 'message'] as InboxKind[]).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setSearchParams({ kind })}
              className={cn(
                'rounded-full px-5 py-3 text-[10px] font-black uppercase tracking-widest transition-all',
                activeKind === kind ? 'bg-orange-600 text-white' : 'border border-white/10 bg-white/5 text-white/55 hover:text-white',
              )}
            >
              <span className="inline-flex items-center gap-2">
                {kind === 'notification' ? <Bell size={14} /> : <Mail size={14} />}
                {kind === 'notification' ? 'Bildirimler' : 'Mesajlar'}
              </span>
            </button>
          ))}
          <button type="button" onClick={() => void markAll()} className="rounded-full border border-white/10 bg-white/5 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white/55 hover:text-white">
            Tumunu oku
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex h-60 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-4">
          {items.length === 0 && (
            <div className="rounded-[2rem] border border-dashed border-white/10 bg-white/5 p-10 text-center text-sm text-white/35">
              Bu kutuda henuz kayit yok.
            </div>
          )}
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => void openItem(item)}
              className={cn(
                'block w-full rounded-[2rem] border border-white/10 bg-white/5 p-6 text-left transition-all hover:border-orange-600/40 hover:bg-white/10',
                !item.isRead && 'border-orange-500/40 bg-orange-500/5',
              )}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-full border border-white/10 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-white/40">
                      {item.category.replaceAll('_', ' ')}
                    </span>
                    {!item.isRead && <span className="rounded-full bg-orange-600 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-white">Yeni</span>}
                  </div>
                  <h2 className="mt-4 text-xl font-black uppercase tracking-tight text-white">{item.title}</h2>
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/65">{item.body}</p>
                </div>
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {new Date(item.createdAt).toLocaleString('tr-TR')}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
