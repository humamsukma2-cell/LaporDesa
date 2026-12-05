/**
 * Token warna dan bentuk untuk area admin LaporDesa.
 *
 * Basis krem hangat dengan CTA terracotta, sedangkan hijau admin dipakai
 * sebagai aksen peran yang kecil agar tetap konsisten dengan aktor lain.
 */
export const ADMIN_COLORS = {
  background: '#FAF6EE',
  surface: '#FFFFFF',
  surfaceMuted: '#FDFAF4',
  surfaceSoft: '#F7F1E8',
  border: '#E8DCCD',
  borderSoft: '#F1E8DC',
  borderInput: '#E3D6C7',

  /** Sidebar desktop yang netral, bukan blok warna saturasi tinggi. */
  shellSidebar: '#F7F1E8',
  shellSidebarActive: '#FFFFFF',
  shellNavText: '#2E2620',
  shellNavMuted: '#6F6055',
  shellSidebarLine: 'rgba(46, 38, 32, 0.14)',

  /** Aksi utama memakai terracotta agar satu bahasa dengan aktor lain. */
  brand: '#8C4A32',
  brandDark: '#733B27',
  brandSoft: '#F3E7DA',
  brandLine: '#EAD7C5',

  primary: '#8C4A32',
  primaryDark: '#6E351F',
  primarySoft: '#F3E7DA',
  primarySoftBorder: '#EAD7C5',
  primaryActive: '#FFFFFF',

  /** Aksen peran admin; dipakai kecil-kecil saja. */
  accent: '#3E7D5F',
  accentDeep: '#2F6B52',
  accentSoft: '#E7F1EB',
  accentLine: '#CDE3D5',

  navText: '#2E2620',
  navMuted: '#6F6055',

  text: '#2E2620',
  textStrong: '#2E2620',
  textBody: '#4A3F37',
  textMuted: '#6F6055',
  textSubtle: '#6F6055',
  onPrimary: '#FFFFFF',

  success: '#2F6B52',
  successSoft: '#E8F2EC',
  successText: '#22543D',
  successBg: '#C6F6D5',
  successBorder: '#CDE5D8',
  warning: '#8A5A1A',
  warningSoft: '#FBF1DF',
  warningText: '#92400E',
  warningBorder: '#EADAB8',
  danger: '#B42332',
  dangerSoft: '#FBE9EB',
  dangerBorder: '#F0CDD1',
  dangerText: '#9B2C2C',

  inputBg: '#FBF7F0',
  overlay: 'rgba(58, 36, 28, 0.34)',
} as const;

export const ADMIN_RADIUS = {
  sm: 8,
  md: 10,
  lg: 16,
  pill: 999,
} as const;

/** Shadow kartu utama admin agar tetap terlihat timbul di atas latar krem. */
export const ADMIN_CARD_SHADOW = {
  shadowColor: '#8C7464',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.1,
  shadowRadius: 18,
  elevation: 4,
} as const;

/** Tinggi header mobile pada shell admin (tombol menu + brand). */
export const ADMIN_MOBILE_HEADER_HEIGHT = 76;
