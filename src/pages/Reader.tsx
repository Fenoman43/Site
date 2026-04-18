import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flag, Lock, Minus, Plus } from 'lucide-react';
import DOMPurify from 'dompurify';
import { toast } from 'sonner';
import type { Chapter, Series } from '../types';
import CommentSection from '../components/CommentSection';
import ReportModal from '../components/ReportModal';
import { api } from '../lib/api';
import { useSession } from '../lib/useSession';
import { cn } from '../lib/utils';
import { resolveAssetUrl } from '../lib/r2Client';

const CHAPTER_REACTION_OPTIONS = [
  { key: 'liked', emoji: '👍', label: 'Begendim' },
  { key: 'annoyed', emoji: '😡', label: 'Sinir Bozucu' },
  { key: 'excellent', emoji: '😂', label: 'Mukemmel' },
  { key: 'surprised', emoji: '😮', label: 'Sasirtici' },
  { key: 'calm', emoji: '😔', label: 'Sakin Olmaliyim' },
  { key: 'finished', emoji: '😞', label: 'Bolum Bitti' },
] as const;

const addGhostTokens = (html: string) => {
  return html.replace(/<p>/gi, () => {
    const junk = ["Mangarsiv.com'dan alinmistir", "b0t-err0r", "s1t3-kaz1ma-3ng3ll3m3"];
    const r = junk[Math.floor(Math.random() * junk.length)];
    return `<p><span class="opacity-0 absolute -z-10 text-[0px] select-none" style="pointer-events: none;">${r} </span>`;
  });
};

const sanitizeNovelHtml = (html: string) =>
  DOMPurify.sanitize(addGhostTokens(html || ''), {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 'code', 'pre', 'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'ul', 'ol', 'li', 'blockquote', 'h2', 'h3', 'span'],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'src', 'alt', 'title', 'colspan', 'rowspan', 'class', 'style'],
  });

