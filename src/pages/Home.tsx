import { Suspense, lazy, useMemo, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Sparkles, Library, Quote } from 'lucide-react';
import { api } from '../lib/api';
import type { Series } from '../types';
import SeriesCard from '../components/SeriesCard';
import Footer from '../components/Footer';
import GlobalChat from '../components/GlobalChat';
import { ErrorBoundary } from '../components/ErrorBoundary';
import './BattleSlashHome.css';

const CompletedSeriesSlider = lazy(() => import('../components/CompletedSeriesSlider'));

const MAIN_BG = '/landing/dark-void-split-clean.png';
const ATMOS_BG = '/landing/dark-void-split.png';

function AmbientPetals() {
  const petals = useMemo(
    () =>
      Array.from({ length: 22 }, (_, index) => ({
        id: index,
        left: `${4 + Math.random() * 92}%`,
        top: `${8 + Math.random() * 78}%`,
        size: 6 + Math.random() * 10,
        delay: Math.random() * 8,
        duration: 9 + Math.random() * 7,
        rotate: -24 + Math.random() * 48,
      })),
    [],
  );

  return (
    <div className="void-petals pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {petals.map((petal) => (
        <span
          key={petal.id}
          className="void-petal absolute"
          style={{
            left: petal.left,
            top: petal.top,
            width: `${petal.size}px`,
            height: `${petal.size * 0.5}px`,
            animationDelay: `${petal.delay}s`,
            animationDuration: `${petal.duration}s`,
            transform: `rotate(${petal.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
}

function FloatingMists() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <span className="void-mist void-mist-left" />
      <span className="void-mist void-mist-right" />
      <span className="void-mist void-mist-center" />
      <span className="void-light-orb void-light-orb-left" />
      <span className="void-light-orb void-light-orb-right" />
    </div>
  );
}

function LightningRift() {
  return (
    <div className="pointer-events-none absolute inset-0 z-[7] overflow-hidden" aria-hidden>
      <svg className="void-rift-svg" viewBox="0 0 1440 1024" preserveAspectRatio="none">
        <defs>
          <filter id="voidGlow">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="1 0 0 0 0.52  0 1 0 0 0.35  0 0 1 0 1  0 0 0 1 0"
            />
          </filter>
        </defs>
        <path
          className="void-rift-glow"
          d="M830 0 L795 88 L815 170 L768 258 L785 366 L742 470 L760 574 L728 686 L741 796 L705 910 L688 1024"
          filter="url(#voidGlow)"
        />
        <path
          className="void-rift-main"
          d="M830 0 L795 88 L815 170 L768 258 L785 366 L742 470 L760 574 L728 686 L741 796 L705 910 L688 1024"
        />
        <path className="void-rift-branch" d="M785 170 L702 206 L664 266" />
        <path className="void-rift-branch" d="M742 470 L668 506 L622 566" />
        <path className="void-rift-branch" d="M728 686 L648 744 L618 814" />
        <path className="void-rift-branch" d="M795 88 L868 56 L902 18" />
        <path className="void-rift-branch" d="M760 574 L842 612 L886 682" />
      </svg>
    </div>
  );
}

function DesktopSplit() {
  return (
    <div className="relative hidden min-h-[100dvh] w-full overflow-hidden md:block">
      <div className="absolute inset-0">
        <img src={ATMOS_BG} alt="" aria-hidden="true" className="void-bg-atmos absolute inset-0 h-full w-full object-cover" />
        <img src={MAIN_BG} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(8,8,14,0.14)_44%,rgba(4,4,8,0.58)_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,4,8,0.42),transparent_28%,transparent_72%,rgba(6,4,10,0.42))]" />
      </div>

      <Link to="/manga" className="void-side-link void-side-link-manga" aria-label="Manga alanina git">
        <div className="void-side-overlay void-side-overlay-manga" />
        <motion.div whileHover={{ x: 10, y: -4 }} transition={{ type: 'spring', stiffness: 140, damping: 18 }} className="void-copy void-copy-left">
          <div className="void-kicker">Visual Side</div>
          <h1 className="void-title">Manga</h1>
          <p className="void-subtitle">Cizginin, panelin ve aksiyonun karanlik kapisi.</p>
          <div className="void-chip-row">
            <span className="void-chip">Aksiyon</span>
            <span className="void-chip">Fantastik</span>
            <span className="void-chip">Webtoon</span>
          </div>
        </motion.div>
      </Link>

      <Link to="/novel" className="void-side-link void-side-link-novel" aria-label="Novel alanina git">
        <div className="void-side-overlay void-side-overlay-novel" />
        <motion.div whileHover={{ x: -10, y: -4 }} transition={{ type: 'spring', stiffness: 140, damping: 18 }} className="void-copy void-copy-right">
          <div className="void-kicker">Written Side</div>
          <h1 className="void-title">Novel</h1>
          <p className="void-subtitle">Sis, mana ve uzun anlatilarin sessiz karanligi.</p>
          <div className="void-chip-row void-chip-row-right">
            <span className="void-chip">Isekai</span>
            <span className="void-chip">Dark Fantasy</span>
            <span className="void-chip">Progression</span>
          </div>
        </motion.div>
      </Link>

      <FloatingMists />
      <AmbientPetals />
      <LightningRift />
    </div>
  );
}

function MobileSplit() {
  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden md:hidden">
      <div className="absolute inset-0">
        <img src={ATMOS_BG} alt="" aria-hidden="true" className="void-bg-atmos absolute inset-0 h-full w-full object-cover" />
        <img src={MAIN_BG} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-[58%_center]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,6,10,0.2),rgba(5,6,10,0.76))]" />
      </div>
      <LightningRift />
      <FloatingMists />
      <AmbientPetals />

      <Link to="/manga" className="relative z-[4] flex min-h-[50dvh] flex-1 items-end p-7">
        <div className="void-copy max-w-[16rem]">
          <div className="void-kicker">Visual Side</div>
          <h2 className="void-title text-5xl">Manga</h2>
        </div>
      </Link>
      <div className="relative z-[4] h-px w-full bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      <Link to="/novel" className="relative z-[4] flex min-h-[50dvh] flex-1 items-end justify-end p-7 text-right">
        <div className="void-copy max-w-[16rem]">
          <div className="void-kicker">Written Side</div>
          <h2 className="void-title text-5xl">Novel</h2>
        </div>
      </Link>
    </div>
  );
}

function HomeSeriesContainer() {
  const [mangas, setMangas] = useState<Series[]>([]);
  const [novels, setNovels] = useState<Series[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getSeries({ type: 'manga' }),
      api.getSeries({ type: 'novel' })
    ]).then(([mRes, nRes]) => {
      const sortedMangas = [...mRes.items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const sortedNovels = [...nRes.items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setMangas(sortedMangas);
      setNovels(sortedNovels);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
       <div className="flex h-60 flex-col items-center justify-center gap-4 text-white/20">
         <div className="h-12 w-12 animate-spin rounded-full border-4 border-orange-600 border-t-transparent" />
         <div className="text-[10px] font-black uppercase tracking-[0.3em]">Seriler Yukleniyor</div>
       </div>
    );
  }

  const newestMangas = mangas.slice(0, 12);
  const newestNovels = novels.slice(0, 12);

  return (
    <div className="space-y-24">
      {/* En Yeni Mangalar */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 border-b border-white/10 pb-4 text-orange-400">
          <Sparkles size={24} />
          <h2 className="text-2xl font-black uppercase tracking-tighter italic">En Yeni Mangalar</h2>
        </div>
        {newestMangas.length > 0 ? (
          <div className="catalog-grid">
            {newestMangas.map((s) => <SeriesCard key={s.id} series={s} />)}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-xs font-bold uppercase tracking-widest text-white/30">
            Henüz manga bulunmuyor.
          </div>
        )}
      </section>

      {/* En Yeni Noveller */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 border-b border-white/10 pb-4 text-purple-400">
          <Sparkles size={24} />
          <h2 className="text-2xl font-black uppercase tracking-tighter italic">En Yeni Noveller</h2>
        </div>
        {newestNovels.length > 0 ? (
          <div className="catalog-grid">
            {newestNovels.map((s) => <SeriesCard key={s.id} series={s} />)}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-xs font-bold uppercase tracking-widest text-white/30">
            Henüz novel bulunmuyor.
          </div>
        )}
      </section>

      {/* Tüm Mangalar */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 border-b border-white/10 pb-4 text-orange-400">
          <Library size={24} />
          <h2 className="text-2xl font-black uppercase tracking-tighter italic">Tum Mangalar</h2>
        </div>
        {mangas.length > 0 ? (
          <div className="catalog-grid">
            {mangas.map((s) => <SeriesCard key={s.id} series={s} />)}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-xs font-bold uppercase tracking-widest text-white/30">
            Henüz manga bulunmuyor.
          </div>
        )}
      </section>

      {/* Tüm Noveller */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 border-b border-white/10 pb-4 text-purple-400">
          <Library size={24} />
          <h2 className="text-2xl font-black uppercase tracking-tighter italic">Tum Noveller</h2>
        </div>
        {novels.length > 0 ? (
          <div className="catalog-grid">
            {novels.map((s) => <SeriesCard key={s.id} series={s} />)}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-xs font-bold uppercase tracking-widest text-white/30">
            Henüz novel bulunmuyor.
          </div>
        )}
      </section>
    </div>
  );
}

export default function Home() {
  const [isAtTop, setIsAtTop] = useState(true);
  const [siteSettings, setSiteSettings] = useState<any>(null);
  const [randomQuote, setRandomQuote] = useState<string | null>(null);

  useEffect(() => {
    api.getSettings().then(res => {
      setSiteSettings(res.settings);
      if (res.settings?.quotes && res.settings.quotes.length > 0) {
        const qs = res.settings.quotes;
        setRandomQuote(qs[Math.floor(Math.random() * qs.length)]);
      }
    }).catch(console.error);
  }, []);

  useEffect(() => {
    const handleScrollVisibility = () => {
      // If we scroll past the first viewport, unmount the heavy landing animations
      const atTop = window.scrollY < window.innerHeight * 1.2;
      if (atTop !== isAtTop) setIsAtTop(atTop);
    };

    window.addEventListener('scroll', handleScrollVisibility, { passive: true });
    return () => window.removeEventListener('scroll', handleScrollVisibility);
  }, [isAtTop]);

  useEffect(() => {
    let isScrolling = false;
    const handleWheel = (e: WheelEvent) => {
      // Chat üzerinde scroll yapılıyorsa sayfayı kaydırmayı engelle
      if ((e.target as HTMLElement).closest('.global-chat-scroll-container')) {
        return;
      }
      // Snap down only when near the very top and significant scroll
      if (window.scrollY < 50 && e.deltaY > 20 && !isScrolling) {
         e.preventDefault();
         isScrolling = true;
         window.scrollTo({ top: window.innerHeight, behavior: 'smooth' });
         setTimeout(() => isScrolling = false, 1000);
      } 
      // Snap up only when near the viewport boundary and significant scroll up
      else if (window.scrollY > window.innerHeight - 50 && window.scrollY < window.innerHeight + 50 && e.deltaY < -20 && !isScrolling) {
         e.preventDefault();
         isScrolling = true;
         window.scrollTo({ top: 0, behavior: 'smooth' });
         setTimeout(() => isScrolling = false, 1000);
      }
    };
    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, []);

  return (
    <div className="battle-slash-home relative min-h-[100dvh] w-full overflow-x-hidden bg-black font-sans">
      <div className="min-h-[100dvh] w-full relative">
        {isAtTop ? (
          <>
            <DesktopSplit />
            <MobileSplit />
          </>
        ) : (
          <div className="absolute inset-0 bg-black" />
        )}
      </div>
      
      <div className="relative z-10 w-full bg-black min-h-screen">
        {/* Glow Line Ayraci Tam Arada - Absolute at top to separate from header */}
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-orange-600/50 to-transparent">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2/3 h-[3px] bg-gradient-to-r from-transparent via-orange-500 to-transparent shadow-[0_0_25px_rgba(249,115,22,1)]" />
        </div>

        <div className="pt-6">
          {/* Homepage Announcement & Quote Section */}
          <div className="mx-auto max-w-7xl px-6 md:px-10 xl:px-16 mb-4 space-y-4">
            {siteSettings?.announcement && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="group relative bg-[#0f0f0f]/40 px-6 py-4 backdrop-blur-3xl border border-white/5 rounded-3xl overflow-hidden shadow-xl"
              >
                <div className="absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-orange-500/30 to-transparent" />
                <div className="flex items-center gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-orange-600/10 text-orange-500 shadow-inner ring-1 ring-orange-500/10">
                    <Sparkles size={18} className="animate-pulse" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[9px] font-black uppercase tracking-[0.3em] text-orange-500/60 mb-1">📢 SİTE DUYURUSU</div>
                    <div className="text-sm font-bold text-white/80 leading-snug italic">
                      {siteSettings.announcement}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {randomQuote && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="relative group overflow-hidden rounded-3xl border border-orange-500/10 bg-gradient-to-br from-orange-600/5 via-transparent to-transparent px-8 py-5 transition-all hover:border-orange-500/20 shadow-xl backdrop-blur-md"
              >
                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none transform group-hover:scale-110 transition-transform duration-700">
                  <Quote size={40} className="text-orange-500" />
                </div>
                <div className="flex flex-col items-center text-center">
                  <p className="text-lg md:text-xl font-black uppercase italic tracking-tighter text-white/90 leading-tight drop-shadow-2xl max-w-4xl">
                    "{randomQuote}"
                  </p>
                </div>
              </motion.div>
            )}
          </div>

          <ErrorBoundary>
            <GlobalChat />
          </ErrorBoundary>
        </div>

        <div className="page-shell-content pb-20">
        <HomeSeriesContainer />

        <Suspense fallback={<div className="h-60 flex flex-col items-center justify-center gap-4 text-white/20"><div className="w-12 h-12 rounded-2xl border-2 border-orange-600 border-t-transparent animate-spin"/><div className="text-[10px] font-black uppercase tracking-[0.3em]">Yükleniyor...</div></div>}>
          <div className="space-y-32 mt-32">
            <CompletedSeriesSlider type="manga" />
            <CompletedSeriesSlider type="novel" />
          </div>
        </Suspense>
 
        </div>
        
        <Footer />
      </div>
    </div>
  );
}
