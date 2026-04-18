import { Link } from 'react-router-dom';
import { Series } from '../types';
import { Star } from 'lucide-react';
import { resolveAssetUrl } from '../lib/r2Client';
import { cn } from '../lib/utils';

interface CompactSeriesCardProps {
  series: Series;
}

export default function CompactSeriesCard({ series }: CompactSeriesCardProps) {
  const isManga = series.type === 'manga';

  const borderColor = isManga ? 'border-red-600' : 'border-cyan-400';
  const glowShadow = isManga ? 'shadow-[0_0_15px_rgba(220,38,38,0.15)]' : 'shadow-[0_0_15px_rgba(6,182,212,0.15)]';
  const underlineColor = isManga ? 'border-b-red-600' : 'border-b-cyan-400';

  return (
    <Link 
      to={`/series/${series.id}`}
      className={cn("relative rounded-xl overflow-hidden group block bg-[#0a0a0a] border-l-[3px] transition-all hover:-translate-y-1 hover:brightness-110", borderColor, glowShadow)}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden shrink-0">
        <img 
          src={resolveAssetUrl(series.coverURL)} 
          alt={series.title} 
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          referrerPolicy="no-referrer"
        />
        
        {/* Overlay */}
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/90 via-black/20 to-transparent pointer-events-none" />
        
        {/* Stats Top Right */}
        <div className="absolute top-2 right-2 flex flex-col gap-1 items-end z-20 pointer-events-none">
          <div className="flex items-center gap-1 bg-black/60 backdrop-blur-md text-yellow-500 px-1.5 py-1 rounded border border-white/10 text-[8px] font-black tracking-widest uppercase">
            <Star size={8} fill="currentColor" />
            <span>{series.starAverage.toFixed(1)}</span>
          </div>
        </div>
      </div>

      <div className="p-3 bg-gradient-to-b from-[#0a0a0a] to-[#050505]">
        <h3 className={cn("text-[10px] sm:text-xs font-black tracking-tight text-white uppercase leading-tight line-clamp-2 border-b-2 inline-block pb-0.5", underlineColor)}>
          {series.title}
        </h3>
      </div>
    </Link>
  );
}
