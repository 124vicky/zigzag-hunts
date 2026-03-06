// src/theme/colors.ts
// Single source of truth for all color tokens.
// Screens reference these via the re-exported `C` alias in src/theme/index.ts

export const colors = {
  // ── Backgrounds ────────────────────────────────────────────────────────────
  bg:         '#080C14',   // main screen background
  bgElevated: '#0F1521',   // cards, modals  (alias: surface)
  panel:      '#0F1521',   // nav bar, overlays
  panelAlt:   '#151D2E',   // elevated cards (alias: surfaceHi)

  // ── Surfaces (used as C.surface / C.surfaceHi in screens) ─────────────────
  surface:    '#0F1521',
  surfaceHi:  '#151D2E',

  // ── Borders ────────────────────────────────────────────────────────────────
  border:     '#1E2A3E',

  // ── Text ───────────────────────────────────────────────────────────────────
  text:       '#F0F4FF',
  textSub:    '#7A8BA8',
  textDim:    '#3D4F6A',
  dim:        '#7A8BA8',   // legacy alias → textSub

  // ── Brand ──────────────────────────────────────────────────────────────────
  accent:     '#FF6B2B',
  accentAlt:  '#00C9B1',   // legacy alias → teal
  accentDim:  '#FF6B2B22',

  // ── Highlights ─────────────────────────────────────────────────────────────
  teal:       '#00C9B1',
  tealDim:    '#00C9B122',
  gold:       '#F5A623',

  // ── States ─────────────────────────────────────────────────────────────────
  live:       '#FF3B5C',   // LIVE badge, countdowns
  danger:     '#FF3B5C',   // legacy alias → live
  success:    '#00D97E',
  warning:    '#FFD166',

  // ── Utility ────────────────────────────────────────────────────────────────
  white:      '#FFFFFF',
};