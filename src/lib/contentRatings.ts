import type { AgeRating } from '../types';

export const AGE_RATINGS: AgeRating[] = ['general', 'guided_13', 'adult_18'];

export const AGE_RATING_LABELS: Record<AgeRating, string> = {
  general: 'Genel',
  guided_13: 'Rehberli (13+)',
  adult_18: 'Yetiskin (18+)',
};

export const AGE_RATING_HELPERS: Record<AgeRating, string> = {
  general: 'Her yas grubu icin uygundur.',
  guided_13: '13 yas ve ustu icin uygundur.',
  adult_18: '18 yas ve ustu yetiskin icerik.',
};

export const AGE_RATING_STYLES: Record<AgeRating, string> = {
  general: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  guided_13: 'border-amber-500/30 bg-amber-500/10 text-amber-100',
  adult_18: 'border-red-500/40 bg-red-500/15 text-red-200',
};

export const normalizeAgeRating = (value: string | null | undefined): AgeRating => {
  const key = String(value || '').trim().toLocaleLowerCase('tr-TR');
  if (['adult_18', 'adult18', 'yetiskin', 'yetiskin-18', '18+', 'r', 'r+'].includes(key)) return 'adult_18';
  if (['guided_13', 'guided13', 'rehberli', 'rehberli-13', '13+', 'pg', 'pg-13'].includes(key)) return 'guided_13';
  return 'general';
};

export const isAdultAgeRating = (value: AgeRating) => value === 'adult_18';
