import type { UserProfile } from '../types';

export const isAdminRole = (profile?: UserProfile | null) => Boolean(profile?.roles.includes('admin'));
export const canUploadMangaRole = (profile?: UserProfile | null) =>
  Boolean(profile?.roles.includes('admin') || profile?.roles.includes('uploader'));
export const canUploadNovelRole = (profile?: UserProfile | null) =>
  Boolean(profile?.roles.includes('admin') || profile?.roles.includes('yazar'));
export const canUseUploadStudioRole = (profile?: UserProfile | null) =>
  canUploadMangaRole(profile) || canUploadNovelRole(profile);

// Base roles that can be combined freely
export const BASE_ROLES = ['admin', 'dizgici', 'çevirmen', 'editör', 'yazar', 'uploader'];

// Hierarchy for exclusive level roles (higher index = higher level)
export const LEVEL_HIERARCHY = ['üye', 'kıdemli', 'usta', 'büyük usta', 'bilge', 'efsanevi'];

/**
 * Normalizes roles by keeping all base roles, but only keeping ONE highest-level non-base role.
 * This enforces strict mutual exclusivity between levels (Tier/Level roles).
 */
export function normalizeRoles(roles: string[]): string[] {
  if (!roles || !Array.isArray(roles)) return ['üye'];

  const normalized = roles.map(r => r.toLowerCase());
  
  // Filter out base roles (Admin, Dizgici, etc. - these are non-exclusive)
  const baseRoles = roles.filter(role => BASE_ROLES.includes(role.toLowerCase()));
  
  // Filter for exclusive "Level" roles
  const exclusiveRoles = roles.filter(role => !BASE_ROLES.includes(role.toLowerCase()));
  
  // Always default to 'üye' if no level roles are present
  if (exclusiveRoles.length === 0) {
    if (baseRoles.length > 0) return [...baseRoles, 'üye'];
    return ['üye'];
  }

  // Find the single "highest" level among all provided exclusive roles.
  // We sort by hierarchy descending (highest index first) and pick the top one.
  const sortedExclusives = [...exclusiveRoles].sort((a, b) => {
    const ai = LEVEL_HIERARCHY.indexOf(a.toLowerCase());
    const bi = LEVEL_HIERARCHY.indexOf(b.toLowerCase());
    return bi - ai;
  });

  const finalExclusiveRole = sortedExclusives[0];
  
  // Return base roles + the single highest exclusive role
  return [...baseRoles, finalExclusiveRole];
}

/**
 * Calculates the highest qualified tier based on user statistics and provided tier settings.
 */
export function getHighestQualifiedTier(
  stats: { readSeriesCount: number; readChaptersCount: number }, 
  tierSettings: Array<{ slug: string; minSeries: number; minChapters: number; sortOrder: number }>
): string {
  if (!tierSettings || tierSettings.length === 0) return 'üye';
  
  // Sort settings by sortOrder descending to find highest first
  const sortedTiers = [...tierSettings].sort((a, b) => b.sortOrder - a.sortOrder);
  
  const qualified = sortedTiers.find(tier => 
    stats.readSeriesCount >= (tier.minSeries || 0) && 
    stats.readChaptersCount >= (tier.minChapters || 0)
  );
  
  return qualified ? qualified.slug.toLowerCase() : 'üye';
}

// Order: Admin > Tier (Highest to lowest rank) > Yazar > Çevirmen > Editör > Dizgici > Uploader
const ROLE_DISPLAY_ORDER = [
  'admin',
  ...[...LEVEL_HIERARCHY].reverse(), // Efsanevi, Bilge, Büyük Usta, Usta, Kıdemli, Üye
  'yazar',
  'çevirmen',
  'editör',
  'dizgici',
  'uploader'
];

/**
 * Safely parses, deduplicates, and formats user roles for display with strict ordering.
 */
export function formatDisplayRoles(rawRoles?: string[] | null): string[] {
  if (!rawRoles || !Array.isArray(rawRoles)) return [];
  
  const cleaned = rawRoles
    .flatMap(r => r.split(',').map(s => s.trim()))
    .filter(Boolean);
    
  const unique = cleaned.filter((val, i, arr) => i === arr.findIndex(t => t.toLowerCase() === val.toLowerCase()));
  
  const normalized = normalizeRoles(unique);

  // Sort by defined display order
  return normalized.sort((a, b) => {
    const ai = ROLE_DISPLAY_ORDER.indexOf(a.toLowerCase());
    const bi = ROLE_DISPLAY_ORDER.indexOf(b.toLowerCase());
    
    // If a role is not in the list, keep it at the end
    const aVal = ai === -1 ? 999 : ai;
    const bVal = bi === -1 ? 999 : bi;
    
    return aVal - bVal;
  });
}

/**
 * Checks if a tier slug should be displayed as a secondary tag.
 * Returns false if the tier slug is already present in the formatted roles.
 */
export function shouldShowTier(tierSlug?: string | null, rawRoles?: string[] | null): boolean {
  if (!tierSlug) return false;
  const formattedRoles = formatDisplayRoles(rawRoles);
  return !formattedRoles.some(role => role.toLowerCase() === tierSlug.toLowerCase());
}
