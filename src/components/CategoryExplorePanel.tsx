import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CategoryPanelItem, SeriesType } from '../types';
import { cn } from '../lib/utils';

type Props = {
  type: SeriesType;
  items: CategoryPanelItem[];
};

export default function CategoryExplorePanel({ type, items }: Props) {
  const palette =
    type === 'manga'
      ? {
          accent: 'text-orange-300',
          border: 'border-orange-500/15',
          chip: 'hover:border-orange-400/35 hover:bg-orange-400/10',
          backdrop: 'from-slate-950/88 via-slate-900/86 to-orange-950/76',
        }
      : {
          accent: 'text-sky-200',
          border: 'border-sky-400/15',
          chip: 'hover:border-sky-300/35 hover:bg-sky-400/10',
          backdrop: 'from-slate-950/88 via-slate-900/86 to-slate-800/76',
        };

  return (
    <section className={cn('relative overflow-hidden rounded-[2rem] border p-6 md:p-8', palette.border)}>
      <div className={cn('absolute inset-0 bg-gradient-to-br', palette.backdrop)} />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_35%)]" />
      <div className="absolute right-10 top-5 h-28 w-28 rounded-full border border-white/8 bg-white/5 blur-[1px]" />

      <div className="relative z-10 space-y-6">
        <div className="space-y-4">
          <div className={cn('flex items-center gap-3 text-xs font-black uppercase tracking-[0.28em]', palette.accent)}>
            <Compass size={16} />
            Kategorilere Gore Kesfet
          </div>
          <div className="h-px w-24 bg-white/18" />
        </div>

        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <Link
              key={item.id}
              to={`/search?type=${encodeURIComponent(type)}&category=${encodeURIComponent(item.name)}`}
              className={cn(
                'rounded-full border border-white/6 bg-white/[0.04] px-4 py-1.5 text-xs font-black uppercase tracking-widest text-white/80 transition-all',
                palette.chip,
              )}
            >
              {item.name} <span className="text-[10px] opacity-40">({item.count})</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
