import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, ChevronDown, ChevronUp, CircleHelp, Clock, Eye, Flag, Heart, List, Lock, MessageSquare, Play, Send, Share2, Star, ThumbsDown, ThumbsUp, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import type { Chapter, Follow, ReadingHistory, Review, Series, UserReadingStatus } from '../types';
import { api } from '../lib/api';
import { cn } from '../lib/utils';
import { resolveAssetUrl } from '../lib/r2Client';
import { useSession } from '../lib/useSession';
import { AGE_RATING_HELPERS, AGE_RATING_LABELS, normalizeAgeRating } from '../lib/contentRatings';
import ReportModal from '../components/ReportModal';
import UserAvatar from '../components/UserAvatar';

const REVIEW_FIELDS = [
  { key: 'storyRating', label: 'Hikaye', helper: 'Kurgunun akiciligi, tempo ve genel olay orgusunun gucu.' },
  { key: 'characterRating', label: 'Karakter & karakter gelisimi', helper: 'Karakterlerin derinligi, tutarliligi ve zamanla gecirdigi degisim.' },
  { key: 'worldRating', label: 'Evren', helper: 'Evrenin kurallari, atmosferi ve arka planin ne kadar inandirici oldugu.' },
  { key: 'languageRating', label: 'Anlatim & Ceviri', helper: 'Metnin okunabilirligi, anlatim kalitesi ve ceviri akiciligi.' },
] as const;

type ReviewFieldKey = (typeof REVIEW_FIELDS)[number]['key'];
const calculateReviewAverage = (scores: Record<ReviewFieldKey, number>) =>
  Number(
    (
      Object.values(scores).reduce<number>((sum, value) => sum + Number(value || 0), 0) / REVIEW_FIELDS.length
    ).toFixed(2),
  );
const buildReviewScores = (review?: Partial<Review> | null): Record<ReviewFieldKey, number> => ({
  storyRating: Number(review?.storyRating || 0),
  characterRating: Number(review?.characterRating || 0),
  worldRating: Number(review?.worldRating || 0),
  languageRating: Number(review?.languageRating || 0),
});
const getReviewFieldValue = (review: Partial<Review> | null | undefined, field: ReviewFieldKey) => {
  const value = Number(review?.[field] || 0);
  if (value > 0) return value;
  return Number(review?.rating || 0);
};
const hasDetailedReviewBreakdown = (review: Partial<Review> | null | undefined) =>
  REVIEW_FIELDS.every((field) => {
    const value = Number(review?.[field.key] || 0);
    return value > 0 && value <= 5;
  });

const STATUS_MAP: Record<UserReadingStatus, { label: string; color: string }> = {
  reading: { label: 'Okuyorum', color: 'bg-green-500' },
  completed: { label: 'Bitirdim', color: 'bg-blue-500' },
  'on-hold': { label: 'Beklemede', color: 'bg-yellow-500' },
  dropped: { label: 'Biraktim', color: 'bg-red-500' },
  'plan-to-read': { label: 'Planliyorum', color: 'bg-purple-500' },
};

const AGE_RATING_COLORS: Record<string, string> = {
  general: 'text-green-500 border-green-500/20 bg-green-500/5',
  guided_13: 'text-yellow-500 border-yellow-500/20 bg-yellow-500/5',
  adult_18: 'text-red-500 border-red-500/20 bg-red-500/5',
};
const CONTENT_WARNING_HELPER = 'Seri acilisinda yetiskin icerik onayi ister.';

