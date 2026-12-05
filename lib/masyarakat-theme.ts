export const CITIZEN_COLORS = {
  background: '#FAF6EE',
  backgroundEnd: '#F5EFE6',
  surface: '#FFFFFF',
  surfaceSubtle: '#FDFAF4',
  surfaceMuted: '#F7F1E8',
  cardBorder: '#E8DCCD',
  cardBorderSoft: '#F1E8DC',
  glass: 'rgba(255,255,255,0.86)',
  glassSoft: 'rgba(253,250,244,0.82)',
  border: 'rgba(232,220,205,0.92)',
  borderBlue: '#E2D4C5',
  primary: '#D8B7A2',
  primaryStrong: '#8C4A32',
  primaryStrongHover: '#733B27',
  primaryStrongPressed: '#5E2F22',
  primaryDark: '#2E2620',
  primarySoft: '#F3E7DA',
  primarySoftDeep: '#EAD7C5',
  /** Aksen biru khusus identitas peran warga; dipakai kecil-kecil saja. */
  roleAccent: '#3E7FA8',
  roleAccentStrong: '#2F6F96',
  roleAccentSoft: '#E1EFF8',
  roleAccentSoftDeep: '#CFE3F0',
  text: '#2E2620',
  textBody: '#4A3F37',
  muted: '#6F6055',
  mutedLight: '#8B7A6B',
  black: '#2E2620',
  white: '#FFFFFF',
  success: '#2F6B52',
  successSoft: '#E8F2EC',
  successBorder: '#CDE5D8',
  warning: '#8A5A1A',
  warningSoft: '#FBF1DF',
  warningBorder: '#EADAB8',
  danger: '#B42332',
  dangerSoft: '#FBE9EB',
  dangerBorder: '#F0CDD1',
  input: '#FBF7F0',
  inputBorder: '#E3D6C7',
  shadow: '#8C7464',
  overlay: 'rgba(58,36,28,0.34)',
} as const;

/** Shadow kartu utama masyarakat: sangat lembut dan konsisten di web maupun native. */
export const CITIZEN_CARD_SHADOW = {
  shadowColor: '#8C7464',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.1,
  shadowRadius: 18,
  elevation: 4,
} as const;

export const CITIZEN_RADIUS = {
  card: 16,
  inner: 12,
  field: 12,
  pill: 999,
} as const;

/** Approximation with gradient fills, thin borders and platform shadow; no backdrop blur. */
export const CITIZEN_GLASS_SHADOW = {
  shadowColor: '#8C7464',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.09,
  shadowRadius: 22,
  elevation: 4,
} as const;

export const CITIZEN_SOFT_SHADOW = {
  shadowColor: '#A08A78',
  shadowOffset: { width: 4, height: 5 },
  shadowOpacity: 0.14,
  shadowRadius: 10,
  elevation: 3,
} as const;

export const CITIZEN_PILL_RADIUS = 999;

/** Shadow lembut untuk floating bottom navigation warga. */
export const CITIZEN_BOTTOM_NAV_SHADOW = {
  shadowColor: '#5E3D2E',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.12,
  shadowRadius: 16,
  elevation: 8,
} as const;
