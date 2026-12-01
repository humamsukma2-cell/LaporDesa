/**
 * Palet "Warm Village" untuk halaman autentikasi.
 * Krem hangat, hijau hutan, sage, dan aksen amber tanah liat.
 */
export const AUTH_COLORS = {
  cream: '#FAF6EE',
  creamDeep: '#F1E9DA',
  creamSoft: '#FDFBF6',
  forest: '#233D34',
  forestDeep: '#182B25',
  forestSoft: '#2F4E43',
  sage: '#6E8B7B',
  sageSoft: '#E3EAE3',
  sageLine: '#CFDAD1',
  amber: '#C28A4A',
  amberSoft: '#F7EBDD',
  amberDeep: '#9A6A34',
  white: '#FFFFFF',
  text: '#243831',
  textBody: '#42574F',
  textMuted: '#78877F',
  border: '#E3DBCE',
  borderStrong: '#D3C9B8',
  input: '#FBF8F2',
  danger: '#A33A3A',
  dangerSoft: '#FBEceb',
  success: '#2F6B52',
  successSoft: '#E8F2EC',
  shadow: '#8C7A5E',
  overlay: 'rgba(24, 43, 37, 0.32)',
} as const;

export const AUTH_RADIUS = {
  card: 28,
  panel: 28,
  input: 14,
  /** Alias lama agar pemakaian sebelumnya tetap konsisten. */
  field: 14,
  pill: 999,
} as const;

export const AUTH_CARD_SHADOW = {
  shadowColor: AUTH_COLORS.shadow,
  shadowOffset: { width: 0, height: 14 },
  shadowOpacity: 0.14,
  shadowRadius: 30,
  elevation: 6,
} as const;

export const AUTH_SOFT_SHADOW = {
  shadowColor: AUTH_COLORS.shadow,
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.1,
  shadowRadius: 16,
  elevation: 3,
} as const;