export default function SeriesDetail() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, follows, toggleFollow } = useSession();
  const [series, setSeries] = useState<Series | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [readChapterIds, setReadChapterIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [expandedReviewIds, setExpandedReviewIds] = useState<string[]>([]);
  const [reviewScores, setReviewScores] = useState<Record<ReviewFieldKey, number>>({
    storyRating: 0,
    characterRating: 0,
    worldRating: 0,
    languageRating: 0,
  });
  const [comment, setComment] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [reviewPreviewOpen, setReviewPreviewOpen] = useState(false);
  const [reviewReportTarget, setReviewReportTarget] = useState<Review | null>(null);
  const [highlightedChapterId, setHighlightedChapterId] = useState<string | null>(null);
  const [adultAccepted, setAdultAccepted] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [chaptersSort, setChaptersSort] = useState<'asc' | 'desc'>('asc');

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      setLoading(true);
      try {
        const [detailRes, followsRes, historyRes] = await Promise.all([
          api.getSeriesDetail(id),
          user ? api.getMyFollows() : Promise.resolve({ items: [] as Follow[] }),
          user ? api.getMyHistory() : Promise.resolve({ items: [] as ReadingHistory[] }),
        ]);
        setSeries(detailRes.series);
        setChapters(detailRes.chapters);
        setReviews(detailRes.reviews);

        if (user) {
          setReadChapterIds(historyRes.items.filter((item) => item.seriesId === id && item.finished).map((item) => item.chapterId));
          const ownReview = detailRes.reviews.find((item) => item.userId === user.uid);
          if (ownReview) {
            setReviewScores(buildReviewScores(ownReview));
            setComment(ownReview.comment);
          }
        } else {
          setReadChapterIds([]);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [id, user]);

  useEffect(() => {
    const chapterId = searchParams.get('chapter');
    if (!chapterId || !chapters.some((item) => item.id === chapterId)) return;
    setHighlightedChapterId(chapterId);
    const timer = window.setTimeout(() => {
      setHighlightedChapterId(null);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('chapter');
      setSearchParams(nextParams, { replace: true });
    }, 3500);
    window.requestAnimationFrame(() => {
      const element = document.getElementById(`chapter-${chapterId}`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    return () => window.clearTimeout(timer);
  }, [chapters, searchParams, setSearchParams]);

  useEffect(() => {
    if (!(series?.adultContent || normalizeAgeRating(series?.ageRating) === 'adult_18')) {
      setAdultAccepted(true);
      return;
    }
    const storageKey = `adult-series:${series.id}`;
    setAdultAccepted(window.sessionStorage.getItem(storageKey) === 'accepted');
  }, [series?.adultContent, series?.id]);

  const handleFollow = async (status: UserReadingStatus = 'reading') => {
    if (!user || !id) {
      toast.error('Takip etmek icin giris yapmalisin.');
      return;
    }
    try {
      await toggleFollow(id, status);
      setShowStatusMenu(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Takip guncellenemedi.');
    }
  };

  const handleSubmitReview = async () => {
    if (!user || !series || !id) return;
    if (Object.values(reviewScores).some((value) => value === 0)) return toast.error('Lutfen tum kriterler icin yildiz sec.');
    if (comment.length < 30) return toast.error('Yorum en az 30 karakter olmali.');
    if (!confirmed) return toast.error('Onay kutusunu isaretle.');

    try {
      const response = await api.saveReview(id, {
        rating: calculateReviewAverage(reviewScores),
        storyRating: reviewScores.storyRating,
        characterRating: reviewScores.characterRating,
        worldRating: reviewScores.worldRating,
        languageRating: reviewScores.languageRating,
        comment,
      });
      const own = response.review;
      setReviews((prev) => [own, ...prev.filter((item) => item.userId !== own.userId)]);
      setSeries((prev) => (prev ? { ...prev, starCount: response.starCount, starAverage: response.starAverage } : prev));
      setShowReviewModal(false);
      toast.success('Inceleme yayinlandi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Inceleme gonderilemedi.');
    }
  };
  const handleVoteReview = async (review: Review, mode: 'like' | 'dislike') => {
    if (!user || !review.id || !series) return;
    const likedBy = review.likedBy || [];
    const dislikedBy = review.dislikedBy || [];
    const isLiked = likedBy.includes(user.uid);
    const isDisliked = dislikedBy.includes(user.uid);
    setReviews((current) =>
      current.map((item) =>
        item.id !== review.id
          ? item
          : {
              ...item,
              likes: mode === 'like' ? (isLiked ? Math.max(0, (item.likes || 0) - 1) : (item.likes || 0) + 1) : isLiked ? Math.max(0, (item.likes || 0) - 1) : item.likes || 0,
              dislikes: mode === 'dislike' ? (isDisliked ? Math.max(0, (item.dislikes || 0) - 1) : (item.dislikes || 0) + 1) : isDisliked ? Math.max(0, (item.dislikes || 0) - 1) : item.dislikes || 0,
              likedBy: mode === 'like' ? (isLiked ? likedBy.filter((id) => id !== user.uid) : [...likedBy, user.uid]) : isLiked ? likedBy.filter((id) => id !== user.uid) : likedBy,
              dislikedBy: mode === 'dislike' ? (isDisliked ? dislikedBy.filter((id) => id !== user.uid) : [...dislikedBy, user.uid]) : isDisliked ? dislikedBy.filter((id) => id !== user.uid) : dislikedBy,
            },
      ),
    );
    try {
      const response = await api.voteReview(series.id, review.id, mode);
      setReviews((current) => current.map((item) => (item.id === review.id ? response.review : item)));
    } catch {
      const detail = await api.getSeriesDetail(series.id);
      setReviews(detail.reviews);
    }
  };

  if (loading) return <div className="flex h-[60vh] items-center justify-center"><div className="h-12 w-12 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" /></div>;
  if (!series) return <div className="py-20 text-center text-2xl font-black uppercase italic tracking-tighter">Seri Bulunamadi</div>;
  const isOwner = user?.uid === series.authorId;
  const isFollowing = !!(id && follows[id]);
  const readingStatus = (id && follows[id] as UserReadingStatus) || 'reading';
  const existingReview = user ? reviews.find((item) => item.userId === user.uid) : null;
  const acceptAdultContent = () => {
    if (!series) return;
    window.sessionStorage.setItem(`adult-series:${series.id}`, 'accepted');
    setAdultAccepted(true);
  };
  const copyrightText =
    series.copyrightType === 'creative_commons'
      ? 'Bu icerik fan cevirisi olarak paylasilmaktadir.'
      : 'Tum haklari saklidir.';
  const descriptionText = `${series.description}\n\nTelif Durumu: ${copyrightText}`;
  const shouldClampDescription = descriptionText.length > 320;
  const reviewAverage = calculateReviewAverage(reviewScores);
  const toggleReviewDetails = (reviewId: string) =>
    setExpandedReviewIds((current) => (current.includes(reviewId) ? current.filter((id) => id !== reviewId) : [...current, reviewId]));

  return (
    <div className="space-y-12 pb-20">
      <AnimatePresence>
        {(series.adultContent || normalizeAgeRating(series.ageRating) === 'adult_18') && !adultAccepted && (
          <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/85 p-3 sm:items-center sm:p-6">
            <motion.div initial={{ opacity: 0, y: 20, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.96 }} className="w-full max-w-lg rounded-[2rem] border border-orange-500/20 bg-[#0c0c0c] p-6 sm:p-8">
              <div className="flex items-center gap-3 text-orange-400"><AlertTriangle size={18} /><span className="text-[10px] font-black uppercase tracking-[0.28em]">Yetiskin Icerik</span></div>
              <div className="mt-4 text-2xl font-black uppercase italic tracking-tighter text-white">{series.title}</div>
              <div className="mt-3 text-sm leading-7 text-white/60">Bu seri yetiskin icerik olarak isaretlendi. Devam ederek bu tur icerigi gormeyi kabul edersin.</div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/" className="rounded-full border border-white/10 bg-white/5 px-5 py-3 text-[11px] font-black uppercase tracking-widest text-white/70">Geri Don</Link>
                <button type="button" onClick={acceptAdultContent} className="rounded-full bg-orange-600 px-5 py-3 text-[11px] font-black uppercase tracking-widest text-white">Devam Et</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <section className="relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/5 p-8 md:p-12">
        <div className="pointer-events-none absolute right-0 top-0 h-full w-1/2 -translate-y-1/2 translate-x-1/4 rounded-full bg-orange-600/30 opacity-20 blur-3xl" />
        <div className="relative z-10 flex flex-col gap-12 md:flex-row">
          <div className="aspect-[3/4] w-full shrink-0 overflow-hidden rounded-3xl border-4 border-white/10 shadow-2xl md:w-72">
            <img src={resolveAssetUrl(series.coverURL)} alt={series.title} className="h-full w-full object-cover" />
          </div>
          <div className="flex-1 space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-orange-600 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-white">{series.type}</span>
              <span className="rounded-full bg-white/10 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-white/70">{series.status}</span>
              <div className="flex flex-wrap items-center gap-2 rounded-[1.25rem] border border-white/10 bg-white/[0.04] px-3 py-2">
                <div className="group relative">
                  <div className={cn('flex items-center gap-2 rounded-full border px-4 py-1.5 text-[10px] font-black uppercase tracking-widest', AGE_RATING_COLORS[series.ageRating] || 'border-white/10 bg-white/5 text-white/40')}>
                    <AlertTriangle size={12} />
                    {AGE_RATING_LABELS[normalizeAgeRating(series.ageRating)]}
                  </div>
                  <div className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 w-52 -translate-x-1/2 rounded-2xl border border-white/10 bg-[#0a0a0a] px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-white/70 opacity-0 shadow-2xl transition-opacity group-hover:opacity-100">
                    {AGE_RATING_HELPERS[normalizeAgeRating(series.ageRating)] || ''}
                  </div>
                </div>
                {normalizeAgeRating(series.ageRating) !== 'adult_18' && series.adultContent && (
                  <div className="group relative">
                    <div className="rounded-full border border-red-500/30 bg-red-500/10 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-red-200">18+ Uyari</div>
                    <div className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 w-52 -translate-x-1/2 rounded-2xl border border-white/10 bg-[#0a0a0a] px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-white/70 opacity-0 shadow-2xl transition-opacity group-hover:opacity-100">
                      {CONTENT_WARNING_HELPER}
                    </div>
                  </div>
                )}
              </div>
              <div className="ml-auto flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-yellow-400">
                <Star size={20} fill="currentColor" />
                <span className="ml-2 text-lg font-black">{series.starAverage.toFixed(1)}</span>
                <span className="ml-1 text-[10px] font-bold text-white/40">({series.starCount})</span>
              </div>
            </div>

            <h1 className="text-3xl font-black uppercase tracking-tighter italic leading-[0.85] md:text-7xl">{series.title}</h1>

            <div className="flex flex-wrap items-center gap-8 text-xs font-bold uppercase tracking-widest text-white/50">
              <Link to={`/profile?userId=${encodeURIComponent(series.authorId)}`} className="flex items-center gap-2 hover:text-white">
                <User size={16} className="text-orange-600" />
                {series.authorName}
              </Link>
              <div className="flex items-center gap-2"><Eye size={16} className="text-orange-600" />{series.viewCount} goruntulenme</div>
              <div className="flex items-center gap-2"><Heart size={16} className="text-orange-600" />{series.followCount} takip</div>
              <div className="flex items-center gap-2"><List size={16} className="text-orange-600" />{series.chapterCount} bolum</div>
              <div className="flex items-center gap-2"><Clock size={16} className="text-orange-600" />Guncellendi {new Date(series.updatedAt).toLocaleDateString()}</div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {series.categories.filter(Boolean).map((tag) => <span key={tag} className="rounded-full border border-orange-500/20 bg-orange-500/10 px-4 py-2 text-[11px] font-black uppercase tracking-widest text-orange-200">{tag}</span>)}
              </div>
              <div className="flex flex-wrap gap-2">
                {series.hashtags.filter(Boolean).map((tag) => <span key={tag} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/45">{tag}</span>)}
              </div>
            </div>

            <div className="max-w-3xl">
              <div className={cn('whitespace-pre-line text-lg font-light italic leading-relaxed text-white/70', !showFullDescription && shouldClampDescription && 'line-clamp-4')}>
                {descriptionText}
              </div>
              {shouldClampDescription && (
                <button type="button" onClick={() => setShowFullDescription((current) => !current)} className="mt-3 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/65 hover:text-white">
                  {showFullDescription ? 'Aciklamayi Kapat' : 'Aciklamayi Ac'}
                </button>
              )}
            </div>

            <div className="relative flex flex-wrap gap-4 pt-4">
              {chapters.length > 0 && (
                <Link to={`/read/${series.id}/${(chapters.find((item) => !item.isLocked) || chapters[0]).id}`} className="flex items-center gap-3 rounded-full bg-white px-10 py-4 font-black uppercase tracking-widest text-black transition-all hover:bg-orange-600 hover:text-white">
                  <Play size={20} fill="currentColor" />
                  Okumaya Basla
                </Link>
              )}

              {!isOwner && (
                <div className="relative">
                  <button type="button" onClick={() => (isFollowing ? setShowStatusMenu((prev) => !prev) : handleFollow('reading'))} className={cn('flex items-center gap-3 rounded-full px-10 py-4 font-black uppercase tracking-widest transition-all', isFollowing ? `${STATUS_MAP[readingStatus].color} text-white` : 'bg-white/10 text-white hover:bg-white/20')}>
                    <Heart size={20} fill={isFollowing ? 'currentColor' : 'none'} />
                    {isFollowing ? STATUS_MAP[readingStatus].label.toUpperCase() : 'Takip Et'}
                  </button>
                  <AnimatePresence>
                    {showStatusMenu && (
                      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="absolute left-0 top-full z-20 mt-2 w-48 overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl">
                        {(Object.keys(STATUS_MAP) as UserReadingStatus[]).map((statusKey) => (
                          <button type="button" key={statusKey} onClick={() => handleFollow(statusKey)} className={cn('w-full px-6 py-3 text-left text-[10px] font-black uppercase tracking-widest transition-colors hover:bg-white/5', readingStatus === statusKey ? 'text-orange-600' : 'text-white/40')}>
                            {STATUS_MAP[statusKey].label}
                          </button>
                        ))}
                        <button type="button" onClick={() => handleFollow(readingStatus)} className="w-full border-t border-white/5 px-6 py-3 text-left text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-500/10">
                          Takibi Birak
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              <button type="button" disabled={Boolean(existingReview)} onClick={() => setShowReviewModal(true)} className="flex items-center gap-3 rounded-full border border-white/10 bg-white/5 px-10 py-4 font-black uppercase tracking-widest text-white transition-all hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40">
                <MessageSquare size={20} />
                {existingReview ? 'Incelemen Var' : 'Inceleme Yap'}
              </button>
              <button type="button" onClick={() => { navigator.clipboard.writeText(window.location.href); toast.success('Link kopyalandi.'); }} className="rounded-full border border-white/10 bg-white/5 p-4 transition-all hover:bg-white/10">
                <Share2 size={24} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-4">
              <h2 className="text-3xl font-black uppercase tracking-tighter italic">Bolum Listesi</h2>
              <span className="text-sm font-mono text-white/30">({chapters.length})</span>
            </div>
            <button onClick={() => setChaptersSort((s) => (s === 'asc' ? 'desc' : 'asc'))} className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/50 transition-colors hover:bg-white/10 hover:text-white">
              {chaptersSort === 'asc' ? 'Eskiden Yeniye' : 'Yeniden Eskiye'}
            </button>
          </div>
          <div className="custom-scrollbar grid max-h-[800px] gap-3 overflow-y-auto pr-4">
            {(chaptersSort === 'desc' ? [...chapters].reverse() : chapters).map((chapter, mappedIndex) => {
              const originalIndex = chaptersSort === 'desc' ? chapters.length - 1 - mappedIndex : mappedIndex;
              return (
              <div id={`chapter-${chapter.id}`} key={chapter.id} className={cn('group flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 p-6 transition-all', !chapter.isLocked && 'hover:border-orange-600/50 hover:bg-white/10', highlightedChapterId === chapter.id && 'border-orange-500 bg-orange-500/10 ring-2 ring-orange-500/40 animate-pulse', chapter.isLocked && 'opacity-85')}>
                <div className="flex items-center gap-6">
                  <span className="text-2xl font-black italic text-white/10 transition-colors group-hover:text-orange-600">{String(originalIndex + 1).padStart(2, '0')}</span>
                  <div>
                    <div className="flex items-center gap-3">
                      {chapter.isLocked ? (
                        <div className="text-lg font-bold uppercase italic tracking-tight text-white/75">{chapter.title || `Bolum ${originalIndex + 1}`}</div>
                      ) : (
                        <Link to={`/read/${series.id}/${chapter.id}`} className="text-lg font-bold uppercase italic tracking-tight transition-colors group-hover:text-white">{chapter.title || `Bolum ${originalIndex + 1}`}</Link>
                      )}
                      {readChapterIds.includes(chapter.id) && <span className="flex items-center gap-1 rounded bg-green-500/20 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-green-500"><Check size={10} />Okundu</span>}
                      {chapter.isLocked && <span className="flex items-center gap-1 rounded bg-orange-500/20 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-orange-300"><Lock size={10} />Kilitli</span>}
                    </div>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/40">Yayinlandi {new Date(chapter.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                {chapter.isLocked ? <Lock className="text-orange-400" /> : <Play className="text-white/20 transition-all group-hover:translate-x-1 group-hover:text-orange-600" />}
              </div>
            )})}
          </div>
        </div>

        <div className="space-y-8">
          <div className="flex items-center gap-4 border-b border-white/10 pb-4">
            <h2 className="text-3xl font-black uppercase tracking-tighter italic">Incelemeler</h2>
            <span className="text-sm font-mono text-white/30">({reviews.length})</span>
          </div>
          <div className="space-y-4">
            {reviews.map((review, index) => (
              <motion.div id={review.id ? `review-${review.id}` : undefined} key={`${review.userId}-${index}`} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.08 }} className="relative space-y-4 rounded-[2rem] border border-[#7eb7c4]/25 bg-[#7d5236]/20 px-5 py-4 shadow-[0_18px_60px_rgba(0,0,0,0.18)] backdrop-blur-sm">
                {review.id && hasDetailedReviewBreakdown(review) && (
                  <button
                    type="button"
                    onClick={() => toggleReviewDetails(review.id!)}
                    className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/25 text-white/65 transition-all hover:border-orange-400/30 hover:bg-black/40 hover:text-white"
                    title={expandedReviewIds.includes(review.id) ? 'Puan detaylarini gizle' : 'Puan detaylarini goster'}
                    aria-label={expandedReviewIds.includes(review.id) ? 'Puan detaylarini gizle' : 'Puan detaylarini goster'}
                  >
                    {expandedReviewIds.includes(review.id) ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                )}
                <div className="flex items-start justify-between gap-3 pr-12">
                  <div className="flex items-center gap-3">
                    <UserAvatar src={review.userPhoto || undefined} alt={review.userName} size="sm" className="h-8 w-8" />
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black uppercase italic tracking-tighter text-[#fff2d8]">{review.userName}</span>
                    </div>
                  </div>
                  <div className="flex h-8 min-w-[4.5rem] items-center justify-center rounded-full border border-[#7eb7c4]/30 bg-[#3f5c63]/75 px-3 text-right shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                    <div className="flex items-center gap-1 text-yellow-400">
                      <Star size={13} fill="currentColor" />
                      <span className="text-sm font-black text-[#fff2d8]">{Number(review.rating || calculateReviewAverage(buildReviewScores(review))).toFixed(1)}</span>
                    </div>
                  </div>
                </div>
                <p className="text-[15px] font-medium italic leading-7 text-[#fff2d8]/88">"{review.comment}"</p>
                {review.id && expandedReviewIds.includes(review.id) && hasDetailedReviewBreakdown(review) && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {REVIEW_FIELDS.map((field) => {
                        const value = getReviewFieldValue(review, field.key);
                        return (
                          <div key={field.key} className="rounded-2xl border border-[#7eb7c4]/15 bg-black/20 px-4 py-3">
                            <div className="group relative flex items-center gap-2">
                              <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ffe7bf]/70">{field.label}</div>
                              <CircleHelp size={12} className="text-white/25 transition-colors group-hover:text-[#ffbf74]" />
                              <div className="pointer-events-none absolute left-0 top-full z-20 mt-2 w-56 rounded-2xl border border-white/10 bg-[#0a0a0a] px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-white/70 opacity-0 shadow-2xl transition-opacity group-hover:opacity-100">
                                {field.helper}
                              </div>
                            </div>
                            <div className="mt-2 flex items-center gap-1.5 text-yellow-400">
                              {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={12} fill={star <= Math.round(value) ? 'currentColor' : 'none'} />)}
                              <span className="ml-1 text-xs font-black text-[#fff2d8]">{value.toFixed(1)}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-[#ffe7bf]/35">{new Date(review.createdAt).toLocaleDateString()}</p>
                    <button type="button" onClick={() => void handleVoteReview(review, 'like')} className={cn('flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest', review.likedBy?.includes(user?.uid || '') ? 'text-orange-400' : 'text-[#fff2d8]/45 hover:text-white')}>
                      <ThumbsUp size={13} className={review.likedBy?.includes(user?.uid || '') ? 'fill-orange-400' : ''} />
                      {review.likes || 0}
                    </button>
                    <button type="button" onClick={() => void handleVoteReview(review, 'dislike')} className={cn('flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest', review.dislikedBy?.includes(user?.uid || '') ? 'text-red-400' : 'text-[#fff2d8]/45 hover:text-white')}>
                      <ThumbsDown size={13} className={review.dislikedBy?.includes(user?.uid || '') ? 'fill-red-400' : ''} />
                      {review.dislikes || 0}
                    </button>
                  </div>
                  {user && review.userId !== user.uid && (
                    <button type="button" onClick={() => setReviewReportTarget(review)} className="rounded-full border border-white/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/55 hover:border-orange-500/40 hover:text-white">
                      <Flag size={12} className="mr-1 inline" />
                      Bildir
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showReviewModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="relative flex max-h-[calc(100vh-3rem)] w-full max-w-[min(56rem,calc(100vw-3rem))] flex-col overflow-y-auto rounded-[3rem] border border-white/10 bg-zinc-900 p-8 sm:p-10 md:p-12">
              <button type="button" onClick={() => setShowReviewModal(false)} className="absolute right-8 top-8 text-white/40 hover:text-white"><X size={24} /></button>
              <div className="space-y-2 pr-10">
                <h2 className="text-3xl font-black uppercase tracking-tighter italic">Seri Incelemesi</h2>
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">Dusuncelerini paylas</p>
              </div>
              <div className="space-y-6">
                <div className="grid gap-4">
                  {REVIEW_FIELDS.map((field) => (
                    <div key={field.key} className="rounded-[1.75rem] border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-orange-500/25 hover:bg-orange-500/[0.04]">
                      <div className="flex items-center justify-between gap-4">
                        <div className="group relative">
                          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-white">
                            <span>{field.label}</span>
                            <CircleHelp size={13} className="text-white/35 transition-colors group-hover:text-orange-300" />
                          </div>
                          <div className="pointer-events-none absolute left-0 top-full z-20 mt-2 w-64 rounded-2xl border border-white/10 bg-[#0a0a0a] px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-white/70 opacity-0 shadow-2xl transition-opacity group-hover:opacity-100">
                            {field.helper}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button type="button" key={star} onClick={() => setReviewScores((current) => ({ ...current, [field.key]: star }))} className="transition-transform hover:scale-125">
                              <Star size={26} fill={star <= reviewScores[field.key] ? '#ea580c' : 'none'} className={star <= reviewScores[field.key] ? 'text-orange-600' : 'text-white/20'} />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="rounded-[1.75rem] border border-orange-500/20 bg-orange-500/10 px-5 py-4 text-center">
                  <div className="text-[10px] font-black uppercase tracking-[0.24em] text-orange-200">Inceleme Puani</div>
                  <div className="mt-2 text-4xl font-black text-white">{reviewAverage.toFixed(1)}</div>
                  <div className="mt-2 flex justify-center gap-1 text-yellow-400">
                    {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={18} fill={star <= Math.round(reviewAverage) ? 'currentColor' : 'none'} />)}
                  </div>
                </div>
                <textarea value={comment} onChange={(event) => setComment(event.target.value)} rows={5} className="w-full resize-none rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm outline-none transition-all focus:border-orange-600" placeholder="Bu seri hakkinda ne dusunuyorsun?" />
                <label className="group flex cursor-pointer items-center gap-3">
                  <div className={cn('flex h-6 w-6 items-center justify-center rounded-md border-2 transition-all', confirmed ? 'border-orange-600 bg-orange-600' : 'border-white/10 group-hover:border-white/30')}>
                    <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="hidden" />
                    {confirmed && <Check size={16} />}
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white/40">Gonderdigim incelemenin kurallara uygun oldugunu onayliyorum.</span>
                </label>
                <button type="button" onClick={() => setReviewPreviewOpen(true)} className="flex w-full items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/5 py-4 font-black uppercase tracking-widest text-white transition-all hover:bg-white/10">
                  Onizle
                </button>
                <button type="button" onClick={handleSubmitReview} className="flex w-full items-center justify-center gap-3 rounded-2xl bg-orange-600 py-6 font-black uppercase tracking-widest text-white transition-all hover:bg-orange-700">
                  <Send size={20} />
                  Incelemeyi Yayinla
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {reviewPreviewOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
            <motion.div initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.96 }} className="flex h-[calc(100vh-2rem)] w-[min(72rem,calc(100vw-2rem))] max-h-[calc(100vh-2rem)] max-w-[calc(100vw-2rem)] min-w-[min(92vw,22rem)] flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#0a0a0a] p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <div className="text-xl font-black uppercase italic tracking-tighter text-white">Inceleme Onizleme</div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-white/35">Gondermeden once son kontrol</div>
                </div>
                <button type="button" onClick={() => setReviewPreviewOpen(false)} className="rounded-full bg-white/10 p-2 text-white/70"><X size={16} /></button>
              </div>
              <div className="flex-1 space-y-6 overflow-y-auto rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
                <div className="rounded-[1.5rem] border border-orange-500/20 bg-orange-500/10 px-4 py-4 text-center">
                  <div className="text-[10px] font-black uppercase tracking-[0.24em] text-orange-200">Inceleme Puani</div>
                  <div className="mt-2 text-3xl font-black text-white">{reviewAverage.toFixed(1)}</div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {REVIEW_FIELDS.map((field) => (
                    <div key={field.key} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                      <div className="group relative flex items-center gap-2">
                        <div className="text-[10px] font-black uppercase tracking-[0.18em] text-white/50">{field.label}</div>
                        <CircleHelp size={12} className="text-white/30 transition-colors group-hover:text-orange-300" />
                        <div className="pointer-events-none absolute left-0 top-full z-20 mt-2 w-56 rounded-2xl border border-white/10 bg-[#0a0a0a] px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-white/70 opacity-0 shadow-2xl transition-opacity group-hover:opacity-100">
                          {field.helper}
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-1 text-yellow-400">
                        {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={14} fill={star <= reviewScores[field.key] ? 'currentColor' : 'none'} />)}
                        <span className="ml-2 text-sm font-black text-white/75">{reviewScores[field.key].toFixed(1)}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="whitespace-pre-wrap break-words text-sm leading-7 text-white/75">{comment}</div>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <button type="button" onClick={() => setReviewPreviewOpen(false)} className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white/70">Duzenlemeye Don</button>
                <button type="button" onClick={async () => { setReviewPreviewOpen(false); await handleSubmitReview(); }} className="rounded-2xl bg-orange-600 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white">Eminim Gonder</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ReportModal
        isOpen={Boolean(reviewReportTarget)}
        onClose={() => setReviewReportTarget(null)}
        targetId={reviewReportTarget?.id || ''}
        targetType="review"
        seriesId={series.id}
      />
    </div>
  );
}
