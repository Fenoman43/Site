import { Flame } from 'lucide-react';
import type { SeriesLatestUpdateItem, SeriesType } from '../types';
import { cn } from '../lib/utils';
import SeriesCard from './SeriesCard';

type Props = {
  type: SeriesType;
  items: SeriesLatestUpdateItem[];
};

export default function LatestUpdatesStrip({ type, items }: Props) {
  const accent = type === 'manga' ? 'text-red-500' : 'text-cyan-400';

  return (
    <section className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className={cn('text-[11px] font-black uppercase tracking-[0.28em]', accent)}>Son Guncellemeler</div>
          <div className="mt-2 text-2xl font-black uppercase tracking-tighter text-white">Yeni Gelen Bolumler</div>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(135px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(155px,1fr))] gap-5">
        {items.slice(0, 10).map((item) => (
          <SeriesCard 
            key={item.series.id} 
            series={item.series} 
            chapters={[item.latestChapter, ...(item.previousChapters || [])]}
          />
        ))}
      </div>
    </section>
  );
}
