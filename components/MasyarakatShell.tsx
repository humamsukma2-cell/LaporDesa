import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname, useRouter } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { useAuth } from '@/contexts/AuthContext';
import { CollapsibleHeader, HeaderScrollProvider } from '@/components/CollapsibleHeader';
import { LogoutIcon } from '@/components/LogoutIcon';
import { CITIZEN_BOTTOM_NAV_SHADOW, CITIZEN_CARD_SHADOW } from '@/lib/masyarakat-theme';

/**
 * Layout tunggal aktor masyarakat.
 * Desktop: satu sidebar biru muda + area konten.
 * Mobile: tanpa sidebar, hanya floating bottom navigation berbentuk kapsul.
 * Halaman detail menyembunyikan navigasi bawah agar fokus pada isi laporan.
 * Layout ini TIDAK memakai AdminShell agar sidebar admin tidak pernah muncul.
 */

const M = {
  background: '#FAF6EE',
  surface: '#FFFFFF',
  border: '#E8DCCD',
  borderSoft: '#F1E8DC',
  sidebar: '#F7F1E8',
  sidebarDeep: '#2E2620',
  sidebarText: '#4A3F37',
  sidebarMuted: '#6F6055',
  sidebarActive: '#FFFFFF',
  brand: '#8C4A32',
  roleAccent: '#3E7FA8',
  roleAccentStrong: '#2F6F96',
  roleAccentSoft: '#E1EFF8',
  roleAccentSoftDeep: '#CFE3F0',
  text: '#2E2620',
  textStrong: '#2E2620',
  textMuted: '#6F6055',
  textSubtle: '#6F6055',
  black: '#2E2620',
  white: '#FFFFFF',
  danger: '#B42332',
} as const;

const MENU = [
  { title: 'Beranda', route: '/(masyarakat)/(tabs)/beranda', icon: 'home', label: 'Beranda' },
  { title: 'Buat Laporan', route: '/(masyarakat)/(tabs)/buat-laporan', icon: 'plus', label: 'Lapor' },
  { title: 'Riwayat', route: '/(masyarakat)/(tabs)/riwayat', icon: 'clock', label: 'Riwayat' },
  { title: 'RAB', route: '/(masyarakat)/(tabs)/rab', icon: 'file-text', label: 'RAB' },
] as const;

type ShellContextValue = { desktop: boolean; tablet: boolean; wide: boolean };
const ShellContext = createContext<ShellContextValue>({ desktop: false, tablet: false, wide: false });
export const useMasyarakatShell = () => useContext(ShellContext);

/** Transisi halus khusus web; diabaikan pada native. */
const webTransition = Platform.OS === 'web'
  ? ({ transitionProperty: 'background-color, color, border-color', transitionDuration: '220ms' } as object)
  : {};

function useActiveMenu() {
  const pathname = usePathname();
  return MENU.find((item) => pathname.includes(item.route.split('/').pop() ?? ''))?.title ?? 'Beranda';
}

