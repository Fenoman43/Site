import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Download, Eye, ExternalLink, GripVertical, Lock, LockOpen, Pencil, PlusCircle, Save, Trash2, Upload, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import type { AgeRating, Chapter, ContributorRole, CopyrightType, RoleDirectoryUser, Series, SeriesContributor, SeriesStatus, SeriesType, Tag } from '../types';
import { api } from '../lib/api';
import { useSession } from '../lib/useSession';
import { cn } from '../lib/utils';
import { AGE_RATINGS } from '../constants';
import { AGE_RATING_HELPERS, AGE_RATING_LABELS, AGE_RATING_STYLES, isAdultAgeRating } from '../lib/contentRatings';
import { uploadImage } from '../lib/uploadService';
import { resolveAssetUrl } from '../lib/r2Client';
import ChapterEditorModal from '../components/chapter/ChapterEditorModal';
import ChapterTextEditor from '../components/chapter/ChapterTextEditor';

const STATUS_OPTIONS: SeriesStatus[] = ['devam ediyor', 'bırakıldı', 'tamamlandı'];
const COPYRIGHT_OPTIONS: Array<{ value: CopyrightType; label: string }> = [
  { value: 'all_rights_reserved', label: 'Tum Haklari Saklidir' },
  { value: 'creative_commons', label: 'Creative Commons' },
];
const getWorksDraftKey = (seriesId: string, chapterId?: string | null) => `myworks:chapter-draft:${seriesId}:${chapterId || 'new'}`;
const CONTRIBUTOR_ROLE_MAP = {
  manga: ['dizgici', 'çevirmen', 'editör', 'uploader'],
  novel: ['çevirmen', 'yazar'],
} as const;
const getShareDefaults = (systemConfig?: any) => ({
  dizgici: Number(systemConfig?.mangaShareDizgici || 25),
  çevirmen: Number(systemConfig?.novelShareCevirmen || systemConfig?.mangaShareCevirmen || 25),
  editör: Number(systemConfig?.mangaShareEditor || 25),
  uploader: Number(systemConfig?.mangaShareUploader || 25),
  yazar: Number(systemConfig?.novelShareYazar || 50),
});

