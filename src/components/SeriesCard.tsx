import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Series } from '../types';
import { Star, Heart, Loader2 } from 'lucide-react';
import { resolveAssetUrl } from '../lib/r2Client';
import { useSession } from '../lib/useSession';
import { cn } from '../lib/utils';
import { toast } from 'sonner';
import { api } from '../lib/api';

interface SimpleChapter {
  id: string;
  number: number;
  title?: string;
}

const SeriesCard: React.FC<{ series: Series; chapters?: SimpleChapter[]; invertColors?: boolean }> = ({ series, chapters: initialChapters, invertColors }) => {
  const { user, follows, toggleFollow } = useSession();
  const [loading, setLoading] = useState(false);
  const [chapters, setChapters] = useState<SimpleChapter[] | undefined>(initialChapters);
  const [fetchingChapters, setFetchingChapters] = useState(false);

  useEffect(() => {
    if (initialChapters && initialChapters.length > 0) {
      setChapters(initialChapters);
      setFetchingChapters(false);
    } else {
      setFetchingChapters(true);
      api.getChapters(series.id)
        .then(res => {
          const top3 = res.items
            .sort((a, b) => b.number - a.number)
            .slice(0, 3)
            .map(c => ({ id: c.id, number: c.number, title: c.title }));
          setChapters(top3);
        })
        .catch(console.error)
        .finally(() => setFetchingChapters(false));
    }
  }, [series.id, initialChapters]);

  const isOwner = user?.uid === series.authorId;
  const isFollowing = !!(follows && follows[series.id]);

  const handleFollowClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast.error('Takip etmek için önce giriş yapmalısın.');
      return;
    }
    setLoading(true);
    try {
      await toggleFollow(series.id);
    } catch (err: any) {
      toast.error(err.message || 'Bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const isManga = series.type === 'manga';
  const useCyan = (isManga && invertColors) || (!isManga && !invertColors);
  
  const borderColor = useCyan ? 'border-cyan-400' : 'border-red-600';
  const glowShadow = useCyan 
    ? 'shadow-[0_0_20px_rgba(6,182,212,0.25),_-4px_0_12px_rgba(6,182,212,0.4)]' 
    : 'shadow-[0_0_20px_rgba(220,38,38,0.25),_-4px_0_12px_rgba(220,38,38,0.4)]';
    
  const tagBorder = useCyan ? 'border-cyan-900/60' : 'border-red-900/60';
  const tagText = useCyan ? 'text-cyan-400' : 'text-red-500';
  const underlineColor = useCyan ? 'border-b-cyan-400' : 'border-b-red-600';
  const chapterBorder = useCyan ? 'border-cyan-900/40 hover:border-cyan-500/60' : 'border-red-900/40 hover:border-red-600/60';
  const chapterText = useCyan ? 'text-cyan-400' : 'text-red-400';

  return (
    <Link to={`/series/${series.id}`} className={cn("group relative flex h-full min-h-[21rem] flex-col overflow-hidden rounded-xl border-l-[3px] bg-[#0a0a0a] transition-all duration-300 hover:-translate-y-1 hover:brightness-110 md:min-h-[23.5rem] md:border-l-[4px] 2xl:min-h-[25rem]", borderColor, glowShadow)}>
      
      <div className="relative aspect-[3/4] w-full overflow-hidden shrink-0">
        <img 
          src={resolveAssetUrl(series.coverURL)} 
          alt={series.title} 
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/90 via-black/40 to-transparent pointer-events-none" />
        
        <div className="absolute bottom-2 left-2 right-2 flex flex-wrap gap-1 z-20">
          {series.categories?.slice(0, 2).map((cat) => (
             <span key={cat} className={cn("px-1.5 py-0.5 text-[7px] font-black uppercase tracking-widest rounded border bg-black/70 backdrop-blur-md", tagBorder, tagText)}>
               {cat}
             </span>
          ))}
        </div>

        {!isOwner && (
          <button
            onClick={handleFollowClick}
            disabled={loading}
            className="absolute top-1.5 left-1.5 z-30 flex h-6 w-6 items-center justify-center rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-white transition-all hover:bg-black/60"
            title={isFollowing ? 'Takibi Bırak' : 'Takip Et'}
          >
            {loading ? <Loader2 size={10} className="animate-spin text-white/70" /> : <Heart size={10} fill={isFollowing ? (isManga ? '#dc2626' : '#22d3ee') : 'none'} className={isFollowing ? (isManga ? 'text-red-500' : 'text-cyan-400') : 'text-white/70'} />}
          </button>
        )}
        
        <div className="absolute top-1.5 right-1.5 z-30 flex flex-col gap-0.5 items-end pointer-events-none">
          <div className="flex items-center gap-0.5 bg-black/60 backdrop-blur-md text-yellow-500 px-1.5 py-0.5 rounded border border-white/10 text-[7px] font-black tracking-wider uppercase">
            <Star size={7} fill="currentColor" />
            <span>{series.starAverage.toFixed(1)}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col space-y-1.5 bg-gradient-to-b from-[#0a0a0a] to-[#050505] p-2 sm:p-2.5 md:space-y-2">
        <div>
          <h3 className={cn("text-[10px] sm:text-[11px] font-black uppercase tracking-tighter text-white line-clamp-1 leading-tight border-b-2 inline-block pb-0.5", underlineColor)}>
            {series.title}
          </h3>
        </div>

        <div className="flex min-h-[66px] flex-1 flex-col justify-start space-y-1">
          {fetchingChapters ? (
            <div className="flex flex-col gap-1 w-full">
              {[1,2,3].map(i => <div key={i} className="h-[22px] w-full animate-pulse bg-white/5 rounded" />)}
            </div>
          ) : chapters && chapters.length > 0 ? (
            <div className="flex flex-col gap-1 w-full">
              {chapters.slice(0, 3).map((ch) => (
                <div
                  key={ch.id}
                  role="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    window.location.href = `/read/${series.id}/${ch.id}`;
                  }}
                  className={cn("flex items-center justify-between px-2 py-1 rounded border bg-black/40 transition-colors text-[8px] font-black uppercase tracking-wider group/chapter hover:brightness-125 hover:scale-[1.02]", chapterBorder)}
                >
                  <span className={chapterText}>Bölüm {ch.number}</span>
                  {ch.title && <span className="text-white/30 truncate ml-1 max-w-[60%] group-hover/chapter:text-white/50">{ch.title}</span>}
                </div>
              ))}
            </div>
          ) : (
             <div className="text-[8px] font-bold uppercase tracking-widest text-white/5 py-1 italic">Henüz bölüm yok</div>
          )}
        </div>
      </div>
    </Link>
  );
};

export default SeriesCard;
