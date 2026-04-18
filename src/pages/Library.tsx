import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Clock, Heart, Layers3, LibraryBig, Sparkles, TimerReset } from 'lucide-react';
import { motion } from 'motion/react';
import type { Follow, ReadingHistory, Series } from '../types';
import { api } from '../lib/api';
import { useSession } from '../lib/useSession';
import { cn } from '../lib/utils';
import SeriesCard from '../components/SeriesCard';

export default function Library() {
  const { user } = useSession();
  const [following, setFollowing] = useState<(Series & { userStatus?: string })[]>([]);
  const [history, setHistory] = useState<(Series & { lastReadChapterId: string; lastReadChapterTitle: string; updatedAt: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'following' | 'history'>('following');

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      const [followsRes, historyRes] = await Promise.all([api.getMyFollows(), api.getMyHistory()]);
      const followSeries = await Promise.all(
        followsRes.items.map(async (follow: Follow) => {
          const detail = await api.getSeriesDetail(follow.seriesId);
          return { ...detail.series, userStatus: follow.status };
        }),
      );
      const historySeries = await Promise.all(
        historyRes.items.map(async (item: ReadingHistory) => {
          const detail = await api.getSeriesDetail(item.seriesId);
          const chapter = detail.chapters.find((entry) => entry.id === item.chapterId);
          return {
            ...detail.series,
            lastReadChapterId: item.chapterId,
            lastReadChapterTitle: chapter?.title || `Bolum ${chapter?.number || item.chapterNumber}`,
            updatedAt: item.updatedAt,
          };
        }),
      );
      setFollowing(followSeries);
      setHistory(historySeries);
      setLoading(false);
    };
    void load();
  }, [user]);

  const totalFollowing = useMemo(() => following.length, [following]);
  const totalHistory = useMemo(() => history.length, [history]);
  const novelFollowing = useMemo(() => following.filter((item) => item.type === 'novel').length, [following]);
  const mangaFollowing = useMemo(() => following.filter((item) => item.type === 'manga').length, [following]);

  if (!user) return null;

  const STATUS_MAP = {
    reading: { label: 'OKUYORUM', color: 'bg-green-600' },
    completed: { label: 'BITIRDIM', color: 'bg-blue-600' },
    'on-hold': { label: 'BEKLEMEDE', color: 'bg-yellow-600' },
    dropped: { label: 'BIRAKTIM', color: 'bg-red-600' },
    'plan-to-read': { label: 'PLANLIYORUM', color: 'bg-zinc-600' },
  } as const;

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(249,115,22,0.14),transparent_36%),#0b0b0b] p-4 sm:p-6 lg:p-8">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.7fr)]">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.32em] text-orange-300">Personal Library</div>
            <h1 className="mt-2 text-3xl font-black uppercase italic tracking-tighter sm:text-4xl">Kutuphane</h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-white/55">Takip ettigin serileri ve son okudugun bolumleri daha detayli gor.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={() => setActiveTab('following')} className={cn('rounded-full px-5 py-3 text-[11px] font-black uppercase tracking-widest', activeTab === 'following' ? 'bg-orange-600 text-white' : 'bg-white/10 text-white/60')}>
                <Heart size={14} className="mr-2 inline" />Kutuphane
              </button>
              <button type="button" onClick={() => setActiveTab('history')} className={cn('rounded-full px-5 py-3 text-[11px] font-black uppercase tracking-widest', activeTab === 'history' ? 'bg-orange-600 text-white' : 'bg-white/10 text-white/60')}>
                <Clock size={14} className="mr-2 inline" />Gecmis
              </button>
            </div>
          </div>
          <div className="stats-grid">
            <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4"><div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/35"><LibraryBig size={14} className="text-orange-400" />Takip</div><div className="mt-2 text-2xl font-black tracking-tighter">{totalFollowing}</div></div>
            <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4"><div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/35"><TimerReset size={14} className="text-orange-400" />Gecmis</div><div className="mt-2 text-2xl font-black tracking-tighter">{totalHistory}</div></div>
            <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4"><div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/35"><BookOpen size={14} className="text-orange-400" />Novel</div><div className="mt-2 text-2xl font-black tracking-tighter">{novelFollowing}</div></div>
            <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4"><div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/35"><Layers3 size={14} className="text-orange-400" />Manga</div><div className="mt-2 text-2xl font-black tracking-tighter">{mangaFollowing}</div></div>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="flex h-40 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-600 border-t-transparent" /></div>
      ) : (
        <>
          {activeTab === 'following' && (
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-white/70"><Sparkles size={15} className="text-orange-400" />Takip Ettiklerim</div>
              <div className="catalog-grid">
                {following.length > 0 ? following.map((series) => (
                  <SeriesCard key={series.id} series={series} />
                )) : <div className="col-span-full rounded-3xl border border-dashed border-white/10 bg-white/5 py-20 text-center"><p className="font-bold uppercase tracking-widest text-white/30">Kutuphane bos.</p></div>}
              </div>
            </section>
          )}

          {activeTab === 'history' && (
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-white/70"><Clock size={15} className="text-orange-400" />Okuma Gecmisi</div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {history.length > 0 ? history.map((series, index) => {
                  const isManga = series.type === 'manga';
                  const borderColor = isManga ? 'border-red-600' : 'border-cyan-400';
                  const glowShadow = isManga ? 'shadow-[0_0_20px_rgba(220,38,38,0.15)]' : 'shadow-[0_0_20px_rgba(6,182,212,0.15)]';
                  const chapterAccent = isManga ? 'bg-red-950/40 text-red-400' : 'bg-cyan-950/40 text-cyan-400';
                  return (
                  <motion.div key={`${series.id}-${index}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }} className={cn('group overflow-hidden rounded-xl bg-[#0a0a0a] border-l-[3px] md:border-l-4 transition-all hover:brightness-110', borderColor, glowShadow)}>
                    <div className="grid grid-cols-[100px_minmax(0,1fr)] md:grid-cols-[120px_minmax(0,1fr)]">
                      <Link to={`/series/${series.id}`} className="block overflow-hidden bg-black/30">
                        {series.coverURL ? <img src={series.coverURL} alt={series.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center text-[10px] font-black uppercase tracking-widest text-white/25">Kapak</div>}
                      </Link>
                      <div className="space-y-3 p-3 md:p-4 bg-gradient-to-r from-[#0a0a0a] to-[#050505]">
                        <Link to={`/series/${series.id}`} className="block text-sm md:text-base font-black uppercase italic text-white hover:text-white/70 line-clamp-2">{series.title}</Link>
                        <div className={cn('rounded-xl px-3 py-1.5 text-[10px] font-black uppercase tracking-widest', chapterAccent)}>{series.lastReadChapterTitle}</div>
                        <div className="text-[9px] font-black uppercase tracking-widest text-white/35">{new Date(series.updatedAt).toLocaleString('tr-TR')}</div>
                      </div>
                    </div>
                  </motion.div>);
                }) : <div className="col-span-full rounded-3xl border border-dashed border-white/10 bg-white/5 py-20 text-center"><p className="font-bold uppercase tracking-widest text-white/30">Gecmis bos.</p></div>}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
