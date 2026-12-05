import React, { createContext, useContext, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname, useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { CollapsibleHeader } from '@/components/CollapsibleHeader';
import { LogoutIcon } from '@/components/LogoutIcon';
import {
  PETUGAS_CARD_SHADOW,
  PETUGAS_COLORS as C,
  PETUGAS_RADIUS as R,
  PETUGAS_SOFT_SHADOW,
} from '@/lib/petugas-theme';

export type PetugasSection = 'tugas';

type ShellContextValue = {
  desktop: boolean;
  tablet: boolean;
  wide: boolean;
};

const ShellContext = createContext<ShellContextValue>({ desktop: false, tablet: false, wide: false });

export function usePetugasShell() {
  return useContext(ShellContext);
}

const SECTION_LABEL: Record<PetugasSection, string> = {
  tugas: 'Tugas Saya',
};

type PetugasShellProps = {
  section: PetugasSection;
  label?: string;
  header?: React.ReactNode;
  children: React.ReactNode;
};

function initials(name?: string | null) {
  const parts = (name ?? 'Petugas').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Kerangka navigasi petugas lapangan.
 * Desktop & tablet: satu sidebar tema Petugas + area kerja.
 * Mobile: satu halaman kerja tanpa bottom navigation; akun dan keluar diakses dari avatar kanan atas.
 */
export function PetugasShell({ section, label, header, children }: PetugasShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { profile, session, signOut } = useAuth();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const desktop = width >= 1024;
  const tablet = width >= 768 && width < 1024;
  const wide = desktop || tablet;
  const [accountOpen, setAccountOpen] = useState(false);
  const labelText = label ?? SECTION_LABEL[section];
  const activeLabel = pathname?.includes('/detail/') ? labelText : SECTION_LABEL[section];
  const email = session?.user?.email ?? '';

  async function handleSignOut() {
    try {
      await signOut();
      setAccountOpen(false);
      router.replace('/(auth)/login');
    } catch (error) {
      console.error('[PetugasShell] Failed to sign out:', error);
    }
  }

  function goToTasks() {
    setAccountOpen(false);
    if (pathname?.includes('/beranda')) return;
    router.push('/(petugas)/beranda');
  }

  return (
    <ShellContext.Provider value={{ desktop, tablet, wide }}>
      <SafeAreaView style={styles.root} edges={['top']}>
        <View style={styles.pageShell}>
          {wide && (
            <View style={[styles.sidebar, tablet && styles.sidebarTablet]}>
              <View>
                <Text style={styles.brandName}>LaporDesa</Text>
                <Text style={styles.brandCaption}>PETUGAS LAPANGAN</Text>
              </View>

              <Text style={styles.sideCaption}>MENU UTAMA</Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ selected: true }}
                accessibilityLabel="Tugas Saya"
                style={styles.sideNavActive}
                onPress={goToTasks}
              >
                <View style={styles.sideNavDotActive} />
                <Text style={styles.sideNavTextActive}>Tugas Saya</Text>
              </TouchableOpacity>

              <View style={styles.sidebarSpacer} />

              <View style={styles.profile}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials(profile?.nama)}</Text>
                </View>
                <View style={styles.profileCopy}>
                  <Text style={styles.profileName} numberOfLines={1}>{profile?.nama ?? 'Petugas'}</Text>
                  <Text style={styles.profileRole}>Petugas lapangan</Text>
                </View>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Keluar akun"
                style={styles.signOutButton}
                onPress={() => void handleSignOut()}
              >
                <LogoutIcon color={C.danger} />
                <Text style={styles.signOutText}>Keluar akun</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.mainColumn}>
            {wide ? (
              <View style={[styles.topbar, tablet && styles.topbarTablet]}>
                <Text style={styles.topbarText}>Ruang pelayanan desa</Text>
                <Text style={styles.topbarBreadcrumb}>LaporDesa / {activeLabel}</Text>
              </View>
            ) : (
              <View style={styles.mobileBar}>
                <View style={styles.mobileBrand}>
                  <Text style={styles.mobileBrandName}>LaporDesa</Text>
                  <Text style={styles.mobileSection} numberOfLines={1}>{activeLabel}</Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Buka akun petugas"
                  style={styles.mobileAvatar}
                  onPress={() => setAccountOpen(true)}
                >
                  <Text style={styles.mobileAvatarText}>{initials(profile?.nama)}</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={[styles.body, !wide && { paddingBottom: 16 + insets.bottom }]}>
              {header ? <CollapsibleHeader measureKey={pathname}>{header}</CollapsibleHeader> : null}
              <View style={[styles.bodyInner, wide && styles.bodyInnerWide]}>{children}</View>
            </View>
          </View>
        </View>

        <Modal
          visible={accountOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setAccountOpen(false)}
        >
          <View style={styles.accountRoot}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup akun"
              style={styles.accountOverlay}
              onPress={() => setAccountOpen(false)}
            />
            <View style={[styles.accountSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
              <View style={styles.accountHandle} />
              <View style={styles.accountProfile}>
                <View style={styles.accountAvatar}>
                  <Text style={styles.accountAvatarText}>{initials(profile?.nama)}</Text>
                </View>
                <View style={styles.accountCopy}>
                  <Text style={styles.accountName} numberOfLines={1}>{profile?.nama ?? 'Petugas'}</Text>
                  <Text style={styles.accountRole}>Petugas lapangan</Text>
                  {!!email && <Text style={styles.accountEmail} numberOfLines={1}>{email}</Text>}
                </View>
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Keluar akun"
                style={styles.accountSignOut}
                onPress={() => void handleSignOut()}
              >
                <LogoutIcon color={C.danger} size={18} />
                <Text style={styles.accountSignOutText}>Keluar akun</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Tutup akun"
                style={styles.accountClose}
                onPress={() => setAccountOpen(false)}
              >
                <Text style={styles.accountCloseText}>Tutup</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </ShellContext.Provider>
  );
}

type PageHeaderProps = {
  eyebrow: string;
  title: string;
  subtitle?: string;
  note?: string;
  accessory?: React.ReactNode;
};

/** Header halaman dengan struktur yang sama seperti Admin/Masyarakat. */
export function PetugasPageHeader({
  eyebrow,
  title,
  subtitle,
  note,
  accessory,
}: PageHeaderProps) {
  const { desktop } = usePetugasShell();

  return (
    <View style={[styles.pageHeader, desktop && styles.pageHeaderDesktop]}>
      <View style={[styles.pageHeaderInner, desktop && styles.pageHeaderInnerDesktop]}>
        <View style={styles.pageHeaderCopy}>
          <Text style={styles.pageEyebrow}>{eyebrow}</Text>
          <Text style={[styles.pageTitle, desktop && styles.pageTitleDesktop]}>{title}</Text>
          {!!subtitle && <Text style={styles.pageSubtitle}>{subtitle}</Text>}
          {!!note && <Text style={styles.pageNote}>{note}</Text>}
        </View>
        {!!accessory && (
          <View style={[styles.pageHeaderAccessory, !desktop && styles.pageHeaderAccessoryMobile]}>
            {accessory}
          </View>
        )}
      </View>
    </View>
  );
}

export function PetugasPanel({
  children,
  style,
  flush,
}: {
  children: React.ReactNode;
  style?: object;
  flush?: boolean;
}) {
  return (
    <View style={[styles.panel, flush && styles.panelFlush, style]}>
      {children}
    </View>
  );
}

export function PetugasSectionTitle({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.sectionTitleRow}>
      <View style={styles.sectionTitleCopy}>
        <View style={styles.sectionTitleAccent} />
        <View>
          <Text style={styles.sectionTitle}>{title}</Text>
          {!!hint && <Text style={styles.sectionHint}>{hint}</Text>}
        </View>
      </View>
      {action}
    </View>
  );
}

const STAT_TONES = {
  primary: { color: C.accentDeep, soft: C.accentSoft },
  accent: { color: C.warning, soft: C.warningSoft },
  success: { color: C.success, soft: C.successSoft },
  neutral: { color: C.textMuted, soft: C.surfaceSoft },
} as const;

export function PetugasStatCard({
  label,
  value,
  caption,
  tone = 'primary',
}: {
  label: string;
  value: string | number;
  caption: string;
  tone?: keyof typeof STAT_TONES;
}) {
  const palette = STAT_TONES[tone];
  return (
    <View style={styles.statCard}>
      <View style={styles.statTop}>
        <Text style={styles.statLabel}>{label}</Text>
        <View style={[styles.statDot, { backgroundColor: palette.color }]} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <View style={[styles.statBadge, { backgroundColor: palette.soft }]}>
        <Text style={[styles.statBadgeText, { color: palette.color }]}>{caption}</Text>
      </View>
    </View>
  );
}

export function PetugasPageFooter() {
  return (
    <View style={styles.pageFooter}>
      <Text style={styles.pageFooterText}>LaporDesa · Pelayanan desa yang lebih transparan</Text>
      <Text style={styles.pageFooterText}>Ruang kerja petugas lapangan</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.background },
  pageShell: {
    flex: 1,
    width: '100%',
    maxWidth: 1600,
    alignSelf: 'center',
    flexDirection: 'row',
    backgroundColor: C.background,
  },

  sidebar: {
    width: 248,
    backgroundColor: C.shellSidebar,
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 24,
  },
  sidebarTablet: { width: 220 },
  brandName: { color: C.brand, fontSize: 21, fontWeight: '900', letterSpacing: -0.35 },
  brandCaption: { color: C.shellNavMuted, fontSize: 10, fontWeight: '700', letterSpacing: 0.7, marginTop: 4 },
  sideCaption: { color: C.shellNavMuted, fontSize: 11, fontWeight: '700', letterSpacing: 0.7, marginTop: 38, marginBottom: 12 },
  sideNavActive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: R.md,
    backgroundColor: C.shellSidebarActive,
    borderLeftWidth: 3,
    borderLeftColor: C.accent,
    paddingHorizontal: 14,
    minHeight: 48,
    marginTop: 2,
  },
  sideNavDotActive: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.accent },
  sideNavTextActive: { color: C.shellNavText, fontSize: 14, fontWeight: '800' },
  sidebarSpacer: { flex: 1 },

  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: C.shellSidebarLine,
    paddingTop: 18,
    marginTop: 14,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: C.accentSoft,
    borderWidth: 1,
    borderColor: C.accentLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: C.accentDeep, fontSize: 12.5, fontWeight: '900' },
  profileCopy: { flex: 1, minWidth: 0 },
  profileName: { color: C.shellNavText, fontSize: 13.5, fontWeight: '800' },
  profileRole: { color: C.shellNavMuted, fontSize: 12, marginTop: 3 },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    borderRadius: R.md,
    paddingHorizontal: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: C.dangerBorder,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  signOutText: { color: C.danger, fontSize: 14, fontWeight: '600' },

  mainColumn: { flex: 1, minWidth: 0, backgroundColor: C.background },
  topbar: {
    height: 64,
    paddingHorizontal: 40,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  topbarTablet: { paddingHorizontal: 24 },
  topbarText: { color: C.textMuted, fontSize: 12 },
  topbarBreadcrumb: { color: C.textMuted, fontSize: 12 },

  mobileBar: {
    minHeight: 64,
    paddingHorizontal: 16,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mobileBrand: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  mobileBrandName: { color: C.brand, fontSize: 19, fontWeight: '900', letterSpacing: -0.3 },
  mobileSection: { flexShrink: 1, color: C.textMuted, fontSize: 12, fontWeight: '600' },
  mobileAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.accentSoft,
    borderWidth: 1,
    borderColor: C.accentLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileAvatarText: { color: C.accentDeep, fontSize: 11, fontWeight: '900' },

  body: { flex: 1, minHeight: 0 },
  bodyInner: {
    flex: 1,
    width: '100%',
    maxWidth: 1200,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 18,
  },
  bodyInnerWide: { paddingHorizontal: 32, paddingTop: 26 },

  pageHeader: {
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingTop: 20,
    paddingBottom: 18,
  },
  pageHeaderDesktop: {
    paddingTop: 30,
    paddingBottom: 26,
  },
  pageHeaderInner: {
    width: '100%',
    maxWidth: 1200,
    alignSelf: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  pageHeaderInnerDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 24,
    paddingHorizontal: 32,
  },
  pageHeaderCopy: { flexShrink: 1, minWidth: 0 },
  pageHeaderAccessory: { flexShrink: 0 },
  pageHeaderAccessoryMobile: { alignSelf: 'flex-start', marginTop: 4 },
  pageEyebrow: { color: C.brand, fontSize: 12, letterSpacing: 1.1, fontWeight: '800' },
  pageTitle: { color: C.textStrong, fontSize: 25, lineHeight: 31, fontWeight: '800', marginTop: 6, letterSpacing: -0.4 },
  pageTitleDesktop: { fontSize: 30, lineHeight: 38 },
  pageSubtitle: { color: C.textStrong, fontSize: 15, fontWeight: '600', marginTop: 6 },
  pageNote: { color: C.textMuted, fontSize: 14, marginTop: 5, lineHeight: 20 },

  panel: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 18,
    ...PETUGAS_CARD_SHADOW,
  },
  panelFlush: { padding: 0 },

  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 24,
    marginBottom: 11,
  },
  sectionTitleCopy: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  sectionTitleAccent: { width: 3, height: 22, borderRadius: 2, backgroundColor: C.accent },
  sectionTitle: { color: C.textStrong, fontSize: 16, fontWeight: '900', letterSpacing: -0.2 },
  sectionHint: { color: C.textMuted, fontSize: 12, marginTop: 3 },

  statCard: {
    flexGrow: 1,
    flexBasis: 148,
    minWidth: 0,
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    ...PETUGAS_SOFT_SHADOW,
  },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  statLabel: { flexShrink: 1, color: C.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' },
  statDot: { width: 7, height: 7, borderRadius: 4 },
  statValue: { color: C.textStrong, fontSize: 30, fontWeight: '900', letterSpacing: -1, marginTop: 7 },
  statBadge: { alignSelf: 'flex-start', borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 3, marginTop: 8 },
  statBadgeText: { fontSize: 10.5, fontWeight: '800' },

  pageFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
    marginTop: 24,
    paddingTop: 12,
    paddingBottom: 24,
  },
  pageFooterText: { color: C.textMuted, fontSize: 11 },

  accountRoot: { flex: 1, justifyContent: 'flex-end' },
  accountOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: C.overlay,
  },
  accountSheet: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: C.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
    ...PETUGAS_CARD_SHADOW,
  },
  accountHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.border,
    alignSelf: 'center',
    marginBottom: 18,
  },
  accountProfile: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  accountAvatar: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: C.accentSoft,
    borderWidth: 1,
    borderColor: C.accentLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountAvatarText: { color: C.accentDeep, fontSize: 17, fontWeight: '900' },
  accountCopy: { flex: 1, minWidth: 0 },
  accountName: { color: C.textStrong, fontSize: 17, fontWeight: '800' },
  accountRole: { color: C.textMuted, fontSize: 12, marginTop: 3 },
  accountEmail: { color: C.textMuted, fontSize: 12, marginTop: 3 },
  accountSignOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    borderRadius: R.md,
    paddingHorizontal: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: C.dangerBorder,
    backgroundColor: 'transparent',
  },
  accountSignOutText: { color: C.danger, fontSize: 14, fontWeight: '600' },
  accountClose: {
    minHeight: 44,
    borderRadius: R.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  accountCloseText: { color: C.textMuted, fontSize: 13, fontWeight: '700' },
});
