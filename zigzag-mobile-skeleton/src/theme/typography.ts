// src/theme/typography.ts
// Requires: expo install @expo-google-fonts/syne @expo-google-fonts/dm-sans
// Load in App.tsx:
//   import { useFonts, Syne_700Bold, Syne_800ExtraBold } from '@expo-google-fonts/syne';
//   import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold } from '@expo-google-fonts/dm-sans';

import { TextStyle } from 'react-native';

export const typography: Record<string, TextStyle> = {
  title:    { fontSize: 30, fontFamily: 'Syne_700Bold',       letterSpacing: 0.2, lineHeight: 36 },
  section:  { fontSize: 20, fontFamily: 'Syne_700Bold',       letterSpacing: 0.1 },
  body:     { fontSize: 15, fontFamily: 'DMSans_400Regular',  lineHeight: 22 },
  bodyBold: { fontSize: 15, fontFamily: 'DMSans_600SemiBold', lineHeight: 22 },
  meta:     { fontSize: 11, fontFamily: 'DMSans_500Medium',   letterSpacing: 0.8, textTransform: 'uppercase' },
};

// Font family name constants (used in StyleSheet.create via FONT.x)
export const FONT = {
  display:  'Syne_800ExtraBold',
  bodyBold: 'DMSans_600SemiBold',
  bodyMed:  'DMSans_500Medium',
  body:     'DMSans_400Regular',
};