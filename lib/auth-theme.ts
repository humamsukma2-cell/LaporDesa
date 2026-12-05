/**
 * Palet "Terracotta Desa" untuk halaman autentikasi.
 * Tanah liat hangat, krem, dan aksen amber keemasan.
 */
export const AUTH_COLORS = {
  cream: '#FAF6EE',
  creamDeep: '#F3E7DA',
  creamSoft: '#FDFAF4',
  forest: '#8C4A32',
  forestDeep: '#5E2F22',
  forestSoft: '#A65E3F',
  sage: '#E8D4C2',
  sageSoft: '#F0DFD0',
  sageLine: '#E0C9B6',
  amber: '#F2C98F',
  amberSoft: '#F7EBDD',
  amberDeep: '#9A6A34',
  white: '#FFFFFF',
  text: '#2E2620',
  textBody: '#4A3F37',
  textMuted: '#6F6055',
  border: '#E3D6C7',
  borderStrong: '#D3C2B1',
  input: '#FBF7F0',
  danger: '#B42332',
  dangerSoft: '#FBE9EB',
  success: '#2F6B52',
  successSoft: '#E8F2EC',
  shadow: '#8C7464',
  overlay: 'rgba(58, 36, 28, 0.34)',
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
