export const C = {
  bg: '#080C14',
  surface: '#0F1521',
  surfaceHi: '#151D2E',
  border: '#1E2A3E',
  accent: '#FF6B2B',
  accentDim: '#FF6B2B22',
  gold: '#F5A623',
  teal: '#00C9B1',
  tealDim: '#00C9B122',
  text: '#F0F4FF',
  textSub: '#7A8BA8',
  textDim: '#3D4F6A',
  live: '#FF3B5C',
  success: '#00D97E',
  white: '#FFFFFF'
} as const;

export const FONT = {
  display: 'Syne_700Bold',
  body: 'DMSans_400Regular',
  bodyMed: 'DMSans_500Medium',
  bodyBold: 'DMSans_600SemiBold'
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999
} as const;

export const TIER_COLORS = {
  Mtembezi: '#7A8BA8',
  Msafiri: '#00C9B1',
  Mchunguzi: '#F5A623',
  Bingwa: '#FF6B2B',
  Hadithi: '#C084FC'
} as const;

export type TierName = keyof typeof TIER_COLORS;
