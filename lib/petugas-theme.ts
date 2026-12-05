/**
 * Palet "Ruang Petugas": basis krem hangat dengan CTA terracotta
 * dan aksen peran teal yang dipakai secara terbatas.
 * Dipakai oleh PetugasShell dan seluruh layar petugas agar konsisten.
 */
export const PETUGAS_COLORS = {
  background: '#FAF6EE',
  surface: '#FFFFFF',
  surfaceMuted: '#FDFAF4',
  surfaceSoft: '#F7F1E8',
  border: '#E8DCCD',
  borderSoft: '#F1E8DC',

  /** Sidebar desktop yang netral, bukan blok warna saturasi tinggi. */
  shellSidebar: '#F7F1E8',
  shellSidebarActive: '#FFFFFF',
  shellNavText: '#2E2620',
  shellNavMuted: '#6F6055',
  shellSidebarLine: 'rgba(46, 38, 32, 0.14)',

  /** Panel hero status pada halaman detail tetap gelap agar kontras terjaga. */
  sidebar: '#1F3B42',
  sidebarDeep: '#17313A',
  sidebarActive: '#FFFFFF',
  sidebarLine: 'rgba(255, 255, 255, 0.08)',
  navText: '#DCEEF5',
  navMuted: '#A9C7CB',
  heroAccent: '#A9D3D9',
  heroDecor: 'rgba(140, 74, 50, 0.22)',

  /** Aksi utama memakai terracotta agar satu bahasa dengan aktor lain. */
  brand: '#8C4A32',
  brandDark: '#733B27',
  brandSoft: '#F3E7DA',
  brandLine: '#EAD7C5',

  primary: '#8C4A32',
  primaryDark: '#6E351F',
  primarySoft: '#F3E7DA',
  primaryLine: '#EAD7C5',

  /** Aksen peran petugas; dipakai kecil-kecil saja. */
  accent: '#3C7F8C',
  accentDeep: '#2F6D78',
  accentSoft: '#E1F0F2',
  accentLine: '#CDE5E8',

  text: '#2E2620',
  textStrong: '#2E2620',
  textBody: '#4A3F37',
  textMuted: '#6F6055',

  success: '#2F6B52',
  successSoft: '#E8F2EC',
  successBorder: '#CDE5D8',
  warning: '#8A5A1A',
  warningSoft: '#FBF1DF',
  warningBorder: '#EADAB8',
  danger: '#B42332',
  dangerSoft: '#FBE9EB',
  dangerBorder: '#F0CDD1',
  info: '#2F6F96',
  infoSoft: '#E1EFF8',

  white: '#FFFFFF',
  overlay: 'rgba(58, 36, 28, 0.34)',
  shadow: '#8C7464',

  /** Navigasi bawah mobile: kapsul putih dengan pill aktif biru lembut. */
  navSurface: '#FFFFFF',
  navActive: '#CFE3F0',
  navInactive: '#2E2620',
  navBorder: '#E8DCCD',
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
  shadowOpacity: 0.1,
  shadowRadius: 24,
  elevation: 5,
} as const;

export const PETUGAS_SOFT_SHADOW = {
  shadowColor: PETUGAS_COLORS.shadow,
  shadowOffset: { width: 0, height: 5 },
  shadowOpacity: 0.08,
  shadowRadius: 16,
  elevation: 3,
} as const;

/** Shadow lembut untuk floating bottom navigation. */
export const PETUGAS_BOTTOM_NAV_SHADOW = {
  shadowColor: '#5E3D2E',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.12,
  shadowRadius: 16,
  elevation: 8,
} as const;
