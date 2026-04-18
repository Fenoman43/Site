type AvatarEffectDefinition = {
  key: string;
  label: string;
  title: string;
  description: string;
  price: number;
};

type AvatarEffectFamily = {
  key: string;
  title: string;
  note: string;
  items: AvatarEffectDefinition[];
};

export const AVATAR_EFFECT_FAMILIES: AvatarEffectFamily[] = [
  {
    key: 'solid',
    title: 'Duz',
    note: 'Temiz halka, parlak metal ve saf renk gecisleri.',
    items: [
      { key: 'effect-gold', label: 'Gold', title: 'Gold Frame', description: 'Altin premium avatar cercevesi.', price: 120 },
      { key: 'effect-silver', label: 'Silver', title: 'Silver Frame', description: 'Temiz gumus avatar cercevesi.', price: 90 },
      { key: 'effect-obsidian', label: 'Obsidian', title: 'Obsidian Frame', description: 'Koyu premium avatar cercevesi.', price: 100 },
      { key: 'effect-solid-ruby', label: 'Ruby', title: 'Ruby Frame', description: 'Derin kirmizi duz avatar cercevesi.', price: 110 },
      { key: 'effect-solid-emerald', label: 'Emerald', title: 'Emerald Frame', description: 'Zengin yesil duz avatar cercevesi.', price: 110 },
      { key: 'effect-solid-sapphire', label: 'Sapphire', title: 'Sapphire Frame', description: 'Soguk mavi duz avatar cercevesi.', price: 110 },
      { key: 'effect-solid-amethyst', label: 'Amethyst', title: 'Amethyst Frame', description: 'Mor kristal duz avatar cercevesi.', price: 115 },
      { key: 'effect-solid-rose', label: 'Rose', title: 'Rose Frame', description: 'Pembe alt tonlu duz avatar cercevesi.', price: 115 },
    ],
  },
  {
    key: 'neon',
    title: 'Neon',
    note: 'Sabit neon halka ve parlak renkli kenarlar.',
    items: [
      { key: 'effect-neon-static', label: 'Cyan', title: 'Neon Static', description: 'Sabit neon isik efekti.', price: 140 },
      { key: 'effect-neon-lime', label: 'Lime', title: 'Neon Lime', description: 'Canli yesil neon halka.', price: 145 },
      { key: 'effect-neon-violet', label: 'Violet', title: 'Neon Violet', description: 'Mor neon parlama halkasi.', price: 145 },
      { key: 'effect-neon-magenta', label: 'Magenta', title: 'Neon Magenta', description: 'Pembe neon cember.', price: 145 },
      { key: 'effect-neon-amber', label: 'Amber', title: 'Neon Amber', description: 'Turuncu neon halka.', price: 145 },
      { key: 'effect-neon-ice', label: 'Ice', title: 'Neon Ice', description: 'Buz mavi neon isik cercevesi.', price: 150 },
    ],
  },
  {
    key: 'pulse',
    title: 'Pulse',
    note: 'Atip sonebilen yumusak enerji halkalari.',
    items: [
      { key: 'effect-pulse', label: 'Pulse Cyan', title: 'Pulse', description: 'Nefes alan neon pulse efekti.', price: 150 },
      { key: 'effect-pulse-rose', label: 'Pulse Rose', title: 'Pulse Rose', description: 'Pembe atimli avatar halkasi.', price: 155 },
      { key: 'effect-pulse-violet', label: 'Pulse Violet', title: 'Pulse Violet', description: 'Mor pulse efektli cerceve.', price: 155 },
      { key: 'effect-pulse-lime', label: 'Pulse Lime', title: 'Pulse Lime', description: 'Yesil pulse enerji halkasi.', price: 155 },
      { key: 'effect-pulse-gold', label: 'Pulse Gold', title: 'Pulse Gold', description: 'Altin tonlu nabiz cercevesi.', price: 160 },
    ],
  },
  {
    key: 'flow',
    title: 'Akan',
    note: 'Cizgileri akiyormus gibi hareket eden cerceveler.',
    items: [
      { key: 'effect-flow', label: 'Flow Blue', title: 'Flow', description: 'Akisli mavi neon cerceve.', price: 160 },
      { key: 'effect-flow-teal', label: 'Flow Teal', title: 'Flow Teal', description: 'Turkuaz akiskan halka.', price: 165 },
      { key: 'effect-flow-violet', label: 'Flow Violet', title: 'Flow Violet', description: 'Mor akisli enerji cemberi.', price: 165 },
      { key: 'effect-flow-sunset', label: 'Flow Sunset', title: 'Flow Sunset', description: 'Turuncu pembe akisli halka.', price: 170 },
    ],
  },
  {
    key: 'energy',
    title: 'Daginik Enerji',
    note: 'Bulanik, sacilan ve yuksek enerjili glow efektleri.',
    items: [
      { key: 'effect-energy', label: 'Energy Cyan', title: 'Energy', description: 'Yuksek enerjili neon cerceve.', price: 170 },
      { key: 'effect-energy-plasma', label: 'Energy Plasma', title: 'Energy Plasma', description: 'Mor pembe plazma enerji halkasi.', price: 175 },
      { key: 'effect-energy-toxic', label: 'Energy Toxic', title: 'Energy Toxic', description: 'Asit yesili daginik enerji cercevesi.', price: 175 },
      { key: 'effect-energy-storm', label: 'Energy Storm', title: 'Energy Storm', description: 'Mavi beyaz firtina glow halkasi.', price: 180 },
    ],
  },
  {
    key: 'fire',
    title: 'Patlayan / Alevli',
    note: 'Patlayan ates, kor ve elemental aura cerceveleri.',
    items: [
      { key: 'effect-fire', label: 'Inferno', title: 'Fire', description: 'Alevli avatar cercevesi.', price: 180 },
      { key: 'effect-fire-ember', label: 'Ember', title: 'Fire Ember', description: 'Kor turuncusu patlayan halka.', price: 185 },
      { key: 'effect-fire-frost', label: 'Frostfire', title: 'Fire Frost', description: 'Mavi ates aura cercevesi.', price: 190 },
      { key: 'effect-fire-volcanic', label: 'Volcanic', title: 'Fire Volcanic', description: 'Lav tonlu yogun patlama halkasi.', price: 195 },
    ],
  },
  {
    key: 'cosmic',
    title: 'Kozmik',
    note: 'Uzay, sis, nebula ve aurora havasinda cerceveler.',
    items: [
      { key: 'effect-cosmic', label: 'Cosmic Violet', title: 'Cosmic', description: 'Kozmik mor aura.', price: 190 },
      { key: 'effect-cosmic-aurora', label: 'Aurora', title: 'Cosmic Aurora', description: 'Yesil mor aurora cemberi.', price: 195 },
      { key: 'effect-cosmic-nebula', label: 'Nebula', title: 'Cosmic Nebula', description: 'Mavi mor nebula bulutu halkasi.', price: 200 },
      { key: 'effect-cosmic-void', label: 'Void', title: 'Cosmic Void', description: 'Karanlik uzay cekimi etkili cerceve.', price: 205 },
    ],
  },
  {
    key: 'core',
    title: 'Core',
    note: 'Parlak cekirdek ve yogun merkez glow efektleri.',
    items: [
      { key: 'effect-neon-core', label: 'Core Cyan', title: 'Neon Core', description: 'Parlak cekirdekli neon efekt.', price: 210 },
      { key: 'effect-core-ruby', label: 'Core Ruby', title: 'Core Ruby', description: 'Kirmizi cekirdekli premium halka.', price: 215 },
      { key: 'effect-core-violet', label: 'Core Violet', title: 'Core Violet', description: 'Mor cekirdekli yogun glow cemberi.', price: 215 },
      { key: 'effect-core-solar', label: 'Core Solar', title: 'Core Solar', description: 'Gunes cekirdekli altin glow halkasi.', price: 220 },
    ],
  },
];

