import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useDropzone } from 'react-dropzone';
import JSZip from 'jszip';
import { BookOpen, CheckCircle2, GripVertical, Image as ImageIcon, Loader2, PlusCircle, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import type { AgeRating, Chapter, ContributorRole, CopyrightType, RoleDirectoryUser, Series, SeriesContributor, SeriesStatus, SeriesType, Tag } from '../types';
import { AGE_RATINGS } from '../constants';
import { AGE_RATING_HELPERS, AGE_RATING_LABELS, AGE_RATING_STYLES, isAdultAgeRating } from '../lib/contentRatings';
import { cn } from '../lib/utils';
import { resolveAssetUrl } from '../lib/r2Client';
import { uploadImage } from '../lib/uploadService';
import { api } from '../lib/api';
import { useSession } from '../lib/useSession';
import { canUploadMangaRole, canUploadNovelRole, canUseUploadStudioRole } from '../lib/roles';
import ChapterEditorModal from '../components/chapter/ChapterEditorModal';
import ChapterTextEditor from '../components/chapter/ChapterTextEditor';

type UploadTab = 'chapters' | 'series';
type ItemStatus = 'pending' | 'uploading' | 'done' | 'error';
type QueueItem = {
  id: string;
  preview: string;
  blob: Blob;
  name: string;
  status: ItemStatus;
  fileUrl?: string;
  error?: string;
};

const getUploadDraftKey = (seriesId: string) => `uploadstudio:chapter-draft:${seriesId || 'global'}`;

const COPYRIGHT_OPTIONS: Array<{ value: CopyrightType; label: string; description: string }> = [
  { value: 'all_rights_reserved', label: 'Tum Haklari Saklidir', description: 'Standart telif korumasi uygulanir.' },
  { value: 'creative_commons', label: 'Creative Commons', description: 'Esnek paylasim lisansi uygulanir.' },
];

const STATUS_OPTIONS: SeriesStatus[] = ['devam ediyor', 'bırakıldı', 'tamamlandı'];
const CONTRIBUTOR_ROLE_MAP: Record<SeriesType, ContributorRole[]> = {
  manga: ['dizgici', 'çevirmen', 'editör', 'uploader'],
  novel: ['çevirmen', 'yazar'],
};
const DEFAULT_CONTRIBUTOR_SHARE_MAP: Record<SeriesType, Record<ContributorRole, number>> = {
  manga: { dizgici: 25, çevirmen: 25, editör: 25, uploader: 25, yazar: 0 },
  novel: { çevirmen: 50, yazar: 50, dizgici: 0, editör: 0, uploader: 0 },
};
const buildDefaultContributors = (type: SeriesType, users: RoleDirectoryUser[], currentUser?: { uid: string; displayName: string; roles: string[] } | null, shareMap: Record<ContributorRole, number> = DEFAULT_CONTRIBUTOR_SHARE_MAP[type]) =>
  CONTRIBUTOR_ROLE_MAP[type].map((role) => {
    const match =
      users.find((item) => item.uid === currentUser?.uid && item.roles.includes(role as any)) ||
      users.find((item) => item.roles.includes(role as any));
    return {
      role,
      userId: match?.uid || '',
      userName: match?.displayName || '',
      sharePercent: Number(shareMap[role] || 0),
    };
  });
const buildChapterContributors = (series: Series, shareMap: Record<ContributorRole, number>) =>
  CONTRIBUTOR_ROLE_MAP[series.type].map((role) => {
    const existing = series.contributors?.find((item) => item.role === role);
    return {
      role,
      userId: existing?.userId || '',
      userName: existing?.userName || '',
      sharePercent: Number(existing?.sharePercent ?? shareMap[role] ?? 0),
    };
  });
const syncContributorShares = (contributors: SeriesContributor[], nextDefaults: Record<string, number>) =>
  contributors.map((item) => ({ ...item, sharePercent: Number(nextDefaults[item.role] ?? item.sharePercent ?? 0) }));
const SERIES_TYPE_LABEL: Record<SeriesType, string> = {
  manga: 'MANGA',
  novel: 'NOVEL',
};

export default function UploadStudio() {
  const { user } = useSession();
  const [tags, setTags] = useState<Tag[]>([]);
  const [seriesList, setSeriesList] = useState<Series[]>([]);
  const [roleDirectory, setRoleDirectory] = useState<RoleDirectoryUser[]>([]);
  const [shareDefaults, setShareDefaults] = useState<Record<ContributorRole, number>>({ dizgici: 25, çevirmen: 25, editör: 25, uploader: 25, yazar: 50 });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<UploadTab>('chapters');
  const [creatingSeries, setCreatingSeries] = useState(false);
  const [creatingChapter, setCreatingChapter] = useState(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showAgreementModal, setShowAgreementModal] = useState(false);
  const [showChapterEditor, setShowChapterEditor] = useState(false);
  const dragIndexRef = useRef<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);

  const [seriesForm, setSeriesForm] = useState({
    title: '',
    description: '',
    coverURL: '',
    categoryIds: [] as string[],
    tagIds: [] as string[],
    copyrightType: 'all_rights_reserved' as CopyrightType,
    adultContent: false,
    status: 'devam ediyor' as SeriesStatus,
    type: 'manga' as SeriesType,
    ageRating: 'guided_13' as AgeRating,
    acceptedAgreement: false,
    contributors: [] as SeriesContributor[],
  });
  const [chapterForm, setChapterForm] = useState({
    seriesId: '',
    number: 1,
    title: '',
    novelText: '',
    scheduledPublishAt: '',
    contributors: [] as SeriesContributor[],
  });

  const canUploadManga = canUploadMangaRole(user);
  const canUploadNovel = canUploadNovelRole(user);
  const canUseUploadStudio = canUseUploadStudioRole(user);

  const loadData = async () => {
    setLoading(true);
    try {
      const [tagsRes, seriesRes, roleRes, settingsRes] = await Promise.all([api.getTags(), api.getSeries(), api.getRoleDirectory(), api.getSettings()]);
      setTags(tagsRes.items);
      setSeriesList(seriesRes.items);
      setRoleDirectory(roleRes.items);
      const systemConfig = settingsRes.settings.systemConfig;
      const shareDefaults = {
        dizgici: Number(systemConfig?.mangaShareDizgici || 25),
        çevirmen: Number(systemConfig?.novelShareCevirmen || systemConfig?.mangaShareCevirmen || 25),
        editör: Number(systemConfig?.mangaShareEditor || 25),
        uploader: Number(systemConfig?.mangaShareUploader || 25),
        yazar: Number(systemConfig?.novelShareYazar || 50),
      };
      setShareDefaults(shareDefaults);
      setSeriesForm((current) => ({
        ...current,
        contributors: current.contributors.length ? syncContributorShares(current.contributors, shareDefaults) : buildDefaultContributors(current.type, roleRes.items, user, shareDefaults),
      }));
    } catch (error) {
      console.error(error);
      toast.error('Yukleme alani acilirken hata olustu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (canUploadNovel && !canUploadManga) {
      setSeriesForm((current) => ({ ...current, type: 'novel' }));
    } else if (canUploadManga && !canUploadNovel) {
      setSeriesForm((current) => ({ ...current, type: 'manga' }));
    }
  }, [canUploadManga, canUploadNovel]);

  useEffect(() => {
    if (!roleDirectory.length) return;
    setSeriesForm((current) => {
      const nextRoles = CONTRIBUTOR_ROLE_MAP[current.type];
      const hasSameShape =
        current.contributors.length === nextRoles.length &&
        current.contributors.every((item) => nextRoles.includes(item.role));
      if (hasSameShape) return current;
      return {
        ...current,
        contributors: buildDefaultContributors(current.type, roleDirectory, user, shareDefaults),
      };
    });
  }, [roleDirectory, user, seriesForm.type, shareDefaults]);

  const availableSeries = useMemo(
    () =>
      seriesList.filter((series) => {
        if (series.type === 'manga' && !canUploadManga) return false;
        if (series.type === 'novel' && !canUploadNovel) return false;
        return true;
      }),
    [canUploadManga, canUploadNovel, seriesList],
  );
  const groupedAvailableSeries = useMemo(
    () => ({
      manga: availableSeries.filter((series) => series.type === 'manga'),
      novel: availableSeries.filter((series) => series.type === 'novel'),
    }),
    [availableSeries],
  );

  useEffect(() => {
    if (!chapterForm.seriesId && availableSeries.length > 0) {
      setChapterForm((current) => ({ ...current, seriesId: availableSeries[0].id }));
    }
  }, [availableSeries, chapterForm.seriesId]);

  const selectedSeries = availableSeries.find((series) => series.id === chapterForm.seriesId) || null;
  const getContributorOptions = useCallback((role: ContributorRole) => roleDirectory.filter((entry) => entry.roles.includes(role as any)), [roleDirectory]);

  useEffect(() => {
    if (!selectedSeries) return;
    const savedDraft = window.localStorage.getItem(getUploadDraftKey(selectedSeries.id));
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft) as typeof chapterForm;
        setChapterForm((current) => ({ ...current, ...parsed, seriesId: selectedSeries.id }));
        return;
      } catch {}
    }
    api.getChapters(selectedSeries.id, { manage: true }).then((response) => {
      const last = [...response.items].sort((a, b) => b.number - a.number)[0];
      setChapterForm((current) => ({
        ...current,
        number: last ? last.number + 1 : 1,
        contributors: buildChapterContributors(selectedSeries, shareDefaults),
      }));
    }).catch(console.error);
  }, [selectedSeries?.id, shareDefaults]);

  useEffect(() => {
    if (!selectedSeries || !showChapterEditor) return;
    window.localStorage.setItem(getUploadDraftKey(selectedSeries.id), JSON.stringify(chapterForm));
  }, [chapterForm, selectedSeries, showChapterEditor]);

  const makeQueueItems = (blobs: Array<{ blob: Blob; name: string }>) =>
    blobs.map(({ blob, name }) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      preview: URL.createObjectURL(blob),
      blob,
      name,
      status: 'pending' as const,
    }));

  const addBlobsToQueue = useCallback((blobs: Array<{ blob: Blob; name: string }>) => {
    const newItems = makeQueueItems(blobs);
    setQueue((current) => [...current, ...newItems]);
    return newItems;
  }, []);

  const processAndUploadAll = async (itemsToProcess?: QueueItem[]) => {
    const pending = itemsToProcess || queue.filter((item) => item.status === 'pending');
    if (!pending.length) return;
    setIsProcessing(true);
    let errorCount = 0;

    for (const item of pending) {
      setQueue((current) => current.map((entry) => (entry.id === item.id ? { ...entry, status: 'uploading' } : entry)));
      try {
        const { fileUrl } = await uploadImage(item.blob, 'chapters');
        setQueue((current) => current.map((entry) => (entry.id === item.id ? { ...entry, status: 'done', fileUrl } : entry)));
      } catch (error) {
        errorCount += 1;
        const message = error instanceof Error ? error.message : 'Yukleme basarisiz';
        setQueue((current) => current.map((entry) => (entry.id === item.id ? { ...entry, status: 'error', error: message } : entry)));
      }
    }

    setIsProcessing(false);
    if (errorCount > 0) toast.error(`${errorCount} gorsel yuklenemedi.`);
    else toast.success('Tum gorseller yuklendi.');
  };

  const onDropFiles = useCallback((accepted: File[]) => {
    const images = accepted.filter((file) => file.type.startsWith('image/'));
    if (!images.length) return;
    const newItems = addBlobsToQueue(images.map((file) => ({ blob: file, name: file.name })));
    void processAndUploadAll(newItems);
  }, [addBlobsToQueue]);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop: onDropFiles,
    accept: { 'image/*': [] },
    noClick: true,
  } as any);

  const handleZipUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const zip = await new JSZip().loadAsync(file);
      const entries: { name: string; blob: Blob }[] = [];
      await Promise.all(
        Object.keys(zip.files).map(async (filename) => {
          const entry = zip.files[filename];
          if (entry.dir || !/\.(jpe?g|png|webp)$/i.test(filename)) return;
          entries.push({ name: filename, blob: await entry.async('blob') });
        }),
      );
      const sorted = entries.sort((a, b) => Number(a.name.match(/\d+/)?.[0] || 0) - Number(b.name.match(/\d+/)?.[0] || 0));
      const newItems = addBlobsToQueue(sorted);
      toast.success(`${sorted.length} gorsel kuyruga eklendi.`);
      await processAndUploadAll(newItems);
    } catch (error) {
      console.error(error);
      toast.error('ZIP acilirken hata olustu.');
    }
    event.target.value = '';
  };

  const handleSeriesSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!seriesForm.acceptedAgreement) {
      toast.error('Sozlesmeyi kabul etmelisin.');
      return;
    }
    setCreatingSeries(true);
    try {
      const response = await api.createSeries(seriesForm);
      setSeriesList((current) => [response.series, ...current]);
      setChapterForm((current) => ({ ...current, seriesId: response.series.id, number: 1 }));
      setSeriesForm({
        title: '',
        description: '',
        coverURL: '',
        categoryIds: [],
        tagIds: [],
        copyrightType: 'all_rights_reserved',
        adultContent: false,
        status: 'devam ediyor',
        type: canUploadNovel && !canUploadManga ? 'novel' : 'manga',
        ageRating: 'guided_13',
        acceptedAgreement: false,
        contributors: buildDefaultContributors(canUploadNovel && !canUploadManga ? 'novel' : 'manga', roleDirectory, user, shareDefaults),
      });
      toast.success('Seri olusturuldu.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Seri olusturulamadi.');
    } finally {
      setCreatingSeries(false);
    }
  };

  const submitChapter = async (isPublished: boolean) => {
    if (!selectedSeries) {
      toast.error('Once bir seri sec.');
      return;
    }
    if (chapterForm.contributors.some((item) => !item.userId)) {
      toast.error('Tum roller icin bir kullanici secmelisin.');
      return;
    }

    setCreatingChapter(true);
    try {
      const content =
        selectedSeries.type === 'novel'
          ? [chapterForm.novelText]
          : queue.filter((item) => item.status === 'done' && item.fileUrl).map((item) => item.fileUrl!) as string[];

      if (!content.length) {
        toast.error(selectedSeries.type === 'novel' ? 'Bolum metni bos olamaz.' : 'En az bir gorsel yuklemelisin.');
        setCreatingChapter(false);
        return;
      }

      await api.createChapter(selectedSeries.id, {
        number: chapterForm.number,
        title: chapterForm.title,
        content,
        isPublished,
        scheduledPublishAt: chapterForm.scheduledPublishAt || null,
        contributors: chapterForm.contributors,
      });
      window.localStorage.removeItem(getUploadDraftKey(selectedSeries.id));
      setSeriesList((current) =>
        current.map((item) =>
          item.id === selectedSeries.id
            ? { ...item, chapterCount: item.chapterCount + 1, updatedAt: new Date().toISOString() }
            : item,
        ),
      );
      setQueue([]);
      setChapterForm((current) => ({ ...current, title: '', novelText: '', scheduledPublishAt: '', number: current.number + 1, contributors: buildChapterContributors(selectedSeries, shareDefaults) }));
      toast.success(isPublished ? (chapterForm.scheduledPublishAt ? 'Bolum planlandi.' : 'Bolum yayina alindi.') : 'Bolum taslak olarak kaydedildi.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Bolum eklenemedi.');
    } finally {
      setCreatingChapter(false);
    }
  };

  const handleChapterSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await submitChapter(true);
  };

  const onDragStart = (index: number) => {
    dragIndexRef.current = index;
  };
  const onDragOver = (event: DragEvent, index: number) => {
    event.preventDefault();
    setDragOverIndex(index);
  };
  const onDropReorder = (event: DragEvent, dropIndex: number) => {
    event.preventDefault();
    const dragIndex = dragIndexRef.current;
    if (dragIndex === null || dragIndex === dropIndex) {
      setDragOverIndex(null);
      return;
    }
    setQueue((current) => {
      const next = [...current];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(dropIndex, 0, moved);
      return next;
    });
    dragIndexRef.current = null;
    setDragOverIndex(null);
  };

  if (!user) return <Navigate to="/" replace />;
  if (!canUseUploadStudio) return <Navigate to="/" replace />;
  if (loading) return <div className="flex h-[60vh] items-center justify-center"><div className="h-12 w-12 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" /></div>;

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setActiveTab('chapters')} className={cn('rounded-full px-5 py-3 text-xs font-black uppercase tracking-widest', activeTab === 'chapters' ? 'bg-orange-600 text-white' : 'bg-white/5 text-white/50')}>
          Bolum Ekle
        </button>
        <button type="button" onClick={() => setActiveTab('series')} className={cn('rounded-full px-5 py-3 text-xs font-black uppercase tracking-widest', activeTab === 'series' ? 'bg-orange-600 text-white' : 'bg-white/5 text-white/50')}>
          Seri Olustur
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'chapters' ? (
          <motion.div key="chapters" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6 rounded-[2.5rem] border border-white/10 bg-white/[0.03] p-6">
            <div className="space-y-6">
              <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-6">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-black uppercase tracking-[0.32em] text-white/40">Bolum Workspace</div>
                    <div className="mt-3 truncate text-3xl font-black uppercase italic text-white">{selectedSeries?.title || 'Seri Sec'}</div>
                    <p className="mt-2 text-sm leading-7 text-white/55">
                      {selectedSeries ? `${selectedSeries.type.toUpperCase()} editoru hazır. Bolum yuklemek icin 'Ekle' butonunu kullanabilirsin.` : 'Devam etmek icin bir seri sec.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowChapterEditor(true)}
                    disabled={!selectedSeries}
                    className="shrink-0 rounded-2xl bg-orange-600 px-8 py-4 text-xs font-black uppercase tracking-[0.24em] text-white transition-transform hover:scale-105 active:scale-95 disabled:opacity-50"
                  >
                    Ekle
                  </button>
                </div>

                <div className="mt-8 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-black/40 p-5">
                    <div className="text-[10px] font-black uppercase tracking-[0.24em] text-white/35">Kayit No</div>
                    <div className="mt-2 text-2xl font-black">{chapterForm.number}</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/40 p-5">
                    <div className="text-[10px] font-black uppercase tracking-[0.24em] text-white/35">Tur</div>
                    <div className="mt-2 text-2xl font-black">{selectedSeries ? SERIES_TYPE_LABEL[selectedSeries.type] : '-'}</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/40 p-5">
                    <div className="text-[10px] font-black uppercase tracking-[0.24em] text-white/35">Son Yukleme Tarihi</div>
                    <div className="mt-2 text-sm font-black text-white/70">
                      {selectedSeries?.updatedAt ? new Date(selectedSeries.updatedAt).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {(['manga', 'novel'] as SeriesType[]).map((type) => (
                  <div key={type} className="rounded-[2.5rem] border border-white/10 bg-white/[0.04] p-6">
                    <div className="flex items-center justify-between gap-3 border-b border-white/5 pb-4">
                      <div className="text-[10px] font-black uppercase tracking-[0.32em] text-white/40">{SERIES_TYPE_LABEL[type]} Serileri</div>
                      <div className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-white/40">{groupedAvailableSeries[type].length} Adet</div>
                    </div>
                    <div className="mt-4 grid gap-3 max-h-[400px] overflow-y-auto pr-1">
                      {groupedAvailableSeries[type].length > 0 ? (
                        groupedAvailableSeries[type].map((series) => (
                          <button
                            key={series.id}
                            type="button"
                            onClick={() => setChapterForm((current) => ({ ...current, seriesId: series.id }))}
                            className={cn(
                              'group flex items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-all',
                              selectedSeries?.id === series.id
                                ? 'border-orange-500/60 bg-orange-600/10'
                                : 'border-white/5 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]',
                            )}
                          >
                            <div className="min-w-0">
                              <div className="truncate text-sm font-black uppercase italic text-white group-hover:text-orange-400">{series.title}</div>
                              <div className="mt-1 flex items-center gap-3 text-[9px] font-bold uppercase tracking-widest text-white/30">
                                <span>{series.chapterCount} bolum</span>
                                <span className="h-1 w-1 rounded-full bg-white/10" />
                                <span>{series.updatedAt ? new Date(series.updatedAt).toLocaleDateString('tr-TR') : '-'}</span>
                              </div>
                            </div>
                            <BookOpen size={16} className={cn('shrink-0 transition-colors', selectedSeries?.id === series.id ? 'text-orange-500' : 'text-white/10')} />
                          </button>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-white/5 p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/20">
                          Seri bulunamadı
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.form key="series" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} onSubmit={handleSeriesSubmit} className="space-y-6 rounded-[2.5rem] border border-white/10 bg-white/[0.03] p-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.28em] text-white/40">Baslik</label>
                  <input required value={seriesForm.title} onChange={(event) => setSeriesForm((current) => ({ ...current, title: event.target.value }))} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.28em] text-white/40">Aciklama</label>
                  <textarea required rows={5} value={seriesForm.description} onChange={(event) => setSeriesForm((current) => ({ ...current, description: event.target.value }))} className="w-full resize-y rounded-[2rem] border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[0.8fr_0.8fr_1.4fr]">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.28em] text-white/40">Tur</label>
                    <select value={seriesForm.type} onChange={(event) => setSeriesForm((current) => ({ ...current, type: event.target.value as SeriesType }))} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" disabled={canUploadManga !== canUploadNovel}>
                      {canUploadManga && <option value="manga">Manga</option>}
                      {canUploadNovel && <option value="novel">Novel</option>}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.28em] text-white/40">Durum</label>
                    <select value={seriesForm.status} onChange={(event) => setSeriesForm((current) => ({ ...current, status: event.target.value as SeriesStatus }))} className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600">
                      {STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.28em] text-white/40">Icerik Skalasi</label>
                    <div className="rounded-[1.75rem] border border-orange-500/15 bg-[linear-gradient(135deg,rgba(249,115,22,0.10),rgba(255,255,255,0.03))] p-3">
                      <div className="flex flex-wrap gap-2">
                        {AGE_RATINGS.map((rating) => (
                          <div key={rating} className="group relative">
                            <button
                              type="button"
                              onClick={() =>
                                setSeriesForm((current) => ({
                                  ...current,
                                  ageRating: rating,
                                  adultContent: isAdultAgeRating(rating) ? true : current.adultContent,
                                }))
                              }
                              className={cn(
                                'rounded-xl border px-3 py-2 text-[10px] font-black uppercase tracking-[0.2em] transition-all',
                                seriesForm.ageRating === rating ? AGE_RATING_STYLES[rating] : 'border-white/10 bg-white/5 text-white/65 hover:border-white/20',
                              )}
                            >
                            {AGE_RATING_LABELS[rating]}
                            </button>
                            <div className="pointer-events-none absolute left-1/2 bottom-full z-20 mb-2 w-52 -translate-x-1/2 rounded-2xl border border-white/10 bg-[#0a0a0a] px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-white/70 opacity-0 shadow-2xl transition-opacity group-hover:opacity-100">
                              {AGE_RATING_HELPERS[rating]}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-1">
                  <div className="space-y-2 md:w-1/2">
                    <label className="text-[10px] font-black uppercase tracking-[0.28em] text-white/40">Telif Secimi</label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {COPYRIGHT_OPTIONS.map((option) => (
                        <div key={option.value} className="group relative">
                          <button 
                            type="button" 
                            onClick={() => setSeriesForm((current) => ({ ...current, copyrightType: option.value }))} 
                            className={cn('w-full rounded-[1rem] border px-4 py-3 text-left transition-colors', seriesForm.copyrightType === option.value ? 'border-orange-600 bg-orange-600/10' : 'border-white/10 bg-white/5 hover:border-white/20')}
                          >
                            <div className="text-xs font-black uppercase tracking-widest text-white">{option.label}</div>
                          </button>
                          <div className="pointer-events-none absolute left-0 bottom-full z-20 mb-2 w-64 rounded-2xl border border-white/10 bg-[#0a0a0a] p-4 text-[10px] font-medium leading-relaxed text-white/60 opacity-0 shadow-2xl transition-opacity group-hover:opacity-100">
                            {option.description}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <label title="Kategoriler serinin ana sinifini belirler. En fazla 4 kategori secilebilir." className="text-[10px] font-black uppercase tracking-[0.28em] text-white/40">Kategoriler</label>
                  <div className="flex min-h-28 flex-wrap gap-2 rounded-[2rem] border border-white/10 bg-white/5 p-4">
                    {tags.filter((tag) => tag.type === 'category').map((tag) => (
                      <button key={tag.id} type="button" onClick={() => setSeriesForm((current) => ({ ...current, categoryIds: current.categoryIds.includes(tag.id) ? current.categoryIds.filter((item) => item !== tag.id) : current.categoryIds.length >= 4 ? current.categoryIds : [...current.categoryIds, tag.id] }))} className={cn('rounded-xl border px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] transition-colors', seriesForm.categoryIds.includes(tag.id) ? 'border-orange-500 bg-gradient-to-r from-orange-600 to-orange-500 text-white shadow-lg shadow-orange-900/20' : 'border-white/10 bg-white/5 text-white/65 hover:border-white/20')}>
                        {tag.name}
                      </button>
                    ))}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-white/30">{seriesForm.categoryIds.length}/4 secildi</div>
                </div>

                <div className="space-y-2">
                  <label title="Etiketler detayli filtreleme icin kullanilir ve # ile baslar." className="text-[10px] font-black uppercase tracking-[0.28em] text-white/40">Etiketler</label>
                  <div className="flex min-h-24 flex-wrap gap-2 rounded-[2rem] border border-white/10 bg-white/5 p-4">
                    {tags.filter((tag) => tag.type === 'hashtag').map((tag) => (
                      <button key={tag.id} type="button" onClick={() => setSeriesForm((current) => ({ ...current, tagIds: current.tagIds.includes(tag.id) ? current.tagIds.filter((item) => item !== tag.id) : [...current.tagIds, tag.id] }))} className={cn('rounded-xl border px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] transition-colors', seriesForm.tagIds.includes(tag.id) ? 'border-orange-500 bg-gradient-to-r from-orange-600 to-orange-500 text-white shadow-lg shadow-orange-900/20' : 'border-white/10 bg-white/5 text-white/65 hover:border-white/20')}>
                        {tag.name}
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.28em] text-white/40">Kapak Resmi</label>
                  <div className="flex items-center gap-4">
                    <div className="aspect-[3/4] h-40 w-28 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5">
                      {seriesForm.coverURL ? (
                        <img src={resolveAssetUrl(seriesForm.coverURL)} alt="Kapak" className="h-full w-full object-cover object-center" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-white/10"><ImageIcon size={32} /></div>
                      )}
                    </div>
                    <div className="flex-1 space-y-3">
                      <input required value={seriesForm.coverURL} onChange={(event) => setSeriesForm((current) => ({ ...current, coverURL: event.target.value }))} placeholder="https://..." className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-5 py-4 text-sm outline-none focus:border-orange-600" />
                      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-black uppercase italic tracking-widest text-white/40 transition-colors hover:bg-white/10 hover:text-white">
                        <Upload size={14} />
                        Dosya Sec
                        <input type="file" className="hidden" accept="image/*" onChange={async (event) => {
                          const file = event.target.files?.[0];
                          if (!file) return;
                          try {
                            const { fileUrl } = await uploadImage(file, 'covers');
                            setSeriesForm((current) => ({ ...current, coverURL: fileUrl }));
                            toast.success('Kapak yuklendi.');
                          } catch (error) {
                            toast.error(error instanceof Error ? error.message : 'Kapak yuklenemedi.');
                          }
                        }} />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
                  <div className="text-[10px] font-black uppercase tracking-[0.28em] text-white/40">Rol Secimleri</div>
                  <div className="text-xs leading-6 text-white/45">Sadece ilgili role sahip kullanicilar secilir. Pay dagilimi panel ayarindan gelir.</div>
                  <div className="space-y-3">
                    {seriesForm.contributors.map((contributor, index) => {
                      const options = getContributorOptions(contributor.role);
                      return (
                        <div key={contributor.role} className="grid gap-3 rounded-2xl border border-white/10 bg-black/20 p-3 md:grid-cols-[160px_minmax(0,1fr)]">
                          <div className="flex items-center rounded-2xl bg-white/5 px-4 py-3 text-[10px] font-black uppercase tracking-[0.24em] text-white/60">{contributor.role}</div>
                          <select
                            value={contributor.userId}
                            onChange={(event) =>
                              setSeriesForm((current) => ({
                                ...current,
                                contributors: current.contributors.map((item, itemIndex) =>
                                  itemIndex === index
                                    ? { ...item, userId: event.target.value, userName: options.find((entry) => entry.uid === event.target.value)?.displayName || '' }
                                    : item,
                                ),
                              }))
                            }
                            className="w-full rounded-2xl border border-white/10 form-select bg-white/5 px-4 py-3 text-sm outline-none"
                          >
                            <option value="">Rol sahibi sec</option>
                            {options.map((entry) => <option key={entry.uid} value={entry.uid}>{entry.displayName}</option>)}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            </div>

            <label className="flex items-start gap-3 rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
              <input type="checkbox" checked={seriesForm.acceptedAgreement} onChange={(event) => setSeriesForm((current) => ({ ...current, acceptedAgreement: event.target.checked }))} className="mt-1" />
              <div className="min-w-0 text-sm text-white/70">
                <button type="button" onClick={() => setShowAgreementModal(true)} className="font-black uppercase tracking-widest text-orange-400">Icerik kosullari ve yazar sozlesmesini</button>
                <span> kabul ediyorum.</span>
              </div>
            </label>

            <button type="submit" disabled={creatingSeries} className="w-full rounded-2xl bg-orange-600 px-6 py-4 text-sm font-black uppercase tracking-[0.28em] text-white transition-colors hover:bg-orange-700 disabled:opacity-60">
              {creatingSeries ? 'OLUSTURULUYOR...' : 'SERIYI OLUSTUR'}
            </button>
          </motion.form>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showAgreementModal && <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/85 p-3 sm:items-center sm:p-6"><button type="button" onClick={() => setShowAgreementModal(false)} className="absolute inset-0" /><motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="relative z-10 w-full max-w-3xl rounded-[2rem] border border-white/10 bg-[#0c0c0c] p-5 sm:p-6"><div className="mb-4 flex items-center justify-between gap-3"><div className="text-lg font-black uppercase italic text-white">Icerik Yukleme ve Yazar Sozlesmesi</div><button type="button" onClick={() => setShowAgreementModal(false)} className="rounded-full bg-white/10 p-2 text-white/70">X</button></div><div className="max-h-[70vh] space-y-4 overflow-y-auto pr-2 text-sm leading-7 text-white/70"><div><div className="font-black uppercase text-white">Taraflar</div><div>Bu sozlesme, icerik yukleyen kullanici (“Yazar”) ile platform (“Platform”) arasinda akdedilmistir.</div></div><div><div className="font-black uppercase text-white">Icerik Sahipligi</div><div>Yazar, yukledigi iceriklerin kendisine ait oldugunu veya gerekli tum haklara sahip oldugunu beyan eder.</div></div><div><div className="font-black uppercase text-white">Yayin Lisansi</div><div>Yazar, yukledigi icerik icin Platform’a icerigi yayinlama, depolama ve cogaltma, platform icinde gosterme, tanitim amaciyla kullanma haklarini verir. Bu lisans, suresiz ve ucretsizdir ancak mulkiyet devri icermez.</div></div><div><div className="font-black uppercase text-white">Telif ve Ihlal</div><div>Yazar, telif hakki ihlali yapmayacagini kabul eder. Ihlal durumunda icerik kaldirilir, hesap askiya alinabilir veya kapatilabilir, dogacak tum hukuki sorumluluk yazara aittir.</div></div><div><div className="font-black uppercase text-white">Ceviri Icerikler</div><div>Yazar, ceviri icerik yuklediginde orijinal eser sahibini belirtmek ve gerekli izinleri aldigini beyan etmek zorundadir. Izinsiz ceviri yuklenmesi durumunda tum sorumluluk yazara aittir.</div></div><div><div className="font-black uppercase text-white">Icerik Kaldirma ve Duzenleme</div><div>Platform icerikleri kaldirabilir, duzenleyebilir, erisimi sinirlayabilir. Bu islemler icin onceden bildirim zorunlu degildir.</div></div><div><div className="font-black uppercase text-white">Gelir ve Monetizasyon</div><div>Platform, icerikler uzerinden gelir elde edebilir. Yazar ile ayrica bir anlasma yapilmadikca gelir paylasimi zorunlu degildir.</div></div><div><div className="font-black uppercase text-white">Hesap ve Ban</div><div>Yazar, platform kurallarina uymadigi takdirde icerikleri silinebilir, hesabi askiya alinabilir, kalici olarak banlanabilir.</div></div><div><div className="font-black uppercase text-white">Icerik Silme</div><div>Yazar iceriklerini silmek isteyebilir. Ancak platform, teknik veya operasyonel sebeplerle icerikleri sistemde tutma hakkini sakli tutar.</div></div><div><div className="font-black uppercase text-white">Sorumluluk Reddi</div><div>Platform, iceriklerden dogabilecek dogrudan veya dolayli zararlardan sorumlu degildir.</div></div><div><div className="font-black uppercase text-white">Yururluk</div><div>Yazar, icerik yukledigi anda bu sozlesmeyi kabul etmis sayilir.</div></div></div></motion.div></div>}
      </AnimatePresence>
      <ChapterEditorModal
        open={showChapterEditor}
        onClose={() => setShowChapterEditor(false)}
        title="Bolum Ekle"
        subtitle={selectedSeries?.title}
        footer={
          <>
            <button type="button" onClick={() => void submitChapter(false)} disabled={creatingChapter || isProcessing} className="flex-1 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-black uppercase tracking-widest text-white disabled:opacity-60">{creatingChapter ? 'KAYDEDILIYOR...' : 'Taslak Kaydet'}</button>
            <button type="button" onClick={() => void submitChapter(true)} disabled={creatingChapter || isProcessing} className="flex-1 rounded-2xl bg-orange-600 px-4 py-3 text-sm font-black uppercase tracking-widest text-white disabled:opacity-60">{creatingChapter ? 'KAYDEDILIYOR...' : 'Yayinla'}</button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <select value={chapterForm.seriesId} onChange={(event) => setChapterForm((current) => ({ ...current, seriesId: event.target.value }))} className="w-full rounded-2xl border border-white/10 form-select bg-black/30 px-4 py-3 text-sm outline-none">
              {availableSeries.map((series) => <option key={series.id} value={series.id}>{`${series.title} (${SERIES_TYPE_LABEL[series.type]})`}</option>)}
            </select>
            <input type="number" value={chapterForm.number} onChange={(event) => setChapterForm((current) => ({ ...current, number: Number(event.target.value) }))} className="w-full rounded-2xl border border-white/10 form-select bg-black/30 px-4 py-3 text-sm outline-none" placeholder="Kayit No" />
            <input value={chapterForm.title} onChange={(event) => setChapterForm((current) => ({ ...current, title: event.target.value }))} className="w-full rounded-2xl border border-white/10 form-select bg-black/30 px-4 py-3 text-sm outline-none" placeholder="Bolum Basligi" />
          </div>
          <input type="datetime-local" value={chapterForm.scheduledPublishAt} onChange={(event) => setChapterForm((current) => ({ ...current, scheduledPublishAt: event.target.value }))} className="w-full rounded-2xl border border-white/10 form-select bg-black/30 px-4 py-3 text-sm outline-none" />
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="mb-2 text-[10px] font-black uppercase tracking-[0.24em] text-white/40">Rol Secimleri</div>
            <div className="space-y-2">
              {chapterForm.contributors.map((contributor, index) => {
                const options = getContributorOptions(contributor.role);
                return (
                  <div key={contributor.role} className="grid grid-cols-[110px_minmax(0,1fr)] gap-2">
                    <div className="flex items-center rounded-xl bg-white/5 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white/55">{contributor.role}</div>
                    <select value={contributor.userId} onChange={(event) => setChapterForm((current) => ({ ...current, contributors: current.contributors.map((item, itemIndex) => itemIndex === index ? { ...item, userId: event.target.value, userName: options.find((entry) => entry.uid === event.target.value)?.displayName || '' } : item) }))} className="min-w-0 rounded-xl border border-white/10 form-select bg-white/5 px-3 py-2 text-xs outline-none">
                      <option value="">Sec</option>
                      {options.map((entry) => <option key={entry.uid} value={entry.uid}>{entry.displayName}</option>)}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
          {selectedSeries?.type === 'novel' ? (
            <ChapterTextEditor value={chapterForm.novelText} onChange={(value) => setChapterForm((current) => ({ ...current, novelText: value }))} />
          ) : (
            <div className="space-y-4">
              <div {...getRootProps()} onClick={() => open()} className={cn('cursor-pointer rounded-[2rem] border-2 border-dashed p-8 text-center transition-colors', isDragActive ? 'border-orange-600 bg-orange-600/5' : 'border-white/10 bg-white/[0.02] hover:border-white/20')}>
                <input {...getInputProps()} />
                <Upload size={32} className="mx-auto mb-3 text-white/20" />
                <p className="text-sm font-bold uppercase italic text-white/45">Gorselleri surukle veya tikla</p>
                <p className="mt-1 text-xs text-white/25">PNG, JPG, WebP - WebP'ye donusturulur</p>
                <button type="button" onClick={(event) => { event.stopPropagation(); zipInputRef.current?.click(); }} onMouseDown={(event) => event.stopPropagation()} className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-white/50 hover:border-white/20 hover:text-white">
                  <PlusCircle size={11} />
                  ZIP Yukle
                </button>
                <input ref={zipInputRef} type="file" className="hidden" accept=".zip" onChange={handleZipUpload} />
              </div>
              {queue.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-white/35">{queue.length} gorsel</div>
                    <button type="button" onClick={() => setQueue([])} className="rounded-full border border-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-white/35 hover:border-red-500/30 hover:text-red-400">Temizle</button>
                  </div>
                  <div className="grid grid-cols-3 gap-3 rounded-[2rem] border border-white/10 bg-white/[0.02] p-4 md:grid-cols-5">
                    {queue.map((item, index) => (
                      <div key={item.id} draggable={item.status === 'done' || item.status === 'pending'} onDragStart={() => onDragStart(index)} onDragOver={(event) => onDragOver(event, index)} onDrop={(event) => onDropReorder(event, index)} onDragEnd={() => { dragIndexRef.current = null; setDragOverIndex(null); }} className={cn('group relative aspect-[2/3] overflow-hidden rounded-xl border transition-all', dragOverIndex === index && dragIndexRef.current !== index ? 'scale-105 border-orange-600' : 'border-white/10')}>
                        <img src={item.preview} alt={`Sayfa ${index + 1}`} className="h-full w-full object-cover select-none" loading="lazy" />
                        {item.status === 'uploading' && <div className="absolute inset-0 flex items-center justify-center bg-black/60"><Loader2 size={18} className="animate-spin text-white" /></div>}
                        {item.status === 'error' && <div className="absolute inset-0 flex items-center justify-center bg-red-900/70 px-1 text-center"><span className="text-[9px] font-bold text-red-200">{item.error}</span></div>}
                        {item.status === 'done' && <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100"><CheckCircle2 size={18} className="text-green-400 drop-shadow" /></div>}
                        {(item.status === 'done' || item.status === 'pending') && <div className="absolute right-1 top-1 rounded bg-black/50 p-0.5 opacity-0 transition-opacity group-hover:opacity-100"><GripVertical size={12} className="text-white/70" /></div>}
                        {(item.status === 'pending' || item.status === 'error') && <button type="button" onClick={() => setQueue((current) => current.filter((entry) => entry.id !== item.id))} className="absolute inset-0 flex items-center justify-center bg-red-600/80 opacity-0 transition-opacity group-hover:opacity-100"><Trash2 size={16} /></button>}
                        <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1 text-[9px] font-bold text-white/70">{index + 1}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </ChapterEditorModal>
    </div>
  );
}
