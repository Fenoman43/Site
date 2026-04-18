import { useEffect, useMemo, useState } from 'react';
import { Book, Trophy, Image as ImageIcon } from 'lucide-react';
import type { Series } from '../types';
import { api } from '../lib/api';
import { cn } from '../lib/utils';
import SeriesCard from '../components/SeriesCard';

function RankingSection({ title, icon, items, accent }: { title: string; icon: 'manga' | 'novel'; items: Series[]; accent: string }) {
  return (
    <section className="space-y-6">
      <div className="flex items-center gap-4 px-2">
        <div className={cn('flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg', accent)}>
          {icon === 'manga' ? <ImageIcon size={24} /> : <Book size={24} />}
        </div>
        <div>
          <h2 className="text-3xl font-black uppercase tracking-tighter italic text-white">{title} <span className="text-white/30">SİRALAMASİ</span></h2>
          <p className="text-[10px] font-black uppercase tracking-widest text-white/35">Takip sayisina gore en populer eserler</p>
        </div>
      </div>

      <div className="catalog-grid">
        {items.map((series) => (
          <SeriesCard key={series.id} series={series} />
        ))}
      </div>
    </section>
  );
}

export default function Ranking() {
  const [series, setSeries] = useState<Series[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getSeries()
      .then((response) => setSeries(response.items))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const mangaRanking = useMemo(
    () => [...series].filter((item) => item.type === 'manga').sort((a, b) => b.followCount - a.followCount || b.starAverage - a.starAverage).slice(0, 18),
    [series],
  );
  const novelRanking = useMemo(
    () => [...series].filter((item) => item.type === 'novel').sort((a, b) => b.followCount - a.followCount || b.starAverage - a.starAverage).slice(0, 18),
    [series],
  );

  return (
    <div className="page-shell-content space-y-16 pb-20">
      <header className="rounded-[2.5rem] border border-white/10 bg-white/5 p-8 md:p-10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-1/3 h-full bg-orange-600/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-[1.5rem] bg-orange-600 text-white shadow-xl shadow-orange-600/20">
              <Trophy size={28} />
            </div>
            <div>
              <h1 className="text-4xl font-black uppercase tracking-tighter italic text-white flex flex-wrap gap-2">
                <span>GENEL</span>
                <span className="text-orange-600">SIRALAMA</span>
              </h1>
              <p className="mt-2 text-[10px] font-black uppercase tracking-widest text-white/35">
                Siralama algoritmasi takipci sayisina gore belirlenir.
              </p>
            </div>
          </div>
          <div className="hidden lg:block rounded-full border border-white/10 bg-black/30 px-6 py-3 text-[10px] font-black uppercase tracking-widest text-white/50">
            Tüm Kategorilerde En İyiler
          </div>
        </div>
      </header>

      {loading ? (
        <div className="flex h-[40vh] items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-16">
          <RankingSection title="Manga" icon="manga" items={mangaRanking} accent="bg-orange-600/20 text-orange-500" />
          <RankingSection title="Novel" icon="novel" items={novelRanking} accent="bg-cyan-500/20 text-cyan-400" />
        </div>
      )}
    </div>
  );
}