export default function MyWorks() {
  const { user } = useSession();
  const buildChapterContributors = (series: Series) =>
    CONTRIBUTOR_ROLE_MAP[series.type].map((role) => {
      const existing = series.contributors?.find((item) => item.role === role);
      return {
        role,
        userId: existing?.userId || '',
        userName: existing?.userName || '',
        sharePercent: Number(existing?.sharePercent ?? shareDefaults[role] ?? 0),
      };
    });
  const [seriesList, setSeriesList] = useState<Series[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [roleDirectory, setRoleDirectory] = useState<RoleDirectoryUser[]>([]);
  const [shareDefaults, setShareDefaults] = useState(getShareDefaults());
  const [worksType, setWorksType] = useState<SeriesType>('novel');
  const [selectedSeries, setSelectedSeries] = useState<Series | null>(null);
  const [editingSeries, setEditingSeries] = useState<Series | null>(null);
  const [showChapterEditor, setShowChapterEditor] = useState(false);
  const [seriesDraft, setSeriesDraft] = useState({
    title: '',
    coverURL: '',
    description: '',
    status: 'devam ediyor' as SeriesStatus,
    ageRating: 'guided_13' as AgeRating,
    copyrightType: 'all_rights_reserved' as CopyrightType,
    adultContent: false,
    categoryIds: [] as string[],
    tagIds: [] as string[],
    contributors: [] as SeriesContributor[],
  });
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterDraft, setChapterDraft] = useState<{ id: string | null; number: number; title: string; content: string; isPublished: boolean; isLocked: boolean; contributors: SeriesContributor[] }>({ id: null, number: 1, title: '', content: '', isPublished: true, isLocked: false, contributors: [] });
  const [chapterSchedule, setChapterSchedule] = useState('');
  const [dragChapterId, setDragChapterId] = useState<string | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [showLockActions, setShowLockActions] = useState(false);
  const [lockRangeStart, setLockRangeStart] = useState('');
  const [lockRangeEnd, setLockRangeEnd] = useState('');
  const getContributorOptions = (role: ContributorRole) => roleDirectory.filter((entry) => entry.roles.includes(role as any));

  useEffect(() => {
    const hasModal = Boolean(editingSeries || selectedSeries || showChapterEditor);
    document.body.style.overflow = hasModal ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [editingSeries, selectedSeries, showChapterEditor]);

  useEffect(() => {
    if (!user) return;
    void Promise.all([api.getSeries(), api.getTags(), api.getRoleDirectory(), api.getSettings()])
      .then(([seriesResponse, tagResponse, roleResponse, settingsResponse]) => {
        const manageableSeries = seriesResponse.items.filter((series) => {
          if (series.authorId === user.uid) return true;
          return (series.contributors || []).some((contributor) => contributor.userId === user.uid);
        });
        setSeriesList(manageableSeries);
        setTags(tagResponse.items);
        setRoleDirectory(roleResponse.items);
        setShareDefaults(getShareDefaults(settingsResponse.settings.systemConfig));
      })
      .catch(() => toast.error('Eserler yuklenemedi.'));
  }, [user]);

  useEffect(() => {
    if (!seriesList.length) return;
    if (!seriesList.some((item) => item.type === worksType)) {
      setWorksType(seriesList.some((item) => item.type === 'novel') ? 'novel' : 'manga');
    }
  }, [seriesList, worksType]);

  const hasMangaWorks = useMemo(() => seriesList.some((item) => item.type === 'manga'), [seriesList]);
  const hasNovelWorks = useMemo(() => seriesList.some((item) => item.type === 'novel'), [seriesList]);
  const filteredSeriesList = useMemo(() => {
    const filtered = seriesList.filter((item) => item.type === worksType);
    return [...filtered].sort((a, b) => {
      const aCompleted = a.status === 'tamamlandı' ? 1 : 0;
      const bCompleted = b.status === 'tamamlandı' ? 1 : 0;
      return aCompleted - bCompleted;
    });
  }, [seriesList, worksType]);
  const totalChapters = useMemo(() => filteredSeriesList.reduce((sum, item) => sum + item.chapterCount, 0), [filteredSeriesList]);
  const totalFollowers = useMemo(() => filteredSeriesList.reduce((sum, item) => sum + item.followCount, 0), [filteredSeriesList]);
  const totalViews = useMemo(() => filteredSeriesList.reduce((sum, item) => sum + item.viewCount, 0), [filteredSeriesList]);
  const totalDrafts = useMemo(() => chapters.filter((item) => !item.isPublished).length, [chapters]);
  const totalLockedChapters = useMemo(() => chapters.filter((item) => item.isLocked).length, [chapters]);
  const averageScore = useMemo(() => (filteredSeriesList.length ? filteredSeriesList.reduce((sum, item) => sum + item.starAverage, 0) / filteredSeriesList.length : 0), [filteredSeriesList]);
  const getNextChapterNumber = (items: Chapter[]) => (items.reduce((max, item) => Math.max(max, Number(item.number || 0)), 0) || 0) + 1;
  const syncLocalSeriesChapterCount = (seriesId: string, items: Chapter[]) => {
    const nextCount = items.filter((item) => item.isPublished).length;
    setSeriesList((current) => current.map((item) => (item.id === seriesId ? { ...item, chapterCount: nextCount } : item)));
    setSelectedSeries((current) => (current?.id === seriesId ? { ...current, chapterCount: nextCount } : current));
  };

  if (!user) return null;

  const openSeriesManager = async (series: Series) => {
    setSelectedSeries(series);
    setShowChapterEditor(false);
    setShowLockActions(false);
    setLockRangeStart('');
    setLockRangeEnd('');
    const response = await api.getChapters(series.id, { manage: true });
    setChapters(response.items);
  };

  const openChapterEditor = (chapter?: Chapter) => {
    if (!selectedSeries) return;
    const draftKey = getWorksDraftKey(selectedSeries.id, chapter?.id ?? null);
    const savedDraft = window.localStorage.getItem(draftKey);
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft) as typeof chapterDraft;
        setChapterDraft(parsed);
      } catch {
        setChapterDraft(chapter ? { id: chapter.id, number: chapter.number, title: chapter.title, content: chapter.content.join('\n'), isPublished: Boolean(chapter.isPublished), isLocked: Boolean(chapter.isLocked), contributors: chapter.contributors?.length ? chapter.contributors : buildChapterContributors(selectedSeries) } : { id: null, number: getNextChapterNumber(chapters), title: '', content: '', isPublished: false, isLocked: false, contributors: buildChapterContributors(selectedSeries) });
        setChapterSchedule(chapter?.scheduledPublishAt ? chapter.scheduledPublishAt.slice(0, 16) : '');
      }
    } else if (chapter) {
      setChapterDraft({ id: chapter.id, number: chapter.number, title: chapter.title, content: chapter.content.join('\n'), isPublished: Boolean(chapter.isPublished), isLocked: Boolean(chapter.isLocked), contributors: chapter.contributors?.length ? chapter.contributors : buildChapterContributors(selectedSeries) });
      setChapterSchedule(chapter.scheduledPublishAt ? chapter.scheduledPublishAt.slice(0, 16) : '');
    } else {
      const nextDraft = { id: null, number: getNextChapterNumber(chapters), title: '', content: '', isPublished: false, isLocked: false, contributors: buildChapterContributors(selectedSeries) };
      setChapterDraft(nextDraft);
      setChapterSchedule('');
      window.localStorage.setItem(draftKey, JSON.stringify(nextDraft));
    }
    setShowChapterEditor(true);
  };

  const openSeriesEdit = (series: Series) => {
    setEditingSeries(series);
    setSeriesDraft({
      title: series.title,
      coverURL: series.coverURL,
      description: series.description,
      status: series.status,
      ageRating: series.ageRating,
      copyrightType: series.copyrightType || '',
      adultContent: Boolean(series.adultContent),
      categoryIds: series.categoryIds || [],
      tagIds: series.tagIds || [],
      contributors: series.contributors || CONTRIBUTOR_ROLE_MAP[series.type].map((role) => ({ role, userId: '', userName: '', sharePercent: Number(shareDefaults[role] || 0) })),
    });
  };

  const saveSeriesEdit = async () => {
    if (!editingSeries) return;
    const response = await api.updateSeries(editingSeries.id, {
      title: seriesDraft.title,
      coverURL: seriesDraft.coverURL,
      description: seriesDraft.description,
      status: seriesDraft.status,
      ageRating: seriesDraft.ageRating,
      copyrightType: seriesDraft.copyrightType,
      adultContent: seriesDraft.adultContent,
      categoryIds: seriesDraft.categoryIds,
      tagIds: seriesDraft.tagIds,
      contributors: seriesDraft.contributors,
    });
    setSeriesList((current) => current.map((item) => (item.id === editingSeries.id ? response.series : item)));
    setSelectedSeries((current) => (current?.id === editingSeries.id ? response.series : current));
    setEditingSeries(null);
    toast.success('Seri guncellendi.');
  };

  const removeSeries = async (seriesId: string) => {
    await api.deleteSeries(seriesId);
    setSeriesList((current) => current.filter((item) => item.id !== seriesId));
    setSelectedSeries((current) => (current?.id === seriesId ? null : current));
    toast.success('Seri silindi.');
  };

  const exportNovel = async (targetSeries: Series, format: 'txt' | 'docx' | 'epub') => {
    try {
      const blob = await api.exportNovel(targetSeries.id, format);
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${targetSeries.title}-${format}.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Novel export hazir.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Novel export alinamadi.');
    }
  };

  const saveChapter = async (isPublished: boolean) => {
    if (!selectedSeries) return;
    if (chapterDraft.contributors.some((item) => !item.userId)) {
      toast.error('Tum roller icin bir kullanici secmelisin.');
      return;
    }
    const content =
      selectedSeries.type === 'manga'
        ? chapterDraft.content
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
        : [chapterDraft.content];
    if (!content.length) {
      toast.error(selectedSeries.type === 'manga' ? 'En az bir gorsel URL girmelisin.' : 'Bolum metni bos olamaz.');
      return;
    }
    const payload = {
      number: chapterDraft.number,
      title: chapterDraft.title,
      content,
      isPublished,
      isLocked: chapterDraft.isLocked,
      scheduledPublishAt: chapterSchedule || null,
      contributors: chapterDraft.contributors,
    };
    let nextChapters = chapters;
    if (chapterDraft.id) {
      const response = await api.updateChapter(selectedSeries.id, chapterDraft.id, payload);
      nextChapters = chapters.map((item) => (item.id === chapterDraft.id ? response.chapter : item));
      setChapters(nextChapters);
      window.localStorage.removeItem(getWorksDraftKey(selectedSeries.id, chapterDraft.id));
    } else {
      const response = await api.createChapter(selectedSeries.id, payload);
      nextChapters = [...chapters, response.chapter].sort((a, b) => Number(a.sortOrder || a.number) - Number(b.sortOrder || b.number));
      setChapters(nextChapters);
      window.localStorage.removeItem(getWorksDraftKey(selectedSeries.id, null));
    }
    syncLocalSeriesChapterCount(selectedSeries.id, nextChapters);
    const nextNumber = getNextChapterNumber(nextChapters);
    setChapterDraft({ id: null, number: nextNumber, title: '', content: '', isPublished: false, isLocked: false, contributors: buildChapterContributors(selectedSeries) });
    setChapterSchedule('');
    setShowChapterEditor(false);
    toast.success(isPublished ? (chapterSchedule ? 'Bolum planlandi.' : 'Bolum yayina alindi.') : 'Bolum taslaga alindi.');
  };

  const toggleChapterPublish = async (chapter: Chapter, isPublished: boolean) => {
    if (!selectedSeries) return;
    const response = await api.updateChapter(selectedSeries.id, chapter.id, { isPublished, scheduledPublishAt: chapter.scheduledPublishAt || null });
    setChapters((current) => {
      const nextChapters = current.map((item) => (item.id === chapter.id ? response.chapter : item));
      syncLocalSeriesChapterCount(selectedSeries.id, nextChapters);
      return nextChapters;
    });
    toast.success(isPublished ? 'Bolum yayinda.' : 'Bolum taslaga alindi.');
  };

  const removeChapter = async (chapterId: string) => {
    if (!selectedSeries) return;
    await api.deleteChapter(selectedSeries.id, chapterId);
    setChapters((current) => {
      const nextChapters = current.filter((item) => item.id !== chapterId);
      syncLocalSeriesChapterCount(selectedSeries.id, nextChapters);
      return nextChapters;
    });
    toast.success('Bolum silindi.');
  };

  const toggleChapterLock = async (chapter: Chapter, isLocked: boolean) => {
    if (!selectedSeries) return;
    const response = await api.updateChapter(selectedSeries.id, chapter.id, {
      number: chapter.number,
      title: chapter.title,
      content: chapter.content,
      isPublished: chapter.isPublished,
      isLocked,
      scheduledPublishAt: chapter.scheduledPublishAt || null,
      contributors: chapter.contributors,
    });
    setChapters((current) => current.map((item) => (item.id === chapter.id ? response.chapter : item)));
    toast.success(isLocked ? 'Bolum kilitlendi.' : 'Bolum kilidi kaldirildi.');
  };

  const setBulkLockState = async (isLocked: boolean) => {
    if (!selectedSeries || chapters.length === 0) return;
    const targets = chapters.filter((chapter) => Boolean(chapter.isLocked) !== isLocked);
    if (!targets.length) {
      toast.message(isLocked ? 'Tum bolumler zaten kilitli.' : 'Tum bolumler zaten acik.');
      return;
    }
    const responses = await Promise.all(
      targets.map((chapter) =>
        api.updateChapter(selectedSeries.id, chapter.id, {
          number: chapter.number,
          title: chapter.title,
          content: chapter.content,
          isPublished: chapter.isPublished,
          isLocked,
          scheduledPublishAt: chapter.scheduledPublishAt || null,
          contributors: chapter.contributors,
        }),
      ),
    );
    const responseMap = new Map(responses.map((entry) => [entry.chapter.id, entry.chapter]));
    setChapters((current) => current.map((chapter) => responseMap.get(chapter.id) || chapter));
    toast.success(isLocked ? 'Tum bolumler kilitlendi.' : 'Tum bolumlerin kilidi kaldirildi.');
  };

  const setFlexibleLockRange = async () => {
    if (!selectedSeries) return;
    const start = Number(lockRangeStart);
    const end = Number(lockRangeEnd);
    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      toast.error('Gecerli bir bolum araligi gir.');
      return;
    }
    const min = Math.min(start, end);
    const max = Math.max(start, end);
    const targets = chapters.filter((chapter) => chapter.number >= min && chapter.number <= max && !chapter.isLocked);
    if (!targets.length) {
      toast.message('Bu aralikta kilitlenecek bolum bulunamadi.');
      return;
    }
    const responses = await Promise.all(
      targets.map((chapter) =>
        api.updateChapter(selectedSeries.id, chapter.id, {
          number: chapter.number,
          title: chapter.title,
          content: chapter.content,
          isPublished: chapter.isPublished,
          isLocked: true,
          scheduledPublishAt: chapter.scheduledPublishAt || null,
          contributors: chapter.contributors,
        }),
      ),
    );
    const responseMap = new Map(responses.map((entry) => [entry.chapter.id, entry.chapter]));
    setChapters((current) => current.map((chapter) => responseMap.get(chapter.id) || chapter));
    setLockRangeStart('');
    setLockRangeEnd('');
    setShowLockActions(false);
    toast.success(`${min} - ${max} araligindaki bolumler kilitlendi.`);
  };

  const reorderChapterList = async (targetId: string) => {
    if (!selectedSeries || !dragChapterId || dragChapterId === targetId) return;
    const next = [...chapters];
    const fromIndex = next.findIndex((item) => item.id === dragChapterId);
    const toIndex = next.findIndex((item) => item.id === targetId);
    if (fromIndex < 0 || toIndex < 0) return;
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    setChapters(next.map((item, index) => ({ ...item, sortOrder: index + 1 })));
    setDragChapterId(null);
    const response = await api.reorderChapters(selectedSeries.id, next.map((item) => item.id));
    setChapters(response.items);
  };

  useEffect(() => {
    if (!selectedSeries || !showChapterEditor) return;
    window.localStorage.setItem(getWorksDraftKey(selectedSeries.id, chapterDraft.id), JSON.stringify(chapterDraft));
  }, [chapterDraft, selectedSeries, showChapterEditor]);

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(249,115,22,0.14),transparent_36%),#0b0b0b] p-4 sm:p-6 lg:p-8">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.6fr)]">
          <div className="space-y-4">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.32em] text-orange-300">Author Workspace</div>
              <h1 className="mt-2 text-3xl font-black uppercase italic tracking-tighter sm:text-4xl">Eserlerim</h1>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-white/55">Kapak, aciklama, etiket ve bolum akislarini tek yerden yonet.</p>
            </div>
            {hasMangaWorks && hasNovelWorks && (
              <div className="flex w-fit gap-2 rounded-full border border-white/10 bg-white/[0.04] p-1">
                {(['novel', 'manga'] as SeriesType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setWorksType(type)}
                    className={cn('rounded-full px-4 py-2 text-[10px] font-black uppercase tracking-widest transition-all', worksType === type ? 'bg-orange-600 text-white' : 'text-white/45 hover:text-white')}
                  >
                    {type}
                  </button>
                ))}
              </div>
            )}
            <div className="stats-grid">
              <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4"><div className="text-[10px] font-black uppercase tracking-widest text-white/35">{worksType.toUpperCase()}</div><div className="mt-2 text-2xl font-black tracking-tighter">{filteredSeriesList.length}</div></div>
              <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4"><div className="text-[10px] font-black uppercase tracking-widest text-white/35">Bolum</div><div className="mt-2 text-2xl font-black tracking-tighter">{totalChapters}</div></div>
              <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4"><div className="text-[10px] font-black uppercase tracking-widest text-white/35">Takip</div><div className="mt-2 text-2xl font-black tracking-tighter">{totalFollowers}</div></div>
              <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4"><div className="text-[10px] font-black uppercase tracking-widest text-white/35">Goruntulenme</div><div className="mt-2 text-2xl font-black tracking-tighter">{totalViews}</div></div>
            </div>
          </div>
          <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-4">
            <div className="text-sm font-black uppercase tracking-widest text-white">Yazar Istatistikleri</div>
            <div className="mt-4 grid gap-3 text-sm text-white/60">
              <div className="flex items-center justify-between rounded-2xl bg-black/30 px-4 py-3"><span>Aktif seri</span><span className="font-black text-white">{seriesList.filter((item) => item.status === 'devam ediyor').length}</span></div>
              <div className="flex items-center justify-between rounded-2xl bg-black/30 px-4 py-3"><span>Ortalama puan</span><span className="font-black text-white">{averageScore.toFixed(1)}</span></div>
              <div className="flex items-center justify-between rounded-2xl bg-black/30 px-4 py-3"><span>Taslak bolum</span><span className="font-black text-white">{totalDrafts}</span></div>
              <div className="flex items-center justify-between rounded-2xl bg-black/30 px-4 py-3"><span>Kilitli bolum</span><span className="font-black text-white">{totalLockedChapters}</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="data-table-shell custom-scrollbar rounded-[2rem] border border-white/10 bg-white/5">
        <div className="data-table-width min-w-[1100px]">
          <div className="grid grid-cols-[100px_minmax(0,1fr)_100px_100px_120px_minmax(300px,auto)] gap-4 border-b border-white/10 bg-white/[0.04] px-6 py-5 text-[10px] font-black uppercase tracking-[0.24em] text-white/35">
            <div>Kapak</div>
            <div>Eser Bilgisi</div>
            <div className="text-center">Bolum</div>
            <div className="text-center">Takip</div>
            <div className="text-center">Puan</div>
            <div className="text-right">Islemler</div>
          </div>
          <div className="divide-y divide-white/10">
            {filteredSeriesList.map((series) => (
              <div key={series.id} className="grid grid-cols-[100px_minmax(0,1fr)_100px_100px_120px_minmax(300px,auto)] gap-4 px-6 py-6 transition-colors hover:bg-white/[0.02]">
                <div className="aspect-[3/4] overflow-hidden rounded-[1.5rem] border border-white/10 bg-black/30 shadow-xl">
                  {series.coverURL ? <img src={resolveAssetUrl(series.coverURL)} alt={series.title} className="h-full w-full object-cover object-center" /> : <div className="flex h-full w-full items-center justify-center text-[10px] font-black uppercase tracking-widest text-white/25">Kapak</div>}
                </div>
                <div className="min-w-0 py-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-orange-600/15 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-orange-400">{series.type}</span>
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white/40">{series.status}</span>
                  </div>
                  <div className="mt-4 truncate text-xl font-black uppercase italic tracking-tight text-white">{series.title}</div>
                  <div className="mt-2 line-clamp-2 text-sm leading-relaxed text-white/50">{series.description}</div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {[...series.categories, ...series.hashtags].filter(Boolean).slice(0, 4).map((tag) => <span key={tag} className="rounded-xl border border-white/5 bg-white/5 px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest text-white/40">{tag}</span>)}
                  </div>
                </div>
                <div className="flex items-center justify-center py-1 text-sm font-black text-white/80">{series.chapterCount}</div>
                <div className="flex items-center justify-center py-1 text-sm font-black text-white/80">{series.followCount}</div>
                <div className="flex items-center justify-center py-1">
                   <div className="flex items-center gap-1.5 rounded-lg bg-orange-600/10 px-2.5 py-1.5 text-[11px] font-black text-orange-400">
                      {series.starAverage.toFixed(1)}
                   </div>
                </div>
                <div className="flex items-center justify-end gap-2 py-1">
                  <button type="button" onClick={() => openSeriesEdit(series)} className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10 transition-all">Duzenle</button>
                  <button type="button" onClick={() => void openSeriesManager(series)} className="rounded-2xl bg-orange-600 px-6 py-3 text-[10px] font-black uppercase tracking-widest text-white shadow-lg shadow-orange-600/20 hover:scale-[1.02] transition-all">Bolumler</button>
                  <button type="button" onClick={() => void removeSeries(series.id)} className="rounded-2xl bg-rose-600/10 px-4 py-3 text-rose-500 hover:bg-rose-600 hover:text-white transition-all"><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
            {filteredSeriesList.length === 0 && <div className="px-4 py-20 text-center text-xs font-bold uppercase tracking-widest text-white/35">{worksType === 'manga' ? 'Henüz hiçbir manga eserin bulunmuyor.' : 'Henüz hiçbir novel eserin bulunmuyor.'}</div>}
          </div>
        </div>
      </section>

      <AnimatePresence>
        {editingSeries && (
          <div className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden bg-black/80 p-3 sm:items-center sm:p-6">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="flex h-[75vh] w-[75vw] max-h-[75vh] max-w-[75vw] min-w-[min(92vw,56rem)] flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-zinc-900 p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="text-xl font-black uppercase italic">Seri Duzenle</div>
                <button type="button" onClick={() => setEditingSeries(null)} className="rounded-full bg-white/10 p-2 text-white/70 hover:bg-white/20 transition-all"><X size={16} /></button>
              </div>
              <div className="overflow-y-auto pr-2 custom-scrollbar">
              <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
                <div className="space-y-6">
                  <div>
                    <div className="aspect-[3/4] overflow-hidden rounded-[2rem] border border-white/10 bg-black/30 shadow-2xl">
                      {seriesDraft.coverURL ? <img src={resolveAssetUrl(seriesDraft.coverURL)} alt="Kapak" className="h-full w-full object-cover object-center" /> : <div className="flex h-full w-full items-center justify-center text-xs font-black uppercase tracking-widest text-white/25">Kapak Yok</div>}
                    </div>
                    <div className="mt-4 flex gap-2">
                       <input value={seriesDraft.coverURL} onChange={(event) => setSeriesDraft((current) => ({ ...current, coverURL: event.target.value }))} placeholder="Kapak URL..." className="flex-1 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs outline-none focus:border-orange-600 transition-all" />
                       <label className="flex cursor-pointer items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-4 transition-colors hover:bg-white/10">
                          <Upload size={18} className="text-white/40" />
                          <input type="file" className="hidden" accept="image/*" onChange={async (event) => {
                            const file = event.target.files?.[0];
                            if (!file) return;
                            try {
                              const { fileUrl } = await uploadImage(file, 'covers');
                              setSeriesDraft((current) => ({ ...current, coverURL: fileUrl }));
                              toast.success('Kapak yuklendi.');
                            } catch (error) {
                              toast.error(error instanceof Error ? error.message : 'Kapak yuklenemedi.');
                            } finally {
                              event.target.value = '';
                            }
                          }} />
                       </label>
                    </div>
                  </div>

          <div className="space-y-4">
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-widest text-white/30 mb-2 ml-1">İçerik Skalası</div>
                      <div className="grid grid-cols-1 gap-2">
                        {AGE_RATINGS.map((rating) => (
                           <div key={rating} className="group relative">
                             <button
                               type="button"
                               onClick={() => setSeriesDraft((current) => ({ ...current, ageRating: rating, adultContent: isAdultAgeRating(rating) ? true : current.adultContent }))}
                               className={cn('w-full relative rounded-xl border px-4 py-3 text-left transition-all', seriesDraft.ageRating === rating ? AGE_RATING_STYLES[rating] + ' ring-2 ring-orange-500/20' : 'border-white/5 bg-white/[0.02] text-white/40 hover:bg-white/5 hover:text-white/60')}
                             >
                                <div className="text-[10px] font-black uppercase tracking-widest">{AGE_RATING_LABELS[rating]}</div>
                             </button>
                             <div className="pointer-events-none absolute left-full top-0 z-50 ml-2 w-48 rounded-xl border border-white/10 bg-[#0b0b0b] p-3 text-[10px] font-medium leading-relaxed text-white/50 opacity-0 shadow-2xl transition-all group-hover:opacity-100">{AGE_RATING_HELPERS[rating]}</div>
                           </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <div className="text-[10px] font-black uppercase tracking-widest text-white/30 ml-1">Eser Başlığı</div>
                      <input value={seriesDraft.title} onChange={(event) => setSeriesDraft((current) => ({ ...current, title: event.target.value }))} className="w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-sm font-bold text-white outline-none focus:border-orange-600 transition-all" placeholder="Eserin tam adı" />
                    </div>
                    <div className="space-y-2">
                      <div className="text-[10px] font-black uppercase tracking-widest text-white/30 ml-1">Yayın Durumu</div>
                      <select value={seriesDraft.status} onChange={(event) => setSeriesDraft((current) => ({ ...current, status: event.target.value as SeriesStatus }))} className="w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-sm font-bold text-white outline-none focus:border-orange-600 transition-all [&>option]:bg-[#1a1a1a]">
                        {STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status.toUpperCase()}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[10px] font-black uppercase tracking-widest text-white/30 ml-1">Özet ve Açıklama</div>
                    <textarea value={seriesDraft.description} onChange={(event) => setSeriesDraft((current) => ({ ...current, description: event.target.value }))} rows={6} className="w-full resize-none rounded-3xl border border-white/10 bg-white/5 px-5 py-4 text-sm leading-relaxed text-white/80 outline-none focus:border-orange-600 transition-all" placeholder="Hikaye hakkında kısa bilgi..." />
                  </div>

                  <div className="grid gap-6 md:grid-cols-2">
                    <div>
                      <div className="mb-3 flex items-center justify-between px-1">
                        <div className="text-[10px] font-black uppercase tracking-widest text-white/30">Kategoriler</div>
                        <div className="text-[9px] font-bold text-orange-500/50">{seriesDraft.categoryIds.length}/4</div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                          {tags.filter((tag) => tag.type === 'category').map((tag) => (
                           <button key={tag.id} type="button" onClick={() => setSeriesDraft((current) => ({ ...current, categoryIds: current.categoryIds.includes(tag.id) ? current.categoryIds.filter((item) => item !== tag.id) : current.categoryIds.length >= 4 ? current.categoryIds : [...current.categoryIds, tag.id] }))} className={cn('rounded-lg border px-3 py-2 text-[10px] font-black uppercase tracking-widest transition-all', seriesDraft.categoryIds.includes(tag.id) ? 'border-orange-500 bg-orange-600/20 text-orange-400' : 'border-white/5 bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60')}>
                             {tag.name}
                           </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-3 px-1 text-[10px] font-black uppercase tracking-widest text-white/30">Etiketler</div>
                      <div className="flex flex-wrap gap-2">
                        {tags.filter((tag) => tag.type === 'hashtag').map((tag) => (
                           <button key={tag.id} type="button" onClick={() => setSeriesDraft((current) => ({ ...current, tagIds: current.tagIds.includes(tag.id) ? current.tagIds.filter((item) => item !== tag.id) : [...current.tagIds, tag.id] }))} className={cn('rounded-lg border px-3 py-2 text-[10px] font-black uppercase tracking-widest transition-all', seriesDraft.tagIds.includes(tag.id) ? 'border-orange-500 bg-orange-600/20 text-orange-400' : 'border-white/5 bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60')}>
                             {tag.name}
                           </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-1">
                     <div className="space-y-4 rounded-3xl border border-white/5 bg-white/[0.02] p-6">
                        <div className="mb-4 flex items-center justify-between px-1">
                          <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Yasal Bilgiler & Lisans</div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-1 md:w-1/2">
                           {COPYRIGHT_OPTIONS.map((option) => (
                            <div key={option.value} className="group relative">
                               <button type="button" onClick={() => setSeriesDraft((current) => ({ ...current, copyrightType: option.value }))} className={cn('w-full rounded-2xl border px-6 py-4 text-left transition-all', seriesDraft.copyrightType === option.value ? 'border-orange-500 bg-orange-600/10 text-orange-400 ring-2 ring-orange-500/20' : 'border-white/5 bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60')}>
                                 <div className="text-sm font-black uppercase tracking-widest">{option.label}</div>
                               </button>
                               <div className="pointer-events-none absolute left-full top-0 z-50 ml-3 w-64 rounded-2xl border border-white/10 bg-[#0b0b0b] p-4 text-[10px] font-medium leading-relaxed text-white/50 opacity-0 shadow-2xl transition-all group-hover:opacity-100">"Tüm Hakları Saklıdır" dışında seçim yapmadan önce lisans şartlarını bildiğinizden emin olun.</div>
                            </div>
                           ))}
                        </div>
                     </div>
                  </div>

                  <div className="rounded-3xl border border-white/5 bg-white/[0.02] p-6">
                    <div className="mb-4 text-[10px] font-black uppercase tracking-widest text-white/40 px-1">Rol ve Katkıda Bulunanlar</div>
                    <div className="grid gap-3 sm:grid-cols-1 md:grid-cols-2">
                      {seriesDraft.contributors.map((contributor, index) => {
                        const options = getContributorOptions(contributor.role);
                        return (
                          <div key={contributor.role} className="flex flex-col gap-2 rounded-2xl border border-white/5 bg-black/40 p-4">
                            <div className="text-[9px] font-black uppercase tracking-[0.2em] text-orange-500/60 ml-1">{contributor.role}</div>
                            <select value={contributor.userId} onChange={(event) => setSeriesDraft((current) => ({ ...current, contributors: current.contributors.map((item, itemIndex) => itemIndex === index ? { ...item, userId: event.target.value, userName: options.find((entry) => entry.uid === event.target.value)?.displayName || '' } : item) }))} className="w-full rounded-xl border border-white/5 form-select bg-white/5 px-4 py-2.5 text-xs text-white/90 outline-none focus:border-orange-600 [&>option]:bg-[#1a1a1a]">
                              <option value="">BOŞ (SEÇİLMEMİŞ)</option>
                              {options.map((entry) => <option key={entry.uid} value={entry.uid}>{entry.displayName}</option>)}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                    <button type="button" onClick={() => void saveSeriesEdit()} className="mt-8 flex w-full items-center justify-center gap-3 rounded-[2rem] bg-orange-600 py-5 text-sm font-black uppercase tracking-widest text-white shadow-xl shadow-orange-600/30 hover:bg-orange-500 hover:scale-[1.01] transition-all">
                      <Save size={18} />
                      Değişiklikleri Kaydet
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedSeries && (
          <div className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden bg-black/80 p-3 sm:items-center sm:p-6">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="flex h-[75vh] w-[75vw] max-h-[75vh] max-w-[75vw] min-w-[min(92vw,60rem)] flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-zinc-900 p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Link to={`/series/${selectedSeries.id}`} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-2 text-xl font-black uppercase italic text-white hover:text-orange-300">
                    <span className="truncate">{selectedSeries.title}</span>
                    <ExternalLink size={14} className="shrink-0" />
                  </Link>
                  <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.24em] text-white/40">Bolum Yonetimi</div>
                </div>
                <button type="button" onClick={() => setSelectedSeries(null)} className="rounded-full bg-white/10 p-2 text-white/70"><X size={16} /></button>
              </div>
              <div className="grid flex-1 gap-4 overflow-hidden xl:grid-cols-[minmax(0,1.6fr)_minmax(22rem,0.8fr)]">
                <div className="overflow-x-auto rounded-[1.5rem] border border-white/10 custom-scrollbar">
                  <div className="data-table-width min-w-[800px]">
                    <div className="grid grid-cols-[40px_80px_minmax(0,1.5fr)_110px_90px_minmax(250px,auto)] gap-4 border-b border-white/10 bg-white/[0.04] px-5 py-5 text-[10px] font-black uppercase tracking-[0.22em] text-white/35">
                      <div />
                      <div className="text-center">Kayıt</div>
                      <div>Başlık / İçerik</div>
                      <div className="text-center">Durum</div>
                      <div className="text-center">Okuma</div>
                      <div className="text-right px-4">İşlemler</div>
                    </div>
                    <div className="max-h-full divide-y divide-white/10 overflow-y-auto">
                      {chapters.map((chapter) => (
                        <div key={chapter.id} draggable onDragStart={() => setDragChapterId(chapter.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => void reorderChapterList(chapter.id)} className="grid grid-cols-[40px_80px_minmax(0,1.5fr)_110px_90px_minmax(250px,auto)] gap-4 px-5 py-5 transition-colors hover:bg-white/[0.02]">
                          <div className="flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing"><GripVertical size={18} className="text-white/20" /></div>
                          <div className="py-1 flex flex-col items-center justify-center border-r border-white/5 pr-4">
                            <div className="text-sm font-black text-white/80">#{String((chapter.sortOrder || chapters.findIndex((item) => item.id === chapter.id) + 1)).padStart(2, '0')}</div>
                            <div className="mt-1 text-[8px] font-black uppercase tracking-widest text-white/20">{chapter.shortId || 'DRAFT'}</div>
                          </div>
                          <div className="min-w-0 py-1">
                            <div className="flex items-center gap-2">
                              <div className="truncate text-sm font-black uppercase tracking-tight text-white">{chapter.title || `BÖLÜM ${chapter.sortOrder || chapters.findIndex((item) => item.id === chapter.id) + 1}`}</div>
                              {chapter.isLocked && <span className="inline-flex items-center gap-1 rounded-full bg-orange-600/10 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-orange-400"><Lock size={8} />Kilitli</span>}
                            </div>
                            <div className="mt-1 line-clamp-1 text-[10px] text-white/30 italic">
                              {selectedSeries?.type === 'manga'
                                ? `${chapter.content.length} Görsel Dosyası`
                                : chapter.content[0]?.slice(0, 80) + '...'}
                            </div>
                          </div>
                          <div className="flex items-center justify-center py-1">
                            <span className={cn('rounded-full px-2 py-1 text-[9px] font-black uppercase tracking-widest', 
                              chapter.isPublished ? 'bg-emerald-600/10 text-emerald-400' : 
                              chapter.scheduledPublishAt ? 'bg-sky-600/10 text-sky-400' : 'bg-amber-600/10 text-amber-400'
                            )}>
                              {chapter.isPublished ? 'Yayında' : chapter.scheduledPublishAt ? 'Planlı' : 'Taslak'}
                            </span>
                          </div>
                          <div className="flex items-center justify-center gap-1.5 py-1 text-xs font-black text-white/40">
                             <Eye size={14} className="text-orange-500/50" />
                             {chapter.viewCount}
                          </div>
                          <div className="flex items-center justify-end gap-2 py-1">
                            <button type="button" onClick={() => openChapterEditor(chapter)} className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-white/60 hover:bg-white/10 transition-all"><Pencil size={14} /></button>
                            <button type="button" onClick={() => void toggleChapterLock(chapter, !chapter.isLocked)} className={cn('rounded-xl border p-2.5 transition-all', chapter.isLocked ? 'border-orange-500/50 bg-orange-600/10 text-orange-400' : 'border-white/10 bg-white/5 text-white/30 hover:bg-white/10')}>
                              {chapter.isLocked ? <Lock size={14} /> : <LockOpen size={14} />}
                            </button>
                            <button type="button" onClick={() => void toggleChapterPublish(chapter, !chapter.isPublished)} className={cn('rounded-xl px-4 py-2.5 text-[10px] font-black uppercase tracking-widest transition-all', chapter.isPublished ? 'bg-amber-500 text-black' : 'bg-emerald-600 text-white')}>{chapter.isPublished ? 'GİZLE' : 'YAYINLA'}</button>
                            <button type="button" onClick={() => void removeChapter(chapter.id)} className="rounded-xl bg-rose-950/20 p-2.5 text-rose-500 hover:bg-rose-600 hover:text-white transition-all"><Trash2 size={14} /></button>
                          </div>
                        </div>
                      ))}
                      {chapters.length === 0 && <div className="px-4 py-16 text-center text-xs font-bold uppercase tracking-widest text-white/35">Henüz bölüm eklenmemiş.</div>}
                    </div>
                  </div>
                </div>
                <div className="space-y-4 overflow-y-auto rounded-[1.5rem] border border-white/10 bg-white/5 p-4 sm:p-5">
                  <div className="text-sm font-black uppercase italic">Bolum Islemleri</div>
                  <div className="grid gap-3">
                    <button type="button" onClick={() => openChapterEditor()} className="flex items-center justify-center gap-2 rounded-2xl bg-orange-600 px-4 py-3 text-sm font-black uppercase tracking-widest text-white">
                      <PlusCircle size={16} />
                      Bolum Ekle
                    </button>
                    <button type="button" onClick={() => setShowLockActions((current) => !current)} className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-black uppercase tracking-widest text-white">
                      <Lock size={16} />
                      Kilitle
                    </button>
                    {showLockActions && (
                      <div className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                        <button type="button" onClick={() => void setBulkLockState(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-black uppercase tracking-widest text-white">
                          <Lock size={16} />
                          Tumunu Kilitle
                        </button>
                        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                          <div className="text-[10px] font-black uppercase tracking-widest text-white/40">Esnek Kilitleme</div>
                          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)] gap-2">
                            <input value={lockRangeStart} onChange={(event) => setLockRangeStart(event.target.value)} placeholder="20" className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none" />
                            <div className="flex items-center justify-center text-white/35">-</div>
                            <input value={lockRangeEnd} onChange={(event) => setLockRangeEnd(event.target.value)} placeholder="50" className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none" />
                          </div>
                          <button type="button" onClick={() => void setFlexibleLockRange()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-[11px] font-black uppercase tracking-widest text-white">
                            <Lock size={14} />
                            Araligi Kilitle
                          </button>
                        </div>
                        <button type="button" onClick={() => void setBulkLockState(false)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-black uppercase tracking-widest text-white">
                          <LockOpen size={16} />
                          Tum Kilitleri Ac
                        </button>
                      </div>
                    )}
                    <div className="relative">
                      {selectedSeries.type === 'novel' && <button type="button" onClick={() => setExportMenuOpen((current) => !current)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-black uppercase tracking-widest text-white">
                        <Download size={16} />
                        Disa Aktar
                      </button>}
                      {selectedSeries.type === 'novel' && exportMenuOpen && (
                        <div className="absolute left-0 right-0 top-full z-20 mt-2 rounded-2xl border border-white/10 bg-[#111111] p-2 shadow-2xl">
                          {(['txt', 'epub', 'docx'] as const).map((format) => (
                            <button
                              key={format}
                              type="button"
                              onClick={() => {
                                setExportMenuOpen(false);
                                void exportNovel(selectedSeries, format);
                              }}
                              className="flex w-full items-center justify-center rounded-xl px-4 py-3 text-[10px] font-black uppercase tracking-[0.22em] text-white/80 hover:bg-white/10 hover:text-white"
                            >
                              {format}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button type="button" onClick={() => setChapters((current) => [...current].sort((a, b) => Number(a.sortOrder || a.number) - Number(b.sortOrder || b.number)))} className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-black uppercase tracking-widest text-white">
                      Sirayi Tazele
                    </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSeries(null);
                    setShowLockActions(false);
                    setLockRangeStart('');
                    setLockRangeEnd('');
                  }}
                  className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-black uppercase tracking-widest text-white/75"
                >
                  Kapat
                </button>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-xs leading-6 text-white/50">
                    <div className="flex items-center gap-2 font-black uppercase tracking-widest text-white/70"><BookOpen size={14} className="text-orange-400" />Ipuclari</div>
                    <div className="mt-2">Taslak bolumler okuyucuda gorunmez. Duzenle veya bolum ekle ile acilan popup uzerinden taslak ya da yayin sec.</div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <ChapterEditorModal
        open={Boolean(selectedSeries && showChapterEditor)}
        onClose={() => setShowChapterEditor(false)}
        title={chapterDraft.id ? 'Bolum Duzenle' : 'Yeni Bolum'}
        subtitle={selectedSeries?.title}
        footer={
          <>
            <button type="button" onClick={() => void saveChapter(false)} className="flex-1 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-black uppercase tracking-widest text-white">Taslak Kaydet</button>
            <button type="button" onClick={() => void saveChapter(true)} className="flex-1 rounded-2xl bg-orange-600 px-4 py-3 text-sm font-black uppercase tracking-widest text-white">Yayinla</button>
          </>
        }
      >
        <div className="space-y-4">
          <input type="number" value={chapterDraft.number} onChange={(event) => setChapterDraft((current) => ({ ...current, number: Number(event.target.value || 1) }))} className="w-full rounded-2xl border border-white/10 form-select bg-black/30 px-4 py-3 text-sm outline-none" placeholder="Kayit No" />
          <input value={chapterDraft.title} onChange={(event) => setChapterDraft((current) => ({ ...current, title: event.target.value }))} className="w-full rounded-2xl border border-white/10 form-select bg-black/30 px-4 py-3 text-sm outline-none" placeholder="Bolum Basligi" />
          <input type="datetime-local" value={chapterSchedule} onChange={(event) => setChapterSchedule(event.target.value)} className="w-full rounded-2xl border border-white/10 form-select bg-black/30 px-4 py-3 text-sm outline-none" />
          <label className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/75">
            <span className="inline-flex items-center gap-2 font-black uppercase tracking-widest"><Lock size={14} className="text-orange-400" />Bolum Kilidi</span>
            <input type="checkbox" checked={chapterDraft.isLocked} onChange={(event) => setChapterDraft((current) => ({ ...current, isLocked: event.target.checked }))} className="h-4 w-4" />
          </label>
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="mb-2 text-[10px] font-black uppercase tracking-[0.24em] text-white/40">Rol Secimleri</div>
            <div className="space-y-2">
              {chapterDraft.contributors.map((contributor, index) => {
                const options = getContributorOptions(contributor.role);
                return (
                  <div key={contributor.role} className="grid grid-cols-[110px_minmax(0,1fr)] gap-2">
                    <div className="flex items-center rounded-xl bg-white/5 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white/55">{contributor.role}</div>
                    <select value={contributor.userId} onChange={(event) => setChapterDraft((current) => ({ ...current, contributors: current.contributors.map((item, itemIndex) => itemIndex === index ? { ...item, userId: event.target.value, userName: options.find((entry) => entry.uid === event.target.value)?.displayName || '' } : item) }))} className="min-w-0 rounded-xl border border-white/10 form-select bg-white/5 px-3 py-2 text-xs outline-none [&>option]:bg-[#0b0b0b]">
                      <option value="">Sec</option>
                      {options.map((entry) => <option key={entry.uid} value={entry.uid}>{entry.displayName}</option>)}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
          {selectedSeries?.type === 'manga' ? (
            <textarea value={chapterDraft.content} onChange={(event) => setChapterDraft((current) => ({ ...current, content: event.target.value }))} rows={12} className="w-full resize-none rounded-2xl border border-white/10 form-select bg-black/30 px-4 py-3 text-sm outline-none" placeholder="Her satira bir gorsel URL gelecek sekilde yapistir." />
          ) : (
            <ChapterTextEditor value={chapterDraft.content} onChange={(value) => setChapterDraft((current) => ({ ...current, content: value }))} />
          )}
        </div>
      </ChapterEditorModal>
    </div>
  );
}

