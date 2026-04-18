import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Filter, Minus, Search as SearchIcon } from 'lucide-react';
import type { Series } from '../types';
import { AGE_RATINGS } from '../constants';
import { AGE_RATING_LABELS } from '../lib/contentRatings';
import { cn } from '../lib/utils';
import { api } from '../lib/api';
import SeriesCard from '../components/SeriesCard';

type SearchStatusFilter = 'all' | 'devam ediyor' | 'bırakıldı' | 'tamamlandı';

const STATUS_LABELS: Record<SearchStatusFilter, string> = {
  all: 'Tumu',
  'devam ediyor': 'Devam ediyor',
  'bırakıldı': 'Birakildi',
  'tamamlandı': 'Tamamlandi',
};

const TYPE_LABELS = {
  all: 'Tumu',
  manga: 'Manga',
  novel: 'Novel',
} as const;

export default function Search() {
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [type, setType] = useState<'all' | 'manga' | 'novel'>((searchParams.get('type') as 'manga' | 'novel') || 'all');
  const [status, setStatus] = useState<SearchStatusFilter>('all');
  const [ageRating, setAgeRating] = useState<'all' | string>('all');
  const [includeTags, setIncludeTags] = useState<string[]>([]);
  const [excludeTags, setExcludeTags] = useState<string[]>([]);
  const [results, setResults] = useState<Series[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const initialType = searchParams.get('type');
    const initialQuery = searchParams.get('q');
    const initialIncludeTags = [...new Set([
      ...searchParams.getAll('includeTag'),
      ...searchParams.getAll('category'),
      ...((searchParams.get('category') || '').split(',').map((item) => item.trim()).filter(Boolean)),
    ])];
    const initialExcludeTags = [...new Set(searchParams.getAll('excludeTag'))];
    const initialStatus = searchParams.get('status');
    const initialAge = searchParams.get('ageRating');
    if (initialType === 'manga' || initialType === 'novel') setType(initialType);
    else setType('all');
    setSearchTerm(initialQuery || '');
    setIncludeTags(initialIncludeTags);
    setExcludeTags(initialExcludeTags);
    if (initialStatus && Object.keys(STATUS_LABELS).includes(initialStatus)) setStatus(initialStatus as SearchStatusFilter);
    else setStatus('all');
    if (initialAge) setAgeRating(initialAge);
    else setAgeRating('all');
    void Promise.all([api.getSeries(), api.getTags()])
      .then(([seriesRes, tagsRes]) => {
        setResults(seriesRes.items);
        setTags(tagsRes.items.map((item) => item.name));
      })
      .finally(() => setLoading(false));
  }, [searchParams]);

  const filteredResults = useMemo(
    () =>
      results.filter((series) => {
        const matchesSearch = series.title.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesType = type === 'all' || series.type === type;
        const matchesStatus = status === 'all' || series.status === status;
        const matchesAge = ageRating === 'all' || series.ageRating === ageRating;
        const matchesInclude = includeTags.length === 0 || includeTags.every((tag) => series.tags.includes(tag));
        const matchesExclude = excludeTags.length === 0 || !excludeTags.some((tag) => series.tags.includes(tag));
        return matchesSearch && matchesType && matchesStatus && matchesAge && matchesInclude && matchesExclude;
      }),
    [ageRating, excludeTags, includeTags, results, searchTerm, status, type],
  );

  const resetFilters = () => {
    setIncludeTags([]);
    setExcludeTags([]);
    setType('all');
    setStatus('all');
    setAgeRating('all');
  };

  return (
    <div className="page-shell-content min-h-screen bg-black pb-12 pt-24 text-white">
        <div className="flex flex-col items-start gap-6 xl:flex-row">
          <div className={cn('w-full space-y-8 rounded-3xl border border-white/10 bg-white/5 p-5 transition-all xl:sticky xl:top-24 xl:w-[20rem]', !showFilters && 'hidden xl:block')}>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xl font-black uppercase tracking-tighter"><Filter size={20} />Filtreler</h2>
              <button type="button" onClick={resetFilters} className="text-xs font-bold uppercase text-white/50 transition-colors hover:text-white">Sifirla</button>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-black uppercase tracking-widest text-white/40">Tur</label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(TYPE_LABELS) as Array<keyof typeof TYPE_LABELS>).map((itemType) => (
                  <button type="button" key={itemType} onClick={() => setType(itemType)} className={cn('rounded-full px-4 py-2 text-xs font-bold uppercase transition-all', type === itemType ? 'bg-white text-black' : 'bg-white/5 hover:bg-white/10')}>
                    {TYPE_LABELS[itemType]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-black uppercase tracking-widest text-white/40">Durum</label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(STATUS_LABELS) as SearchStatusFilter[]).map((itemStatus) => (
                  <button type="button" key={itemStatus} onClick={() => setStatus(itemStatus)} className={cn('rounded-full px-4 py-2 text-xs font-bold uppercase transition-all', status === itemStatus ? 'bg-white text-black' : 'bg-white/5 hover:bg-white/10')}>
                    {STATUS_LABELS[itemStatus]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-black uppercase tracking-widest text-white/40">Yas Siniri</label>
              <select value={ageRating} onChange={(event) => setAgeRating(event.target.value)} className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm focus:border-white/30 focus:outline-none">
                <option value="all">Tumu</option>
                {AGE_RATINGS.map((rating) => (
                  <option key={rating} value={rating}>{AGE_RATING_LABELS[rating]}</option>
                ))}
              </select>
            </div>

            <div className="space-y-4">
              <label className="flex justify-between text-xs font-black uppercase tracking-widest text-white/40">
                Kategoriler
                <span className="text-[10px] normal-case italic opacity-50">Tek tik dahil, ikinci tik haric</span>
              </label>
              <div className="custom-scrollbar flex max-h-64 flex-wrap gap-2 overflow-y-auto pr-2">
                {tags.map((tag) => {
                  const isIncluded = includeTags.includes(tag);
                  const isExcluded = excludeTags.includes(tag);
                  return (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => {
                        if (isIncluded) {
                          setIncludeTags((current) => current.filter((currentTag) => currentTag !== tag));
                          setExcludeTags((current) => [...current, tag]);
                        } else if (isExcluded) {
                          setExcludeTags((current) => current.filter((currentTag) => currentTag !== tag));
                        } else {
                          setIncludeTags((current) => [...current, tag]);
                        }
                      }}
                      className={cn('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[10px] font-bold uppercase transition-all', isIncluded && 'bg-green-500 text-white', isExcluded && 'bg-red-500 text-white', !isIncluded && !isExcluded && 'bg-white/5 text-white/70 hover:bg-white/10')}
                    >
                      {isIncluded && <Check size={10} />}
                      {isExcluded && <Minus size={10} />}
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex-1 space-y-8">
            <div className="flex flex-col gap-4 lg:flex-row">
              <div className="relative flex-1">
                <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" size={20} />
                <input type="text" placeholder="Basliga gore ara..." value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} className="w-full rounded-2xl border border-white/10 bg-white/5 py-4 pl-12 pr-4 text-lg transition-all focus:border-white/30 focus:outline-none" />
              </div>
              <button type="button" onClick={() => setShowFilters((current) => !current)} className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm font-bold uppercase xl:hidden">
                <Filter size={18} />
                Filtreler
              </button>
            </div>

            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-black uppercase tracking-tighter">{filteredResults.length} Sonuc</h1>
            </div>

            {loading ? (
              <div className="catalog-grid">
                {[...Array(10)].map((_, index) => <div key={index} className="aspect-[3/4] animate-pulse rounded-3xl bg-white/5" />)}
              </div>
            ) : filteredResults.length > 0 ? (
              <div className="catalog-grid">
                {filteredResults.map((series) => (
                  <SeriesCard key={series.id} series={series} />
                ))}
              </div>
            ) : (
              <div className="rounded-3xl border border-dashed border-white/10 bg-white/5 py-20 text-center">
                <p className="font-bold uppercase tracking-widest text-white/40">Aramana uygun seri bulunamadi.</p>
              </div>
            )}
          </div>
        </div>
    </div>
  );
}
