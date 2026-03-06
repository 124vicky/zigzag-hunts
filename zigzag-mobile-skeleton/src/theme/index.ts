// src/theme/index.ts
// Import everything from here:  import { C, FONT, RADIUS, TIER_COLORS, TierName } from '../../theme';

export { colors } from './colors';
export { typography, FONT } from './typography';
export { spacing } from './spacing';

import { colors } from './colors';

// C is the short alias used throughout all screens
export const C = colors;

// Border radius scale
export const RADIUS = {
  sm:   8,
  md:   12,
  lg:   16,
  xl:   20,
  full: 9999,
};

// Tier system
export type TierName = 'Mtembezi' | 'Msafiri' | 'Mchunguzi' | 'Bingwa' | 'Hadithi';

export const TIER_COLORS: Record<TierName, string> = {
  Mtembezi:  '#7A8BA8',
  Msafiri:   '#00C9B1',
  Mchunguzi: '#F5A623',
  Bingwa:    '#FF6B2B',
  Hadithi:   '#C084FC',
};

export const TIER_THRESHOLDS: Record<TierName, number> = {
  Mtembezi:  0,
  Msafiri:   200,
  Mchunguzi: 800,
  Bingwa:    2500,
  Hadithi:   8000,
};