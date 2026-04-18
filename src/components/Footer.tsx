import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Book, Facebook, Heart, Instagram, Mail, Youtube } from 'lucide-react';
import { api } from '../lib/api';
import type { CustomPage, SiteSettings } from '../types';

export default function Footer() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [pages, setPages] = useState<CustomPage[]>([]);

  useEffect(() => {
    api.getSettings().then((response) => setSettings(response.settings)).catch(console.error);
    api.getPages().then((response) => setPages(response.items)).catch(console.error);
  }, []);

  const footerPages = useMemo(() => pages.filter((item) => item.isPublished && item.location === 'footer'), [pages]);
  const supportPages = useMemo(() => pages.filter((item) => item.isPublished && item.location === 'header'), [pages]);
  const getPageHref = (page: CustomPage) => `/pages/${encodeURIComponent(page.slug || page.id)}`;
  const siteName = settings?.siteName || 'MangaNovel';
  const [firstPart, ...rest] = siteName.split(' ');

  return (
    <footer className="border-t border-white/10 bg-zinc-950 px-4 pb-8 pt-16 sm:px-6">
      <div className="site-shell mb-16 grid grid-cols-1 gap-10 md:grid-cols-2 xl:grid-cols-4">
        <div className="space-y-6">
          <Link to="/" className="group flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-orange-600 transition-transform group-hover:rotate-12">
              {settings?.logoURL ? <img src={settings.logoURL} alt={siteName} className="h-full w-full object-cover" /> : <Book className="text-white" size={20} />}
            </div>
            <span className="text-2xl font-black uppercase italic tracking-tighter text-white">
              {firstPart}
              <span className="text-orange-600">{rest.length ? ` ${rest.join(' ')}` : ''}</span>
            </span>
          </Link>
          <p className="text-sm font-medium italic leading-relaxed text-white/40">
            Site bilgileri ve statik sayfalar artik panelden yonetilebilir.
          </p>
          <div className="flex gap-4">
            {settings?.instagramUrl && <a href={settings.instagramUrl} target="_blank" rel="noreferrer" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/40 transition-all hover:border-orange-600 hover:text-orange-600"><Instagram size={18} /></a>}
            {settings?.facebookUrl && <a href={settings.facebookUrl} target="_blank" rel="noreferrer" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/40 transition-all hover:border-orange-600 hover:text-orange-600"><Facebook size={18} /></a>}
            {settings?.youtubeUrl && <a href={settings.youtubeUrl} target="_blank" rel="noreferrer" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/40 transition-all hover:border-orange-600 hover:text-orange-600"><Youtube size={18} /></a>}
            {settings?.discordUrl && <a href={settings.discordUrl} target="_blank" rel="noreferrer" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/40 transition-all hover:border-orange-600 hover:text-orange-600"><Mail size={18} /></a>}
          </div>
        </div>

        <div>
          <h4 className="mb-6 text-xs font-black uppercase italic tracking-widest text-white">Hizli Menu</h4>
          <ul className="space-y-4">
            <li><Link to="/manga" className="text-sm font-bold uppercase italic text-white/40 transition-colors hover:text-white">Manga Arsivi</Link></li>
            <li><Link to="/novel" className="text-sm font-bold uppercase italic text-white/40 transition-colors hover:text-white">Novel Arsivi</Link></li>
            <li><Link to="/ranking" className="text-sm font-bold uppercase italic text-white/40 transition-colors hover:text-white">Siralama</Link></li>
            <li><Link to="/search" className="text-sm font-bold uppercase italic text-white/40 transition-colors hover:text-white">Arama</Link></li>
            {footerPages.map((page) => <li key={page.id}><Link to={getPageHref(page)} className="text-sm font-bold uppercase italic text-white/40 transition-colors hover:text-white">{page.title}</Link></li>)}
          </ul>
        </div>

        <div>
          <h4 className="mb-6 text-xs font-black uppercase italic tracking-widest text-white">Destek</h4>
          <ul className="space-y-4">
            {supportPages.slice(0, 4).map((page) => <li key={page.id}><Link to={getPageHref(page)} className="text-sm font-bold uppercase italic text-white/40 transition-colors hover:text-white">{page.title}</Link></li>)}
            <li><Link to="/contact" className="text-sm font-bold uppercase italic text-white/40 transition-colors hover:text-white">Iletisim</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="mb-6 text-xs font-black uppercase italic tracking-widest text-white">Topluluk</h4>
          <p className="mb-4 text-xs font-medium italic text-white/40">Sosyal medya alanlari panelden guncellenir.</p>
          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white/45">
            {settings?.siteTitleText || settings?.siteName || 'MangaNovel'}
          </div>
        </div>
      </div>

      <div className="site-shell flex flex-col items-center justify-between gap-4 border-t border-white/5 pt-8 md:flex-row">
        <p className="text-[10px] font-black uppercase italic tracking-widest text-white/20">© 2026 {siteName.toUpperCase()}</p>
        <div className="flex items-center gap-1 text-[10px] font-black uppercase italic tracking-widest text-white/20">MADE WITH <Heart size={10} className="text-red-500/50" fill="currentColor" /> BY TEAM</div>
      </div>
    </footer>
  );
}
