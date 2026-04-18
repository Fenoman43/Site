import { Star, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import type { Series, SeriesType } from '../types';
import { resolveAssetUrl } from '../lib/r2Client';

type Props = {
  type: SeriesType;
  items: Series[];
};

export default function FeaturedSeriesCarousel({ type, items }: Props) {
  const [[page, direction], setPage] = useState([0, 0]);

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = window.setInterval(() => {
      setPage([page + 1, 1]);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [page, items.length]);

  if (!items.length) return null;

  const activeIndex = ((page % items.length) + items.length) % items.length;
  const series = items[activeIndex];
  const coverUrl = resolveAssetUrl(series.coverURL);

  const slideVariants = {
    enter: (direction: number) => ({
      x: direction > 0 ? '100%' : '-100%',
      opacity: 0,
      scale: 0.95
    }),
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1,
      scale: 1
    },
    exit: (direction: number) => ({
      zIndex: 0,
      x: direction < 0 ? '100%' : '-100%',
      opacity: 0,
      scale: 0.95
    })
  };

  return (
    <section className="relative w-full overflow-hidden py-12 px-2 md:px-12 bg-black">
      <div className="relative z-20 mb-6 block md:hidden">
        <div className="overflow-hidden rounded-[1.75rem] border border-white/10 bg-white/[0.04] shadow-2xl">
          <Link to={`/series/${series.id}`} className="block">
            <div className="relative aspect-[16/10] overflow-hidden">
              <img src={coverUrl} alt={series.title} className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/10" />
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="rounded-full border border-white/15 bg-black/40 px-3 py-1 text-[9px] font-black uppercase tracking-[0.22em] text-white/70">
                    {type === 'manga' ? 'Manga' : 'Novel'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-600 px-2.5 py-1 text-[10px] font-black text-white">
                    <Star size={12} fill="currentColor" />
                    {series.starAverage.toFixed(1)}
                  </span>
                </div>
                <h2 className="line-clamp-2 text-2xl font-black uppercase italic tracking-tighter text-white">
                  {series.title}
                </h2>
                <p className="mt-2 line-clamp-3 text-sm leading-6 text-white/75">
                  {series.description}
                </p>
              </div>
            </div>
          </Link>
          <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3">
            <button
              onClick={() => setPage([page - 1, -1])}
              className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 p-3 text-white transition-all hover:bg-white/15"
            >
              <ChevronLeft size={20} />
            </button>
            <div className="flex min-w-0 flex-1 justify-center gap-2">
              {items.map((_, index) => (
                <span key={index} className={`h-2.5 rounded-full transition-all ${index === activeIndex ? 'w-8 bg-orange-500' : 'w-2.5 bg-white/25'}`} />
              ))}
            </div>
            <button
              onClick={() => setPage([page + 1, 1])}
              className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 p-3 text-white transition-all hover:bg-white/15"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </div>

      {/* FULL BACKGROUND IMAGE (SHARP + VIGNEtTE) */}
      <AnimatePresence initial={false}>
        <motion.div 
          key={activeIndex}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8 }}
          className="absolute inset-0 z-0"
        >
          <img 
            src={coverUrl}
            className="w-full h-full object-cover opacity-20 blur-[20px] scale-105"
            alt=""
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black via-transparent to-black" />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-transparent to-black" />
        </motion.div>
      </AnimatePresence>

      <div className="relative z-10 mx-auto hidden w-full max-w-[1300px] min-h-[320px] md:block md:h-[380px]">
        
        {/* Navigation Buttons */}
        <button 
          onClick={() => setPage([page - 1, -1])}
          className="absolute left-0 lg:-left-12 top-1/2 -translate-y-1/2 z-40 p-3 md:p-4 bg-white/5 hover:bg-white/20 hover:scale-110 active:scale-95 transition-all text-white backdrop-blur-md rounded-full shadow-2xl border border-white/10"
        >
          <ChevronLeft size={32} />
        </button>
        <button 
           onClick={() => setPage([page + 1, 1])}
           className="absolute right-0 lg:-right-12 top-1/2 -translate-y-1/2 z-40 p-3 md:p-4 bg-white/5 hover:bg-white/20 hover:scale-110 active:scale-95 transition-all text-white backdrop-blur-md rounded-full shadow-2xl border border-white/10"
        >
          <ChevronRight size={32} />
        </button>

        {/* Carousel Active Track */}
        <div className="relative w-full h-full px-12 lg:px-0">
          <AnimatePresence initial={false} custom={direction}>
            <motion.div
              key={page}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                x: { type: 'spring', stiffness: 220, damping: 28 },
                opacity: { duration: 0.4 }
              }}
              className="absolute inset-0 w-full h-full"
            >
              <Link to={`/series/${series.id}`} className="relative w-full h-full block group drop-shadow-[0_40px_80px_rgba(0,0,0,0.8)]">
                <div className="relative w-full h-full bg-black/40 backdrop-blur-sm rounded-xl md:rounded-2xl border border-white/5">

                  {/* LEFT PANEL */}
                  <div 
                    className="absolute inset-0 overflow-hidden z-0 rounded-xl md:rounded-2xl"
                    style={{ clipPath: 'polygon(0 0, calc(65% - 2.5px) 0, calc(49% - 2.5px) 100%, 0 100%)' }}
                  >
                     <img src={coverUrl} alt="" className="absolute inset-0 w-full h-full object-cover blur-[8px] scale-110 opacity-40" />
                     <div className="absolute inset-0 bg-black/40" />
                     
                     <div className="absolute inset-x-0 inset-y-0 p-4 sm:p-6 md:p-8 pr-[44%] md:pr-[48%] flex flex-col">
                        <div className="mt-2 md:mt-4">
                          <h2 className="text-[1.8rem] sm:text-3xl md:text-[3.2rem] leading-[1] font-black uppercase tracking-tighter italic text-white drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)] line-clamp-2">
                            {series.title}
                          </h2>
                        </div>
                        
                        <div className="flex-1 my-3 md:my-5 flex items-center overflow-hidden">
                          <p className="text-[11px] sm:text-xs md:text-[14px] text-white/75 font-medium line-clamp-4 xl:line-clamp-6 leading-relaxed">
                            {series.description}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-1.5 shrink-0 mb-2 md:mb-4">
                          {series.categories.slice(0, 4).map(c => (
                            <span key={c} className="rounded-full border border-white/20 bg-white/10 px-2 md:px-3 py-1 md:py-1.5 text-[8px] md:text-[10px] font-black uppercase tracking-[0.16em] text-white backdrop-blur-md">
                              {c}
                            </span>
                          ))}
                        </div>
                     </div>

                     <div className="absolute top-4 md:top-6 right-8 md:right-10 z-30 bg-orange-600 backdrop-blur text-white px-3 md:px-4 py-1.5 md:py-2 rounded-xl flex items-center gap-1.5 md:gap-2 shadow-[0_10px_30px_rgba(234,88,12,0.6)] rotate-3">
                       <Star fill="currentColor" className="w-3 h-3 md:w-4 md:h-4 text-white" />
                       <span className="font-black text-sm md:text-lg">{series.starAverage.toFixed(1)}</span>
                     </div>
                  </div>

                  {/* RIGHT PANEL — Shifted up (5% offset instead of 10%) */}
                  <div 
                    className="absolute inset-0 top-[5%] bottom-[-5%] z-10 overflow-hidden bg-black/60 rounded-xl md:rounded-2xl shadow-[-20px_0_40px_rgba(0,0,0,0.5)] border border-white/10 transition-transform duration-[1000ms] group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                    style={{ clipPath: 'polygon(calc(65% + 2.5px) 0, 100% 0, 100% 100%, calc(49% + 2.5px) 100%)' }}
                  >
                    <img src={coverUrl} alt="" className="absolute inset-0 w-full h-full object-cover blur-[15px] opacity-30 scale-125 saturate-150" />
                    
                    <div className="absolute inset-0 left-[55%] right-0 p-3 md:p-6 flex items-center justify-center">
                        <img src={coverUrl} alt="" className="h-full w-full object-contain drop-shadow-[0_20px_50px_rgba(0,0,0,0.9)] transition-transform duration-[1500ms] group-hover:scale-105" />
                    </div>
                    
                    <div className="absolute inset-0 bg-gradient-to-l from-black/40 via-transparent to-black/70 opacity-60 pointer-events-none" />
                  </div>

                </div>

              </Link>
            </motion.div>
          </AnimatePresence>
        </div>

      </div>
    </section>
  );
}
