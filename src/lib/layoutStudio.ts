import type { LayoutStudioConfig, LayoutStudioPage, SiteTemplatePageKey } from '../types';

export type LayoutBlockDefinition = {
  id: string;
  label: string;
  description: string;
  pageKeys: SiteTemplatePageKey[];
};

export type LayoutViewport = 'desktop' | 'tablet' | 'mobile';

export type LayoutTemplateSlot = {
  id: string;
  title: string;
  description: string;
  span: Record<LayoutViewport, number>;
  minHeight: string;
};

export type LayoutPageTemplate = {
  key: SiteTemplatePageKey;
  title: string;
  description: string;
  columns: Record<LayoutViewport, number>;
  slots: LayoutTemplateSlot[];
};

export const LAYOUT_BLOCKS: LayoutBlockDefinition[] = [
  { id: 'home_announcement', label: 'Anasayfa Duyuru', description: 'Ustteki duyuru bandi.', pageKeys: ['home'] },
  { id: 'home_hero_slider', label: 'Anasayfa Hero Slider', description: 'Buyuk slider ve one cikan seri.', pageKeys: ['home'] },
  { id: 'home_manga_strip', label: 'Anasayfa Manga Seridi', description: 'Manga kisayol ve onerilenler.', pageKeys: ['home'] },
  { id: 'home_novel_strip', label: 'Anasayfa Novel Seridi', description: 'Novel kisayol ve onerilenler.', pageKeys: ['home'] },
  { id: 'manga_cover', label: 'Manga Kapak Hero', description: 'Manga sayfasinin ust hero alani.', pageKeys: ['manga'] },
  { id: 'manga_category_explorer', label: 'Manga Kategori Kesfi', description: 'Kategori chip paneli.', pageKeys: ['manga'] },
  { id: 'manga_grid', label: 'Tum Mangalar Grid', description: 'Ana seri listesi.', pageKeys: ['manga'] },
  { id: 'manga_popular_panel', label: 'Manga Populer Panel', description: 'Gun, hafta, ay, tum zamanlar.', pageKeys: ['manga'] },
  { id: 'manga_updates_panel', label: 'Manga Son Guncellemeler', description: 'Sag panelde son guncellenenler.', pageKeys: ['manga'] },
  { id: 'manga_favorite_panel', label: 'Manga Haftanin Favorisi', description: 'One cikan promo kutusu.', pageKeys: ['manga'] },
  { id: 'novel_cover', label: 'Novel Kapak Hero', description: 'Novel sayfasinin ust hero alani.', pageKeys: ['novel'] },
  { id: 'novel_category_explorer', label: 'Novel Kategori Kesfi', description: 'Kategori chip paneli.', pageKeys: ['novel'] },
  { id: 'novel_grid', label: 'Tum Noveller Grid', description: 'Ana seri listesi.', pageKeys: ['novel'] },
  { id: 'novel_popular_panel', label: 'Novel Populer Panel', description: 'Gun, hafta, ay, tum zamanlar.', pageKeys: ['novel'] },
  { id: 'novel_updates_panel', label: 'Novel Son Guncellemeler', description: 'Sag panelde son guncellenenler.', pageKeys: ['novel'] },
  { id: 'novel_favorite_panel', label: 'Novel Haftanin Favorisi', description: 'One cikan promo kutusu.', pageKeys: ['novel'] },
  { id: 'contact_intro', label: 'Iletisim Intro', description: 'Iletisim sayfasi baslik bolumu.', pageKeys: ['contact'] },
  { id: 'contact_form', label: 'Iletisim Form Kutusu', description: 'Iletisim ana form kapsayicisi.', pageKeys: ['contact'] },
  { id: 'feed_composer', label: 'Akis Gonderi Olustur', description: 'Post yazma alani.', pageKeys: ['feed'] },
  { id: 'feed_tabs', label: 'Akis Sekmeleri', description: 'Takip edilenler ve tumu gecisi.', pageKeys: ['feed'] },
  { id: 'feed_posts', label: 'Akis Gonderi Liste', description: 'Post kartlari listesi.', pageKeys: ['feed'] },
  { id: 'series_cover', label: 'Seri Detay Hero', description: 'Seri ust kapak alani.', pageKeys: ['series_detail'] },
  { id: 'series_meta', label: 'Seri Meta Bilgileri', description: 'Yildiz, takip, durum ve etiketler.', pageKeys: ['series_detail'] },
  { id: 'series_chapters', label: 'Seri Bolum Listesi', description: 'Bolumlerin listelendigi alan.', pageKeys: ['series_detail'] },
  { id: 'series_reviews', label: 'Seri Yorum ve Incelemeler', description: 'Inceleme ve yorum modulu.', pageKeys: ['series_detail'] },
  { id: 'reader_topbar', label: 'Okuyucu Ust Bar', description: 'Bolum, geri donus, ilerleme alani.', pageKeys: ['reader'] },
  { id: 'reader_content', label: 'Okuyucu Icerik Alani', description: 'Bolum sayfalari veya novel icerigi.', pageKeys: ['reader'] },
  { id: 'reader_bottom_nav', label: 'Okuyucu Alt Gecis', description: 'Onceki sonraki bolum gecisi.', pageKeys: ['reader'] },
];