export default function Reader() {
  const { seriesId, chapterId } = useParams<{ seriesId: string; chapterId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSession();
  const [series, setSeries] = useState<Series | null>(null);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [allChapters, setAllChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [fontSize, setFontSize] = useState(18);
  const [bgTheme, setBgTheme] = useState<'dark' | 'light' | 'sepia'>('dark');
  const [timeSpent, setTimeSpent] = useState(0);
  const [activeTimeSpent, setActiveTimeSpent] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [linearScrollProgress, setLinearScrollProgress] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [selectedReaction, setSelectedReaction] = useState<string | null>(null);
  const [reactionCounts, setReactionCounts] = useState<Record<string, number>>({});
  const [readValidationPopup, setReadValidationPopup] = useState<null | {
    minSeconds: number;
    durationSeconds: number;
    activeSeconds: number;
    maxScrollPercent: number;
    linearScrollPercent: number;
  }>(null);
  const timerRef = useRef<number | null>(null);
  const progressUpdatedRef = useRef(false);
  const lastScrollProgressRef = useRef(0);
  const lastScrollTimeRef = useRef(Date.now());

  useEffect(() => {
    timerRef.current = window.setInterval(() => {
      setTimeSpent((prev) => prev + 1);
      if (document.visibilityState === 'visible') {
        setActiveTimeSpent((prev) => prev + 1);
      }
    }, 1000);
    const handleScroll = () => {
      const winScroll = document.documentElement.scrollTop;
      const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const nextProgress = height > 0 ? (winScroll / height) * 100 : 0;
      setScrollProgress(nextProgress);
      
      const previousProgress = lastScrollProgressRef.current;
      const now = Date.now();
      const timeDiff = (now - lastScrollTimeRef.current) / 1000; // seconds
      
      if (nextProgress > previousProgress) {
        const progressDiff = nextProgress - previousProgress;
        const velocity = timeDiff > 0 ? progressDiff / timeDiff : 0; // % per second
        
        // If speed is less than 15% per second, it's a 'valid' read scroll
        // This stops fast flicking from counting
        if (velocity < 15) {
          setLinearScrollProgress((current) => Math.max(current, nextProgress));
        }
      }
      
      lastScrollProgressRef.current = Math.max(previousProgress, nextProgress);
      lastScrollTimeRef.current = now;
    };
    window.addEventListener('scroll', handleScroll);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    if (!seriesId || !chapterId) return;
    const load = async () => {
      setLoading(true);
      setTimeSpent(0);
      setActiveTimeSpent(0);
      setScrollProgress(0);
      setLinearScrollProgress(0);
      setIsFinished(false);
      lastScrollProgressRef.current = 0;
      progressUpdatedRef.current = false;
      try {
        const detail = await api.getSeriesDetail(seriesId);
        
        const decodeContentList = (items: Chapter[]) => items.map(c => ({
          ...c,
          content: c.content.map(txt => { try { return decodeURIComponent(atob(txt)); } catch { return txt; } })
        }));

        const decodedChapters = decodeContentList(detail.chapters);
        setSeries(detail.series);
        setAllChapters(decodedChapters);
        const currentChapter = decodedChapters.find((item) => item.id === chapterId) || null;
        setChapter(currentChapter);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [seriesId, chapterId]);

  useEffect(() => {
    if (!chapter || !series || chapter.isLocked) return;
    const minimumSeconds =
      series.type === 'manga'
        ? Math.max(40, chapter.content.length * 2)
        : Math.max(40, Math.ceil((chapter.content.join(' ').replace(/<[^>]*>/g, ' ').trim().split(/\s+/).filter(Boolean).length / 150) * 60));

    if (
      timeSpent >= minimumSeconds &&
      activeTimeSpent >= minimumSeconds &&
      scrollProgress >= 60 &&
      linearScrollProgress >= 60 &&
      !isFinished &&
      user &&
      seriesId &&
      chapterId &&
      !progressUpdatedRef.current
    ) {
      progressUpdatedRef.current = true;
      setIsFinished(true);
      api
        .saveHistory({
          seriesId,
          chapterId,
          chapterNumber: chapter.number || 0,
          finished: true,
          durationSeconds: timeSpent,
          activeSeconds: activeTimeSpent,
          maxScrollPercent: scrollProgress,
          linearScrollPercent: linearScrollProgress,
        })
        .then((response) => {
          if (response.counted) {
            toast.success('Bolum okundu olarak sayildi.');
            setReadValidationPopup({
              minSeconds: minimumSeconds,
              durationSeconds: timeSpent,
              activeSeconds: activeTimeSpent,
              maxScrollPercent: scrollProgress,
              linearScrollPercent: linearScrollProgress,
            });
            return;
          }
          if (response.reason) {
            toast.message(response.reason);
          }
        })
        .catch(console.error);
    }
  }, [activeTimeSpent, chapter, chapterId, isFinished, linearScrollProgress, scrollProgress, series, seriesId, timeSpent, user]);

  useEffect(() => {
    if (!location.hash || loading) return;
    const element = document.getElementById(location.hash.replace('#', ''));
    if (element) {
      window.requestAnimationFrame(() => {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [chapter?.id, loading, location.hash]);

  useEffect(() => {
    if (!chapterId) return;
    try {
      const raw = window.localStorage.getItem(`chapter-reactions:${chapterId}`);
      const parsed = raw ? JSON.parse(raw) as { selectedReaction: string | null; counts: Record<string, number> } : null;
      setSelectedReaction(parsed?.selectedReaction || null);
      setReactionCounts(parsed?.counts || {});
    } catch {
      setSelectedReaction(null);
      setReactionCounts({});
    }
  }, [chapterId]);

  useEffect(() => {
    if (!chapterId) return;
    window.localStorage.setItem(
      `chapter-reactions:${chapterId}`,
      JSON.stringify({ selectedReaction, counts: reactionCounts }),
    );
  }, [chapterId, reactionCounts, selectedReaction]);

  const currentIndex = allChapters.findIndex((item) => item.id === chapterId);
  const prevChapter = currentIndex > 0 ? allChapters[currentIndex - 1] : null;
  const nextChapter = currentIndex < allChapters.length - 1 ? allChapters[currentIndex + 1] : null;
  const totalReactionCount = Object.values(reactionCounts).reduce<number>((sum, value) => sum + Number(value || 0), 0);
  const handleReactionSelect = (reactionKey: string) => {
    setReactionCounts((current) => {
      const next = { ...current };
      if (selectedReaction === reactionKey) {
        next[reactionKey] = Math.max(0, Number(next[reactionKey] || 0) - 1);
        if (next[reactionKey] === 0) delete next[reactionKey];
        return next;
      }

      if (selectedReaction) {
        next[selectedReaction] = Math.max(0, Number(next[selectedReaction] || 0) - 1);
        if (next[selectedReaction] === 0) delete next[selectedReaction];
      }

      next[reactionKey] = Number(next[reactionKey] || 0) + 1;
      return next;
    });
    setSelectedReaction((current) => current === reactionKey ? null : reactionKey);
  };

  if (loading) return <div className="flex h-[60vh] items-center justify-center"><div className="h-12 w-12 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" /></div>;
  if (!series || !chapter) return <div className="py-20 text-center text-2xl font-black uppercase italic tracking-tighter">Bolum Bulunamadi</div>;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="fixed left-0 top-0 z-[60] h-1 w-full bg-white/5">
        <div className="h-full bg-orange-600 transition-all duration-300" style={{ width: `${scrollProgress}%` }} />
      </div>

      <header className="sticky top-20 z-40 flex items-center justify-between rounded-2xl border border-white/10 bg-black/90 p-6 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-4">
          <Link to={`/series/${series.id}`} className="rounded-full p-2 transition-colors hover:bg-white/10">
            <ChevronLeft size={24} />
          </Link>
          <div>
            <h1 className="line-clamp-1 text-xl font-black uppercase tracking-tighter italic">{series.title}</h1>
            <p className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Bolum {chapter.number}: {chapter.title || 'Isimsiz'}{chapter.isLocked ? ' • KILITLI' : ''}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {series.type === 'novel' && (
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-white/10 bg-white/5 p-1 px-2">
              <button title="Koyu Tema" onClick={() => setBgTheme('dark')} className={cn("h-4 w-4 rounded-full bg-[#111] transition-transform", bgTheme === 'dark' && "scale-125 ring-1 ring-orange-500")} />
              <button title="Acik Tema" onClick={() => setBgTheme('light')} className={cn("h-4 w-4 rounded-full bg-[#f4f4f4] transition-transform", bgTheme === 'light' && "scale-125 ring-1 ring-orange-500")} />
              <button title="Sepya Tema" onClick={() => setBgTheme('sepia')} className={cn("h-4 w-4 rounded-full bg-[#f4ecd8] transition-transform", bgTheme === 'sepia' && "scale-125 ring-1 ring-orange-500")} />
            </div>
          )}
          {series.type === 'novel' && (
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 p-1">
              <button onClick={() => setFontSize((size) => Math.max(12, size - 2))} className="rounded-full p-2 hover:bg-white/10"><Minus size={14} /></button>
              <span className="w-8 text-center text-[10px] font-bold">{fontSize}px</span>
              <button onClick={() => setFontSize((size) => Math.min(32, size + 2))} className="rounded-full p-2 hover:bg-white/10"><Plus size={14} /></button>
            </div>
          )}

          <div className="flex rounded-full border border-white/10 bg-white/5 p-1">
            <button disabled={!prevChapter} onClick={() => navigate(`/read/${series.id}/${prevChapter?.id}`)} className="rounded-full p-2 transition-all hover:bg-white/10 disabled:opacity-20">
              <ChevronLeft size={20} />
            </button>
            <button disabled={!nextChapter} onClick={() => navigate(`/read/${series.id}/${nextChapter?.id}`)} className="rounded-full p-2 transition-all hover:bg-white/10 disabled:opacity-20">
              <ChevronRight size={20} />
            </button>
          </div>
          <button onClick={() => setIsReportModalOpen(true)} className="rounded-full border border-white/10 bg-white/5 p-3 transition-all hover:border-red-500/20 hover:bg-red-500/10 hover:text-red-500" title="Hata Bildir">
            <Flag size={18} />
          </button>
        </div>
      </header>

      <div 
        className={cn('min-h-[80vh] overflow-hidden rounded-[2.5rem] border border-white/10 select-none', series.type === 'novel' ? 'p-12 md:p-20' : 'p-0', bgTheme === 'dark' && 'bg-white/5 text-white/90', bgTheme === 'light' && 'bg-[#fdfdfd] text-zinc-900', bgTheme === 'sepia' && 'bg-[#f4ecd8] text-[#5b4636]')}
        onContextMenu={(e) => e.preventDefault()}
        onCopy={(e) => { e.preventDefault(); toast.error("Kopyalama kapali!"); }}
        onDragStart={(e) => e.preventDefault()}
      >
        {series.type === 'manga' ? (
          <div className="flex flex-col items-center">
              {chapter.content.map((url, index) => {
                const resolvedUrl = resolveAssetUrl(url);
                return <img key={index} src={resolvedUrl || undefined} alt={`Sayfa ${index + 1}`} className="h-auto max-w-full select-none pointer-events-none" style={{ WebkitUserDrag: 'none' }} loading="lazy" decoding="async" referrerPolicy="no-referrer" />;
              })}
            </div>
        ) : chapter.isLocked ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 px-6 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-orange-600/15 text-orange-400">
              <Lock size={34} />
            </div>
            <div className="space-y-2">
              <div className="text-[10px] font-black uppercase tracking-[0.28em] text-orange-300">Kilitli Bolum</div>
              <div className="text-3xl font-black uppercase italic text-white">Bu bolum simdilik kapali</div>
              <div className="max-w-xl text-sm leading-7 text-white/55">Icerik daha sonra acilacak. Kilitli bolumlerde metin ya da gorsel yuklenmez.</div>
            </div>
          </div>
        ) : (
          <div className={cn("mx-auto max-w-3xl space-y-8 font-serif leading-relaxed [&_a]:text-orange-500 [&_a]:underline [&_img]:my-4 [&_img]:max-h-[28rem] [&_img]:rounded-2xl [&_img]:border [&_img]:border-black/10")} style={{ fontSize: `${fontSize}px` }}>
            <div dangerouslySetInnerHTML={{ __html: sanitizeNovelHtml(chapter.content.join('')) }} />
          </div>
        )}
      </div>

      <footer className="flex flex-col items-center gap-8 py-12">
        <div className="flex items-center gap-4">
          {prevChapter && (
            <button onClick={() => navigate(`/read/${series.id}/${prevChapter.id}`)} className="flex items-center gap-3 rounded-full border border-white/10 bg-white/5 px-8 py-4 text-sm font-bold transition-all hover:bg-white/10">
              <ChevronLeft size={20} />
              Onceki
            </button>
          )}
          {nextChapter ? (
            <button onClick={() => navigate(`/read/${series.id}/${nextChapter.id}`)} className="flex items-center gap-3 rounded-full bg-orange-600 px-12 py-4 text-sm font-bold text-white shadow-xl shadow-orange-600/20 transition-all hover:bg-orange-700">
              Sonraki Bolum
              <ChevronRight size={20} />
            </button>
          ) : (
            <Link to={`/series/${series.id}`} className="flex items-center gap-3 rounded-full bg-orange-600 px-12 py-4 text-sm font-bold text-white shadow-xl shadow-orange-600/20 transition-all hover:bg-orange-700">
              Seri Detayina Don
            </Link>
          )}
        </div>

        <div className="flex items-center gap-6 text-[10px] font-black uppercase tracking-widest text-white/30">
          <Link to={`/series/${series.id}`} className="transition-colors hover:text-white">Bilgiye Don</Link>
          <span className="h-1 w-1 rounded-full bg-white/20" />
          <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="transition-colors hover:text-white">Sayfa Basi</button>
        </div>
      </footer>

      {!chapter.isLocked && <section className="rounded-[2rem] border border-white/5 bg-white/[0.02] px-5 py-4">
        <div className="text-center">
          <div className="text-lg text-white/92">Bu icerige tepki ver</div>
          <div className="mt-1 text-[11px] text-white/45">{totalReactionCount} tepki</div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {CHAPTER_REACTION_OPTIONS.map((reaction) => (
            <button
              key={reaction.key}
              type="button"
              onClick={() => handleReactionSelect(reaction.key)}
              className={cn(
                'rounded-2xl border border-white/5 bg-white/[0.015] px-2.5 py-2.5 text-center transition-all hover:border-orange-500/20 hover:bg-white/[0.04]',
                selectedReaction === reaction.key && 'border-orange-500/30 bg-orange-500/8',
              )}
            >
              <div className="text-[2rem] leading-none opacity-75">{reaction.emoji}</div>
              <div className="mt-1.5 text-[13px] text-white/82">{reaction.label}</div>
              <div className="mt-1 text-lg font-light text-white/62">{reactionCounts[reaction.key] || 0}</div>
            </button>
          ))}
        </div>
      </section>}

      {!chapter.isLocked && <section className="border-t border-white/10 pt-12">
        <CommentSection seriesId={series.id} chapterId={chapter.id} seriesType={series.type} />
      </section>}

      <ReportModal isOpen={isReportModalOpen} onClose={() => setIsReportModalOpen(false)} targetId={chapter.id} targetType="chapter" seriesId={series.id} chapterId={chapter.id} />

      {readValidationPopup && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/75 p-3 sm:items-center sm:p-6">
          <button type="button" onClick={() => setReadValidationPopup(null)} className="absolute inset-0" />
          <div className="relative z-10 flex h-[72vh] w-[72vw] max-h-[72vh] max-w-[72vw] min-w-[min(92vw,22rem)] flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#0a0a0a] p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xl font-black uppercase italic text-white">Okundu</div>
                <div className="mt-1 text-[10px] font-black uppercase tracking-[0.24em] text-emerald-300">Gecici dogrulama popup</div>
              </div>
              <button type="button" onClick={() => setReadValidationPopup(null)} className="rounded-full bg-white/10 p-2 text-white/70">X</button>
            </div>
            <div className="grid flex-1 gap-3 overflow-y-auto sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[10px] font-black uppercase tracking-widest text-white/35">Min Sure</div>
                <div className="mt-2 text-2xl font-black text-white">{readValidationPopup.minSeconds}s</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[10px] font-black uppercase tracking-widest text-white/35">Toplam Sure</div>
                <div className="mt-2 text-2xl font-black text-white">{readValidationPopup.durationSeconds}s</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[10px] font-black uppercase tracking-widest text-white/35">Aktif Sekme Suresi</div>
                <div className="mt-2 text-2xl font-black text-white">{readValidationPopup.activeSeconds}s</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[10px] font-black uppercase tracking-widest text-white/35">Max Scroll</div>
                <div className="mt-2 text-2xl font-black text-white">{readValidationPopup.maxScrollPercent.toFixed(0)}%</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:col-span-2">
                <div className="text-[10px] font-black uppercase tracking-widest text-white/35">Lineer Scroll</div>
                <div className="mt-2 text-2xl font-black text-white">{readValidationPopup.linearScrollPercent.toFixed(0)}%</div>
                <div className="mt-3 text-sm leading-7 text-white/60">Kosullar: min sure, aktif sekme, %60 scroll, lineer ilerleme, 30 gun tek sayim.</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