function initials(name?: string | null) {
  const parts = (name ?? 'Warga Desa').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'WD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function MasyarakatShell({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const desktop = width >= 1024;
  const tablet = width >= 768 && width < 1024;
  const wide = desktop || tablet;
  const isDetail = pathname.includes('/detail/');
  const router = useRouter();
  const { profile, session, signOut } = useAuth();
  const active = useActiveMenu();
  const [accountOpen, setAccountOpen] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const name = profile?.nama ?? 'Warga Desa';
  const email = session?.user?.email ?? '';
  const showBottomNav = !wide && !isDetail && !keyboardVisible;

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  async function handleSignOut() {
    try {
      await signOut();
      setAccountOpen(false);
      router.replace('/(auth)/login');
    } catch (error) {
      console.error('[MasyarakatShell] Error signing out:', error);
    }
  }

  return (
    <ShellContext.Provider value={{ desktop, tablet, wide }}>
      <SafeAreaView style={styles.root} edges={['top']}>
        <HeaderScrollProvider resetKey={pathname}>
        <View style={styles.pageShell}>
          {wide && (
            <View style={[styles.sidebar, tablet && styles.sidebarTablet]}>
              <View>
                <Text style={styles.brandName}>LaporDesa</Text>
                <Text style={styles.brandCaption}>LAYANAN WARGA DESA</Text>
              </View>

              <Text style={styles.sideCaption}>MENU UTAMA</Text>
              <View style={styles.navList}>
                {MENU.map((item) => {
                  const selected = active === item.title;
                  return (
                    <TouchableOpacity
                      key={item.title}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[styles.sideNav, selected && styles.sideNavActive]}
                      onPress={() => router.push(item.route as never)}
                    >
                      <View style={[styles.sideNavDot, selected && styles.sideNavDotActive]} />
                      <Text style={[styles.sideNavText, selected && styles.sideNavTextActive]}>{item.title}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.sidebarSpacer} />

              <View style={styles.profile}>
                <View style={styles.profileInitialWrap}>
                  <Text style={styles.profileInitial}>{initials(profile?.nama)}</Text>
                </View>
                <View style={styles.profileIdentity}>
                  <Text style={styles.profileName} numberOfLines={1}>{name}</Text>
                  <Text style={styles.profileRole}>Warga</Text>
                </View>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Keluar akun"
                style={styles.signOutButton}
                onPress={() => void handleSignOut()}
              >
                <LogoutIcon color={M.danger} />
                <Text style={styles.signOutText}>Keluar akun</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.mainColumn}>
            {wide ? (
              <View style={styles.topbar}>
                <Text style={styles.topbarText}>Ruang pelayanan desa</Text>
                <Text style={styles.topbarBreadcrumb}>LaporDesa / {active}</Text>
              </View>
            ) : (
              <View style={styles.mobileBar}>
                <Text style={styles.mobileBrandName}>LaporDesa</Text>
                <Text style={styles.mobileSection} numberOfLines={1}>{isDetail ? 'Detail Laporan' : active}</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Buka akun warga"
                  style={styles.mobileAvatar}
                  onPress={() => setAccountOpen(true)}
                >
                  <Text style={styles.mobileAvatarText}>{initials(profile?.nama)}</Text>
                </TouchableOpacity>
              </View>
            )}

            <View
              style={[
                styles.body,
                !wide && { paddingBottom: showBottomNav ? 88 + insets.bottom : insets.bottom },
              ]}
            >
              {children}
            </View>
          </View>
        </View>
        </HeaderScrollProvider>

        {showBottomNav && (
          <MasyarakatBottomNav active={active} onNavigate={(route) => router.push(route as never)} />
        )}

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
                  <Text style={styles.accountName} numberOfLines={1}>{name}</Text>
                  <Text style={styles.accountRole}>Warga desa</Text>
                  {!!email && <Text style={styles.accountEmail} numberOfLines={1}>{email}</Text>}
                </View>
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Keluar akun"
                style={styles.accountSignOut}
                onPress={() => void handleSignOut()}
              >
                <LogoutIcon color={M.danger} size={18} />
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

/**
 * Floating pill navigation untuk mobile.
 * Default transparan, hover & active memakai biru peran yang lembut.
 */
function MasyarakatBottomNav({ active, onNavigate }: { active: string; onNavigate: (route: string) => void }) {
  const [hovered, setHovered] = useState('');
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bottomNavWrap, { bottom: 10 + insets.bottom }]} pointerEvents="box-none">
      <View style={styles.bottomNav}>
        {MENU.map((item) => {
          const selected = active === item.title;
          const hot = selected || hovered === item.title;
          return (
            <Pressable
              key={item.title}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={item.title}
              onPress={() => onNavigate(item.route)}
              onHoverIn={() => setHovered(item.title)}
              onHoverOut={() => setHovered('')}
              style={({ pressed }) => [
                styles.bottomNavItem,
                hot && styles.bottomNavItemHot,
                pressed && styles.bottomNavItemPressed,
                webTransition,
              ]}
            >
              <Feather name={item.icon} size={19} color={hot ? M.roleAccentStrong : M.text} />
              <Text style={[styles.bottomNavLabel, hot && styles.bottomNavLabelHot]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Header halaman dengan struktur yang sama seperti AdminPageHeader. */
export function MasyarakatPageHeader({
  eyebrow,
  title,
  subtitle,
  note,
  children,
  extraKey,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  note?: string;
  /** Konten tambahan yang ikut mengecil bersama header, misalnya filter. */
  children?: React.ReactNode;
  /** Kunci tambahan agar tinggi header diukur ulang saat konten tambahan berubah. */
  extraKey?: string;
}) {
  const { desktop } = useMasyarakatShell();
  return (
    <CollapsibleHeader measureKey={`${title}|${subtitle ?? ''}|${note ?? ''}|${extraKey ?? ''}`}>
      <View style={[styles.pageHeader, desktop && styles.pageHeaderDesktop]}>
        {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
        <Text style={[styles.pageTitle, desktop && styles.pageTitleDesktop]}>{title}</Text>
        {!!subtitle && <Text style={styles.pageSubtitle}>{subtitle}</Text>}
        {!!note && <Text style={styles.pageNote}>{note}</Text>}
      </View>
      {children}
    </CollapsibleHeader>
  );
}

export function MasyarakatPageFooter({ note = 'Data ditampilkan sesuai laporan Anda.' }: { note?: string }) {
  const { desktop } = useMasyarakatShell();
  return (
    <View style={[styles.pageFooter, desktop && styles.pageFooterDesktop]}>
      <Text style={styles.footerText}>LaporDesa · Pelayanan desa yang lebih transparan</Text>
      <Text style={styles.footerText}>{note}</Text>
    </View>
  );
}

export const MASYARAKAT_COLORS = M;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: M.background },
  pageShell: { flex: 1, width: '100%', maxWidth: 1600, alignSelf: 'center', flexDirection: 'row', backgroundColor: M.background },

  sidebar: { width: 248, backgroundColor: M.sidebar, paddingHorizontal: 20, paddingTop: 28, paddingBottom: 24 },
  sidebarTablet: { width: 216 },
  brandName: { color: M.brand, fontSize: 21, fontWeight: '900', letterSpacing: -0.35 },
  brandCaption: { color: M.sidebarMuted, fontSize: 10, fontWeight: '700', letterSpacing: 0.7, marginTop: 4 },
  sideCaption: { color: M.sidebarMuted, fontSize: 11, fontWeight: '700', letterSpacing: 0.7, marginTop: 38, marginBottom: 12 },
  navList: { gap: 4 },
  sideNav: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 10, paddingHorizontal: 12, minHeight: 48, marginTop: 2 },
  sideNavActive: { backgroundColor: M.sidebarActive, borderLeftWidth: 3, borderLeftColor: M.roleAccent },
  sideNavDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#A18F7F' },
  sideNavDotActive: { backgroundColor: M.roleAccent },
  sideNavText: { color: M.sidebarText, fontSize: 14, fontWeight: '500' },
  sideNavTextActive: { color: M.sidebarDeep, fontWeight: '800' },
  sidebarSpacer: { flex: 1 },

  profile: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: 'rgba(46,38,32,0.14)', paddingTop: 20, marginTop: 16 },
  profileIdentity: { flex: 1, minWidth: 0 },
  profileInitialWrap: { width: 44, height: 44, borderRadius: 13, backgroundColor: M.roleAccent, alignItems: 'center', justifyContent: 'center', shadowColor: '#5E3D2E', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.16, shadowRadius: 6, elevation: 2 },
  profileInitial: { color: M.white, fontWeight: '800', fontSize: 17, lineHeight: 21 },
  profileName: { color: M.sidebarDeep, fontWeight: '800', fontSize: 14, letterSpacing: -0.1 },
  profileRole: { color: M.sidebarMuted, fontSize: 11.5, marginTop: 3, fontWeight: '500' },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(180,35,50,0.30)',
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  signOutText: { color: M.danger, fontWeight: '600', fontSize: 14 },

  mainColumn: { flex: 1, minWidth: 0, backgroundColor: M.background },
  topbar: { height: 64, paddingHorizontal: 40, backgroundColor: M.surface, borderBottomWidth: 1, borderBottomColor: M.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  topbarText: { color: M.textSubtle, fontSize: 12 },
  topbarBreadcrumb: { color: M.textMuted, fontSize: 12 },

  mobileBar: { minHeight: 64, paddingHorizontal: 16, backgroundColor: M.surface, borderBottomWidth: 1, borderBottomColor: M.border, flexDirection: 'row', alignItems: 'center', gap: 10 },
  mobileBrandName: { color: M.brand, fontSize: 19, fontWeight: '900', letterSpacing: -0.3 },
  mobileSection: { flex: 1, minWidth: 0, color: M.textMuted, fontSize: 12, fontWeight: '600', textAlign: 'right' },
  mobileAvatar: { width: 38, height: 38, borderRadius: 12, backgroundColor: M.roleAccentSoft, borderWidth: 1, borderColor: M.roleAccentSoftDeep, alignItems: 'center', justifyContent: 'center' },
  mobileAvatarText: { color: M.roleAccentStrong, fontSize: 11, fontWeight: '900' },

  body: { flex: 1, minHeight: 0 },

  bottomNavWrap: { position: 'absolute', left: 0, right: 0, bottom: 10, alignItems: 'center', paddingHorizontal: 20 },
  bottomNav: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 6,
    backgroundColor: M.surface,
    borderWidth: 1,
    borderColor: M.border,
    ...CITIZEN_BOTTOM_NAV_SHADOW,
  },
  bottomNavItem: { flex: 1, minHeight: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 4 },
  bottomNavItemHot: { backgroundColor: M.roleAccentSoftDeep },
  bottomNavItemPressed: { opacity: 0.88 },
  bottomNavLabel: { color: M.text, fontSize: 11.5 },
  bottomNavLabelHot: { color: M.roleAccentStrong, fontWeight: '700' },

  pageHeader: { backgroundColor: M.surface, borderBottomWidth: 1, borderBottomColor: M.border, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 16 },
  pageHeaderDesktop: { paddingHorizontal: 40, paddingTop: 28, paddingBottom: 24 },
  eyebrow: { color: M.brand, fontSize: 11.5, letterSpacing: 1.1, fontWeight: '800' },
  pageTitle: { color: M.textStrong, fontSize: 24, lineHeight: 30, fontWeight: '800', marginTop: 6 },
  pageTitleDesktop: { fontSize: 30, lineHeight: 38 },
  pageSubtitle: { color: M.textStrong, fontSize: 15, fontWeight: '600', marginTop: 6 },
  pageNote: { color: M.textMuted, fontSize: 14, marginTop: 5, lineHeight: 20 },

  pageFooter: { marginTop: 24, marginHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: M.border, flexDirection: 'row', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', paddingBottom: 24 },
  pageFooterDesktop: { marginHorizontal: 40, paddingBottom: 28 },
  footerText: { color: M.textMuted, fontSize: 11 },

  accountRoot: { flex: 1, justifyContent: 'flex-end' },
  accountOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(58,36,28,0.34)' },
  accountSheet: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: M.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
    ...CITIZEN_CARD_SHADOW,
  },
  accountHandle: { width: 42, height: 4, borderRadius: 2, backgroundColor: M.border, alignSelf: 'center', marginBottom: 18 },
  accountProfile: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  accountAvatar: { width: 56, height: 56, borderRadius: 16, backgroundColor: M.roleAccentSoft, borderWidth: 1, borderColor: M.roleAccentSoftDeep, alignItems: 'center', justifyContent: 'center' },
  accountAvatarText: { color: M.roleAccentStrong, fontSize: 17, fontWeight: '900' },
  accountCopy: { flex: 1, minWidth: 0 },
  accountName: { color: M.textStrong, fontSize: 17, fontWeight: '800' },
  accountRole: { color: M.textMuted, fontSize: 12, marginTop: 3 },
  accountEmail: { color: M.textMuted, fontSize: 12, marginTop: 3 },
  accountSignOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: 'rgba(180,35,50,0.32)',
    backgroundColor: 'transparent',
  },
  accountSignOutText: { color: M.danger, fontSize: 14, fontWeight: '600' },
  accountClose: { minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  accountCloseText: { color: M.textMuted, fontSize: 13, fontWeight: '700' },
});