export const PAGE_LAYOUT_TEMPLATES: LayoutPageTemplate[] = [
  {
    key: 'home',
    title: 'Anasayfa',
    description: 'Hazir ana sayfa sablonu.',
    columns: { desktop: 12, tablet: 8, mobile: 4 },
    slots: [
      { id: 'home_announcement_slot', title: 'Duyuru Alani', description: 'En ust yatay alan.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '7rem' },
      { id: 'home_hero_slot', title: 'Hero Alani', description: 'Buyuk slider ve vitrin.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '14rem' },
      { id: 'home_manga_slot', title: 'Manga Kesfi', description: 'Manga seridi veya bloklari.', span: { desktop: 6, tablet: 8, mobile: 4 }, minHeight: '12rem' },
      { id: 'home_novel_slot', title: 'Novel Kesfi', description: 'Novel seridi veya bloklari.', span: { desktop: 6, tablet: 8, mobile: 4 }, minHeight: '12rem' },
    ],
  },
  {
    key: 'manga',
    title: 'Manga',
    description: 'Manga sayfa maketi.',
    columns: { desktop: 12, tablet: 8, mobile: 4 },
    slots: [
      { id: 'manga_cover_slot', title: 'Kapak Alani', description: 'Sayfa ust hero bolumu.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '10rem' },
      { id: 'manga_category_slot', title: 'Kategori Kesfi', description: 'Chip ve kategori paneli.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '9rem' },
      { id: 'manga_grid_slot', title: 'Tum Mangalar', description: 'Ana grid listeleme.', span: { desktop: 8, tablet: 8, mobile: 4 }, minHeight: '18rem' },
      { id: 'manga_popular_slot', title: 'Populer Seriler', description: 'Sag panel ust alani.', span: { desktop: 4, tablet: 4, mobile: 4 }, minHeight: '11rem' },
      { id: 'manga_updates_slot', title: 'Son Guncellemeler', description: 'Sag panel orta alani.', span: { desktop: 4, tablet: 4, mobile: 4 }, minHeight: '8rem' },
      { id: 'manga_favorite_slot', title: 'Haftanin Favorisi', description: 'Sag panel alt alani.', span: { desktop: 4, tablet: 4, mobile: 4 }, minHeight: '7rem' },
    ],
  },
  {
    key: 'novel',
    title: 'Novel',
    description: 'Novel sayfa maketi.',
    columns: { desktop: 12, tablet: 8, mobile: 4 },
    slots: [
      { id: 'novel_cover_slot', title: 'Kapak Alani', description: 'Sayfa ust hero bolumu.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '10rem' },
      { id: 'novel_category_slot', title: 'Kategori Kesfi', description: 'Chip ve kategori paneli.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '9rem' },
      { id: 'novel_grid_slot', title: 'Tum Noveller', description: 'Ana grid listeleme.', span: { desktop: 8, tablet: 8, mobile: 4 }, minHeight: '18rem' },
      { id: 'novel_popular_slot', title: 'Populer Seriler', description: 'Sag panel ust alani.', span: { desktop: 4, tablet: 4, mobile: 4 }, minHeight: '11rem' },
      { id: 'novel_updates_slot', title: 'Son Guncellemeler', description: 'Sag panel orta alani.', span: { desktop: 4, tablet: 4, mobile: 4 }, minHeight: '8rem' },
      { id: 'novel_favorite_slot', title: 'Haftanin Favorisi', description: 'Sag panel alt alani.', span: { desktop: 4, tablet: 4, mobile: 4 }, minHeight: '7rem' },
    ],
  },
  {
    key: 'contact',
    title: 'Iletisim',
    description: 'Iletisim form maketi.',
    columns: { desktop: 12, tablet: 8, mobile: 4 },
    slots: [
      { id: 'contact_intro_slot', title: 'Ust Aciklama', description: 'Baslik ve giris metni.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '7rem' },
      { id: 'contact_form_slot', title: 'Form Kutusu', description: 'Ana iletisim form kapsayicisi.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '14rem' },
    ],
  },
  {
    key: 'feed',
    title: 'Akis',
    description: 'Sosyal akis sayfa maketi.',
    columns: { desktop: 12, tablet: 8, mobile: 4 },
    slots: [
      { id: 'feed_tabs_slot', title: 'Sekme Alani', description: 'Akis gecis alanlari.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '6rem' },
      { id: 'feed_composer_slot', title: 'Gonderi Yazma', description: 'Composer kutusu.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '9rem' },
      { id: 'feed_posts_slot', title: 'Gonderi Akisi', description: 'Liste kartlari.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '16rem' },
    ],
  },
  {
    key: 'series_detail',
    title: 'Seri Sablonu',
    description: 'Tum seri detaylarina uygulanan maket.',
    columns: { desktop: 12, tablet: 8, mobile: 4 },
    slots: [
      { id: 'series_cover_slot', title: 'Seri Hero', description: 'Kapak ve ust bilgi alani.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '12rem' },
      { id: 'series_meta_slot', title: 'Meta Bilgiler', description: 'Takip, puan, etiketler.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '8rem' },
      { id: 'series_chapters_slot', title: 'Bolumler', description: 'Bolum liste alani.', span: { desktop: 7, tablet: 8, mobile: 4 }, minHeight: '15rem' },
      { id: 'series_reviews_slot', title: 'Incelemeler', description: 'Yorum ve inceleme modulu.', span: { desktop: 5, tablet: 8, mobile: 4 }, minHeight: '15rem' },
    ],
  },
  {
    key: 'reader',
    title: 'Bolum Sablonu',
    description: 'Okuyucu sayfa maketi.',
    columns: { desktop: 12, tablet: 8, mobile: 4 },
    slots: [
      { id: 'reader_topbar_slot', title: 'Ust Bar', description: 'Baslik ve kontrol cubugu.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '6rem' },
      { id: 'reader_content_slot', title: 'Okuma Alani', description: 'Bolum icerigi.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '18rem' },
      { id: 'reader_bottom_slot', title: 'Alt Gecis', description: 'Sonraki onceki bolum alanlari.', span: { desktop: 12, tablet: 8, mobile: 4 }, minHeight: '6rem' },
    ],
  },
];

const DEFAULT_BLOCK_ASSIGNMENTS: Record<SiteTemplatePageKey, Record<string, string>> = {
  home: {
    home_announcement_slot: 'home_announcement',
    home_hero_slot: 'home_hero_slider',
    home_manga_slot: 'home_manga_strip',
    home_novel_slot: 'home_novel_strip',
  },
  manga: {
    manga_cover_slot: 'manga_cover',
    manga_category_slot: 'manga_category_explorer',
    manga_grid_slot: 'manga_grid',
    manga_popular_slot: 'manga_popular_panel',
    manga_updates_slot: 'manga_updates_panel',
    manga_favorite_slot: 'manga_favorite_panel',
  },
  novel: {
    novel_cover_slot: 'novel_cover',
    novel_category_slot: 'novel_category_explorer',
    novel_grid_slot: 'novel_grid',
    novel_popular_slot: 'novel_popular_panel',
    novel_updates_slot: 'novel_updates_panel',
    novel_favorite_slot: 'novel_favorite_panel',
  },
  contact: {
    contact_intro_slot: 'contact_intro',
    contact_form_slot: 'contact_form',
  },
  feed: {
    feed_tabs_slot: 'feed_tabs',
    feed_composer_slot: 'feed_composer',
    feed_posts_slot: 'feed_posts',
  },
  series_detail: {
    series_cover_slot: 'series_cover',
    series_meta_slot: 'series_meta',
    series_chapters_slot: 'series_chapters',
    series_reviews_slot: 'series_reviews',
  },
  reader: {
    reader_topbar_slot: 'reader_topbar',
    reader_content_slot: 'reader_content',
    reader_bottom_slot: 'reader_bottom_nav',
  },
};

export const DEFAULT_LAYOUT_STUDIO: LayoutStudioConfig = {
  pages: PAGE_LAYOUT_TEMPLATES.map((template) => ({
    key: template.key,
    title: template.title,
    description: template.description,
    sections: template.slots.map((slot) => ({
      id: slot.id,
      title: slot.title,
      blockIds: DEFAULT_BLOCK_ASSIGNMENTS[template.key][slot.id] ? [DEFAULT_BLOCK_ASSIGNMENTS[template.key][slot.id]] : [],
    })),
  })),
};

export const getLayoutBlocksForPage = (pageKey: SiteTemplatePageKey) =>
  LAYOUT_BLOCKS.filter((block) => block.pageKeys.includes(pageKey));

export const getLayoutBlockById = (blockId: string) => LAYOUT_BLOCKS.find((block) => block.id === blockId);

export const getLayoutTemplate = (pageKey: SiteTemplatePageKey) => PAGE_LAYOUT_TEMPLATES.find((page) => page.key === pageKey);

export const normalizeLayoutStudioConfig = (config?: LayoutStudioConfig): LayoutStudioConfig => {
  if (!config?.pages?.length) return DEFAULT_LAYOUT_STUDIO;

  return {
    pages: PAGE_LAYOUT_TEMPLATES.map((template) => {
      const existingPage = config.pages.find((page) => page.key === template.key);
      const sections = template.slots.map((slot) => {
        const existingSection = existingPage?.sections.find((section) => section.id === slot.id);
        return {
          id: slot.id,
          title: slot.title,
          blockIds: existingSection?.blockIds?.slice(0, 1) || [],
        };
      });
      return {
        key: template.key,
        title: existingPage?.title || template.title,
        description: existingPage?.description || template.description,
        sections,
      } as LayoutStudioPage;
    }),
  };
};
