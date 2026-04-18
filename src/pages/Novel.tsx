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

export default function Novel() {
  const [novels, setNovels] = useState<Series[]>([]);
  const [popularPeriods, setPopularPeriods] = useState<PopularSeriesPeriods>(EMPTY_PERIODS);
  const [categories, setCategories] = useState<CategoryPanelItem[]>([]);
  const [featuredSeries, setFeaturedSeries] = useState<Series[]>([]);
  const [latestUpdates, setLatestUpdates] = useState<SeriesLatestUpdateItem[]>([]);
  const [weeklyFavoriteManga, setWeeklyFavoriteManga] = useState<Series | null>(null);
  const [visibleCount, setVisibleCount] = useState(18);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getSeries({ type: 'novel' }),
      api.getPopularSeriesPeriods('novel', 10),
      api.getTags(),
      api.getSettings(),
      api.getSeriesLatestUpdates('novel', 8),
      api.getPopularSeriesPeriods('manga', 1),
    ])
      .then(([seriesRes, popularRes, tagsRes, settingsRes, latestRes, popularMangaRes]) => {
        setNovels(seriesRes.items);
        setPopularPeriods(popularRes.periods);
        setLatestUpdates(latestRes.items);
        const weeklyManga = popularMangaRes.periods.week?.[0] || null;
        const categoryItems = tagsRes.items
          .filter((item) => item.type === 'category')
          .map((item) => ({
            id: item.id,
            name: item.name,
            count: seriesRes.items.filter((series) => series.type === 'novel' && series.categories.includes(item.name)).length,
          }))
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'tr'));
        setCategories(categoryItems);
        const featuredIds = settingsRes.settings.themeConfig?.featuredSeries?.novelIds || [];
        const featured = featuredIds
          .map((id) => seriesRes.items.find((series) => series.id === id))
          .filter(Boolean) as Series[];
        setFeaturedSeries(featured);
        setWeeklyFavoriteManga(weeklyManga);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="flex h-[60vh] items-center justify-center"><div className="h-12 w-12 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" /></div>;
  }

  return (
    <div className="space-y-12 pb-20">
      <FeaturedSeriesCarousel type="novel" items={featuredSeries} />

      <section className="relative flex h-48 items-center justify-center overflow-hidden rounded-[2rem] md:h-64">
        <div className="absolute inset-0 bg-gradient-to-r from-teal-900 to-cyan-900 opacity-50" />
        <div className="relative z-10 space-y-4 text-center">
          <h1 className="text-5xl font-black uppercase tracking-tighter italic text-white drop-shadow-2xl md:text-7xl">Novel <span className="text-orange-600">Arsivi</span></h1>
          <p className="text-xs font-bold uppercase italic tracking-widest text-white/60">En sevilen novel serileri</p>
        </div>
      </section>

      <LatestUpdatesStrip type="novel" items={latestUpdates} />

      <div className="grid grid-cols-1 gap-8 2xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="space-y-12">
          <CategoryExplorePanel type="novel" items={categories} />

          <div className="space-y-6">
            <div className="flex items-center gap-3 border-b border-white/10 pb-4 text-cyan-400">
              <Library size={24} />
              <h2 className="text-2xl font-black uppercase tracking-tighter italic">Tum Noveller</h2>
            </div>
            <div className="catalog-grid">
              {novels.slice(0, visibleCount).map((series, index) => (
                <motion.div key={series.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 20) * 0.05 }}>
                  <SeriesCard series={series} />
                </motion.div>
              ))}
            </div>
            {visibleCount < novels.length && (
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
        </div>

        <div className="mx-auto h-fit w-full max-w-md space-y-12 2xl:max-w-none">
          <PopularSeriesPanel type="novel" periods={popularPeriods} loading={loading} />

          <div className="space-y-4 rounded-[2rem] border border-cyan-500/20 bg-cyan-500/10 p-8 text-center text-white">
            <Star className="mx-auto text-cyan-500" size={32} />
            <h3 className="text-xl font-black uppercase tracking-tighter italic">Haftanin Favorisi</h3>

            <div className="flex flex-col gap-3 my-4">
              {weeklyFavoriteManga && (
                <Link to={`/series/${weeklyFavoriteManga.id}`} className="flex items-center gap-3 bg-black/40 p-2 rounded-xl border border-white/5 hover:border-orange-500/50 transition-colors text-left">
                  <img src={resolveAssetUrl(weeklyFavoriteManga.coverURL)} className="w-10 h-14 object-cover rounded-md flex-shrink-0" alt="" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] text-orange-400 font-bold uppercase tracking-widest">Manga</div>
                    <div className="text-sm font-bold truncate text-white">{weeklyFavoriteManga.title}</div>
                  </div>
                </Link>
              )}
              {popularPeriods.week?.[0] && (
                <Link to={`/series/${popularPeriods.week[0].id}`} className="flex items-center gap-3 bg-black/40 p-2 rounded-xl border border-white/5 hover:border-cyan-500/50 transition-colors text-left">
                  <img src={resolveAssetUrl(popularPeriods.week[0].coverURL)} className="w-10 h-14 object-cover rounded-md flex-shrink-0" alt="" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] text-cyan-400 font-bold uppercase tracking-widest">Novel</div>
                    <div className="text-sm font-bold truncate text-white">{popularPeriods.week[0].title}</div>
                  </div>
                </Link>
              )}
            </div>

            <p className="text-xs font-medium italic text-white/60">Toplulugun en cok oy verdigi serileri kesfedin.</p>
            <Link to="/ranking" className="block w-full rounded-xl bg-cyan-500 py-3 text-[10px] font-black uppercase italic text-white transition-all hover:bg-cyan-600">
              Siralamayi Gor
            </Link>
          </div>
        </div>
      </div>

      <div className="pt-16">
        <Suspense fallback={null}>
          <CompletedSeriesSlider type="novel" />
        </Suspense>
      </div>
      <Footer />
    </div>
  );
}
