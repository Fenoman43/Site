import { useEffect, useState } from 'react';
import { CheckCircle } from 'lucide-react';
import { api } from '../lib/api';
import type { Series } from '../types';
import SeriesCard from './SeriesCard';

type Props = {
  type?: 'manga' | 'novel';
};

export default function CompletedSeriesSlider({ type }: Props) {
  const [series, setSeries] = useState<Series[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getSeries({ status: 'tamamlandı', type })
      .then((res) => setSeries(res.items))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [type]);

  if (loading) return null;

  const label = type === 'manga' ? 'Mangalar' : type === 'novel' ? 'Noveller' : 'Seriler';
  const subLabel = '';

  if (series.length === 0) {
    return (
      <section className="relative py-12">
        <div className="mb-8 flex flex-col px-2">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.32em] text-emerald-400">
            <CheckCircle size={12} />
            {subLabel}
          </div>
          <h2 className="text-3xl font-black uppercase italic tracking-tighter text-white">Tamamlanan {label}</h2>
        </div>
        <div className="flex h-40 items-center justify-center rounded-[2.5rem] border border-dashed border-white/10 bg-white/[0.02]">
          <p className="text-xs font-bold uppercase tracking-widest text-white/30">Henüz tamamlanmış bir seri bulunmuyor.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="relative py-12">
      <div className="mb-6 flex items-center gap-3 px-2">
        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.32em] text-emerald-400">
          <CheckCircle size={12} />
          {subLabel}
        </div>
        <h2 className="text-3xl font-black uppercase italic tracking-tighter text-white">Tamamlanan {label}</h2>
      </div>

      <div className="catalog-grid">
        {series.map((item) => (
          <SeriesCard key={item.id} series={item} />
        ))}
      </div>
    </section>
  );
}