export const AVATAR_EFFECT_OPTIONS = AVATAR_EFFECT_FAMILIES.flatMap((family) =>
  family.items.map((item) => ({
    key: item.key,
    label: `${family.title} / ${item.label}`,
  })),
) as readonly { key: string; label: string }[];

export const AVATAR_EFFECT_CATALOG = AVATAR_EFFECT_FAMILIES.flatMap((family) =>
  family.items.map((item) => ({
    ...item,
    familyKey: family.key,
    familyTitle: family.title,
    familyNote: family.note,
  })),
);

export const getAvatarEffectFamily = (effectClass?: string | null) => {
  if (!effectClass) return null;
  return AVATAR_EFFECT_FAMILIES.find((family) => family.items.some((item) => item.key === effectClass)) || null;
};

export const NICK_EFFECT_OPTIONS = [
  ...Array.from({ length: 10 }).map((_, i) => ({ key: `shadow${i + 1}`, label: `Shadow ${i + 1}` })),
  ...Array.from({ length: 10 }).map((_, i) => ({ key: `gold${i + 1}`, label: `Gold ${i + 1}` })),
  ...Array.from({ length: 10 }).map((_, i) => ({ key: `silver${i + 1}`, label: `Silver ${i + 1}` })),
  ...Array.from({ length: 10 }).map((_, i) => ({ key: `merlin${i + 1}`, label: `Merlin ${i + 1}` })),
  ...Array.from({ length: 10 }).map((_, i) => ({ key: `elem${i + 1}`, label: `Elemental ${i + 1}` })),
];

