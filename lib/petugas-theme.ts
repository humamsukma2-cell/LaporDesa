/**
 * Palet "Ruang Petugas": biru malam yang tenang dengan aksen amber.
 * Dipakai oleh PetugasShell dan seluruh layar petugas agar konsisten.
 */
export const PETUGAS_COLORS = {
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceMuted: '#F6FAFC',
  surfaceSoft: '#EAF3F7',
  border: '#D8E6ED',
  borderSoft: '#E7F0F5',

  sidebar: '#0A2A3A',
  sidebarDeep: '#071F2C',
  sidebarActive: '#134B62',
  sidebarLine: 'rgba(255, 255, 255, 0.08)',
  navText: '#DCEEF5',
  navMuted: '#8FB7C7',

  primary: '#146E8C',
  primaryDark: '#0C4258',
  primarySoft: '#E1F1F7',
  primaryLine: '#BEDFE9',

  accent: '#E0A653',
  accentDeep: '#A87524',
  accentSoft: '#FBF0DF',

  text: '#14313D',
  textStrong: '#0E2732',
  textBody: '#3B5661',
  textMuted: '#5A737D',

  success: '#1F7A5A',
  successSoft: '#E4F3EC',
  warning: '#9A6314',
  warningSoft: '#FBF0DC',
  danger: '#B23A3A',
  dangerSoft: '#FBECEC',
  info: '#2A6F98',
  infoSoft: '#E6F1F8',

  white: '#FFFFFF',
  overlay: 'rgba(7, 31, 44, 0.46)',
  shadow: '#6E8B99',

  /** Navigasi bawah mobile: kapsul putih dengan pill aktif gelap. */
  navSurface: '#FFFFFF',
  navActive: '#0B0F14',
  navInactive: '#182A3A',
  navBorder: '#D8E6ED',
} as const;

export const PETUGAS_RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const PETUGAS_CARD_SHADOW = {
  shadowColor: PETUGAS_COLORS.shadow,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.12,
  shadowRadius: 24,
  elevation: 5,
} as const;

export const PETUGAS_SOFT_SHADOW = {
  shadowColor: PETUGAS_COLORS.shadow,
  shadowOffset: { width: 0, height: 5 },
  shadowOpacity: 0.09,
  shadowRadius: 16,
  elevation: 3,
} as const;

/** Shadow lembut untuk floating bottom navigation. */
export const PETUGAS_BOTTOM_NAV_SHADOW = {
  shadowColor: '#173A50',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.12,
  shadowRadius: 16,
  elevation: 8,
} as const;
