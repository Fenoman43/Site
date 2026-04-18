import { Suspense, lazy, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ImageIcon, Star, Library } from 'lucide-react';
import { motion } from 'motion/react';
import type { CategoryPanelItem, PopularSeriesPeriods, Series, SeriesLatestUpdateItem } from '../types';
import { api } from '../lib/api';
import { resolveAssetUrl } from '../lib/r2Client';
import SeriesCard from '../components/SeriesCard';
import PopularSeriesPanel from '../components/PopularSeriesPanel';
import CategoryExplorePanel from '../components/CategoryExplorePanel';
import FeaturedSeriesCarousel from '../components/FeaturedSeriesCarousel';
import LatestUpdatesStrip from '../components/LatestUpdatesStrip';
import Footer from '../components/Footer';

const CompletedSeriesSlider = lazy(() => import('../components/CompletedSeriesSlider'));

const EMPTY_PERIODS: PopularSeriesPeriods = {
  day: [],
  week: [],
  month: [],
  all: [],
};

export default function Manga() {
  const [mangas, setMangas] = useState<Series[]>([]);
  const [popularPeriods, setPopularPeriods] = useState<PopularSeriesPeriods>(EMPTY_PERIODS);
  const [categories, setCategories] = useState<CategoryPanelItem[]>([]);
  const [featuredSeries, setFeaturedSeries] = useState<Series[]>([]);
  const [latestUpdates, setLatestUpdates] = useState<SeriesLatestUpdateItem[]>([]);
  const [weeklyFavoriteNovel, setWeeklyFavoriteNovel] = useState<Series | null>(null);
  const [visibleCount, setVisibleCount] = useState(18);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getSeries({ type: 'manga' }),
      api.getPopularSeriesPeriods('manga', 10),
      api.getTags(),
      api.getSettings(),
      api.getSeriesLatestUpdates('manga', 8),
      api.getPopularSeriesPeriods('novel', 1),
    ])
      .then(([seriesRes, popularRes, tagsRes, settingsRes, latestRes, popularNovelRes]) => {
        setMangas(seriesRes.items);
        setPopularPeriods(popularRes.periods);
        setLatestUpdates(latestRes.items);
        const weeklyNovel = popularNovelRes.periods.week?.[0] || null;
        const categoryItems = tagsRes.items
          .filter((item) => item.type === 'category')
          .map((item) => ({
            id: item.id,
            name: item.name,
            count: seriesRes.items.filter((series) => series.type === 'manga' && series.categories.includes(item.name)).length,
          }))
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'tr'));
        setCategories(categoryItems);
        const featuredIds = settingsRes.settings.themeConfig?.featuredSeries?.mangaIds || [];
        const featured = featuredIds
          .map((id) => seriesRes.items.find((series) => series.id === id))
          .filter(Boolean) as Series[];
        setFeaturedSeries(featured);
        setWeeklyFavoriteNovel(weeklyNovel);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="flex h-[60vh] items-center justify-center"><div className="h-12 w-12 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" /></div>;
  }

  return (
    <div className="space-y-12 pb-20">
      <FeaturedSeriesCarousel type="manga" items={featuredSeries} />

      <section className="relative flex h-48 items-center justify-center overflow-hidden rounded-[2rem] md:h-64">
        <div className="absolute inset-0 bg-gradient-to-r from-purple-900 to-indigo-900 opacity-50" />
        <div className="relative z-10 space-y-4 text-center">
          <h1 className="text-5xl font-black uppercase tracking-tighter italic text-white drop-shadow-2xl md:text-7xl">Manga <span className="text-orange-600">Arsivi</span></h1>
          <p className="text-xs font-bold uppercase italic tracking-widest text-white/60">En guncel manga serileri</p>
        </div>
      </section>

      <LatestUpdatesStrip type="manga" items={latestUpdates} />

      <div className="grid grid-cols-1 gap-8 2xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="space-y-8">
          <CategoryExplorePanel type="manga" items={categories} />

          <div className="flex items-center gap-3 border-b border-white/10 pb-4 text-purple-400">
            <ImageIcon size={24} />
            <h2 className="text-2xl font-black uppercase tracking-tighter italic">Tum Mangalar</h2>
          </div>
          <div className="catalog-grid">
            {mangas.slice(0, visibleCount).map((series, index) => (
              <motion.div key={series.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 20) * 0.05 }}>
                <SeriesCard series={series} />
              </motion.div>
            ))}
          </div>
          {visibleCount < mangas.length && (
             <div className="pt-6 flex justify-center">
                <button 
                  onClick={() => setVisibleCount(prev => prev + 18)}
                  className="px-6 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white font-bold uppercase tracking-widest text-[10px] transition-all"
                >
                  Daha Fazla Goster
                </button>
             </div>
          )}
        </div>

        <div className="mx-auto h-fit w-full max-w-md space-y-12 2xl:max-w-none">
          <PopularSeriesPanel type="manga" periods={popularPeriods} loading={loading} />

          <div className="space-y-4 rounded-[2rem] border border-orange-600/20 bg-orange-600/10 p-8 text-center text-white">
            <Star className="mx-auto text-orange-600" size={32} />
            <h3 className="text-xl font-black uppercase tracking-tighter italic">Haftanin Favorisi</h3>

            <div className="flex flex-col gap-3 my-4">
              {popularPeriods.week?.[0] && (
                <Link to={`/series/${popularPeriods.week[0].id}`} className="flex items-center gap-3 bg-black/40 p-2 rounded-xl border border-white/5 hover:border-orange-500/50 transition-colors text-left">
                  <img src={resolveAssetUrl(popularPeriods.week[0].coverURL)} className="w-10 h-14 object-cover rounded-md flex-shrink-0" alt="" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] text-orange-400 font-bold uppercase tracking-widest">Manga</div>
                    <div className="text-sm font-bold truncate text-white">{popularPeriods.week[0].title}</div>
                  </div>
                </Link>
              )}
              {weeklyFavoriteNovel && (
                <Link to={`/series/${weeklyFavoriteNovel.id}`} className="flex items-center gap-3 bg-black/40 p-2 rounded-xl border border-white/5 hover:border-cyan-500/50 transition-colors text-left">
                  <img src={resolveAssetUrl(weeklyFavoriteNovel.coverURL)} className="w-10 h-14 object-cover rounded-md flex-shrink-0" alt="" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] text-cyan-400 font-bold uppercase tracking-widest">Novel</div>
                    <div className="text-sm font-bold truncate text-white">{weeklyFavoriteNovel.title}</div>
                  </div>
                </Link>
              )}
            </div>

            <p className="text-xs font-medium italic text-white/60">Toplulugun en cok oy verdigi serileri kesfedin.</p>
            <Link to="/ranking" className="block w-full rounded-xl bg-orange-600 py-3 text-[10px] font-black uppercase italic text-white transition-all hover:bg-orange-700">
              Siralamayi Gor
            </Link>
          </div>
        </div>
      </div>

      <div className="pt-16">
        <Suspense fallback={null}>
          <CompletedSeriesSlider type="manga" />
        </Suspense>
      </div>
    </div>
  );
}