export const TEXT_EFFECT_OPTIONS = [
  { key: 'textfx-a9b1d6', label: 'Soft Gri' },
  { key: 'textfx-7dcfff', label: 'Acik Mavi' },
  { key: 'textfx-89b4fa', label: 'Doygun Mavi' },
  { key: 'textfx-e0af68', label: 'Amber' },
  { key: 'textfx-f5d08a', label: 'Yumusak Altin' },
  { key: 'textfx-f5c2e7', label: 'Soft Pembe' },
  { key: 'textfx-bb9af7', label: 'Lavanta' },
  { key: 'textfx-d1d5db', label: 'Gumus' },
];

export const STORE_TYPE_GROUPS = [
  {
    key: 'avatars',
    title: 'Avatar Cercevesi',
    note: 'Profil resmi etrafinda gorunen cerceve ve parlama efektleri.',
    types: ['avatar_effect'] as const,
  },
  {
    key: 'cover_static',
    title: 'Sabit Arkaplan',
    note: 'Profil karti arkasindaki sabit arka plan resimleri.',
    types: ['profile_cover'] as const,
  },
  {
    key: 'cover_gif',
    title: 'Hareketli Arkaplan',
    note: 'Sadece Premium uyeler icin hareketli (GIF) profil arkaplanlari.',
    types: ['profile_cover_gif'] as const,
  },
  {
    key: 'nicks',
    title: 'Nick Efektleri',
    note: 'Sitedeki ismine uygulanan renkli ve dinamik efektler.',
    types: ['nick_effect'] as const,
  },
  {
    key: 'texts',
    title: 'Yazi Stilleri',
    note: 'Yorumlar ve kisa metinlerde kullanilan ozel yazi renkleri.',
    types: ['text_effect'] as const,
  },
  {
    key: 'chat',
    title: 'Sticker / GIF / Emoji',
    note: 'Yorumlar ve sohbet icin sticker, gif ve emoji paketleri.',
    types: ['sticker', 'gif', 'emoji_pack'] as const,
  },
  {
    key: 'badges',
    title: 'Rozetler',
    note: 'Gorev ve seri baglantili rozet odulleri.',
    types: ['badge'] as const,
  },
  {
    key: 'premium',
    title: 'Premium Paketler',
    note: 'Premium ve Premium+ urunleri.',
    types: ['premium', 'premium_plus'] as const,
  },
] as const;
