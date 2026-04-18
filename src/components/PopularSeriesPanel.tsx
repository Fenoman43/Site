import { useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PopularSeriesPeriod, PopularSeriesPeriods, SeriesType } from '../types';
import { cn } from '../lib/utils';
import { resolveAssetUrl } from '../lib/r2Client';

type PopularSeriesPanelProps = {
  type: SeriesType;
  periods: PopularSeriesPeriods;
  loading: boolean;
};

const PERIOD_LABELS: Record<PopularSeriesPeriod, string> = {
  day: 'Gun',
  week: 'Hafta',
  month: 'Ay',
  all: 'Tum Zamani',
};

export default function PopularSeriesPanel({ type, periods, loading }: PopularSeriesPanelProps) {
  const [activePeriod, setActivePeriod] = useState<PopularSeriesPeriod>('day');

  const items = periods[activePeriod] || [];
  const isManga = type === 'manga';

  const palette = {
    accent: isManga ? 'text-cyan-400' : 'text-red-500',
    rank: isManga ? 'text-cyan-400' : 'text-red-500',
    border: isManga ? 'border-cyan-500/10' : 'border-red-600/10',
    activeTab: isManga ? 'bg-cyan-500 text-black shadow-[0_4px_12px_rgba(6,182,212,0.3)]' : 'bg-red-600 text-white shadow-[0_4px_12px_rgba(220,38,38,0.3)]',
    hover: isManga ? 'group-hover:text-cyan-400' : 'group-hover:text-red-500'
  };

  const backgroundImage = useMemo(() => items[0]?.coverURL ? resolveAssetUrl(items[0].coverURL) : '', [items]);

  return (
    <aside className={cn("relative overflow-hidden rounded-[2rem] border bg-black/40 p-8 backdrop-blur-xl transition-all duration-500 flex flex-col h-full", palette.border)}>
       {backgroundImage && <img src={backgroundImage} alt="" className="absolute inset-0 h-full w-full object-cover opacity-[0.05] blur-xl" />}
       
       <div className="relative z-10 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className={cn("text-xs font-black uppercase tracking-[0.25em]", palette.accent)}>
              Populer {isManga ? 'Manga' : 'Novel'}
            </h2>
            <div className="flex gap-1 shrink-0 ml-2">
               {(Object.keys(PERIOD_LABELS) as PopularSeriesPeriod[]).map((period) => (
                 <button
                   key={period}
                   onClick={() => setActivePeriod(period)}
                   className={cn(
                     "rounded-full px-2 py-1 text-[8px] font-black uppercase tracking-wider transition-all whitespace-nowrap flex-shrink-0",
                     activePeriod === period ? palette.activeTab : "bg-white/5 text-white/30 hover:bg-white/10 hover:text-white"
                   )}
                 >
                   {PERIOD_LABELS[period]}
                 </button>
               ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 min-h-[480px]">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-[84px] w-full animate-pulse rounded-xl bg-white/5" />)
            ) : items.length > 0 ? (
              items.slice(0, 5).map((series, index) => (
                <Link
                  key={series.id}
                  to={`/series/${series.id}`}
                  className="group relative flex items-center gap-4 rounded-xl border border-white/5 bg-black/40 p-2.5 transition-all hover:-translate-y-0.5 hover:border-white/10 hover:bg-white/5"
                >
                  <div className={cn("absolute -left-2.5 flex h-6 w-6 items-center justify-center rounded-full border-[2px] bg-[#0a0a0a] text-[10px] font-black z-10 shadow-lg", 
                    index === 0 ? "border-yellow-500 text-yellow-500 scale-110" : 
                    index === 1 ? "border-slate-300 text-slate-300 scale-105" : 
                    index === 2 ? "border-amber-700 text-amber-700" : 
                    palette.border + " " + palette.rank
                  )}>
                    {index + 1}
                  </div>
                  <div className="h-16 w-12 shrink-0 overflow-hidden rounded-md bg-white/5 shadow-md">
                    <img src={resolveAssetUrl(series.coverURL)} alt="" className="h-full w-full object-cover transition-transform group-hover:scale-110" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={cn("truncate text-[13px] font-bold text-white/90 group-hover:text-white transition-colors", palette.hover)}>
                      {series.title}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2">
                      <span className="flex items-center gap-1.5 rounded border border-white/5 bg-black/60 px-2 py-0.5 text-[9px] font-bold tracking-widest text-white/50">
                        <Eye size={10} className={palette.accent} />
                        {series.periodReadCount.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </Link>
              ))
            ) : (
              <div className="flex h-full flex-1 items-center justify-center py-10 text-center text-[10px] font-bold uppercase tracking-widest text-white/20">Veri bulunamadi.</div>
            )}
          </div>
       </div>
    </aside>
  );
}
