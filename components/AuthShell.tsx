import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  TouchableOpacity,
  View,
  findNodeHandle,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import { AUTH_CARD_SHADOW, AUTH_COLORS as C, AUTH_RADIUS as R } from '@/lib/auth-theme';

type AuthShellProps = {
  mode: 'login' | 'register';
  children: React.ReactNode;
};

const FEATURES = [
  {
    index: '01',
    title: 'Laporan terverifikasi',
    body: 'Setiap laporan melewati pemeriksaan admin sebelum ditindaklanjuti.',
  },
  {
    index: '02',
    title: 'Transparan',
    body: 'Status penanganan dan RAB dapat dipantau oleh warga.',
  },
  {
    index: '03',
    title: 'Satu pintu',
    body: 'Warga, admin desa, dan petugas lapangan terhubung dalam satu alur.',
  },
] as const;

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/** Lebar maksimum layar yang memakai tata letak login satu layar. */
export const AUTH_COMPACT_BREAKPOINT = 700;

type AuthFormScrollHandler = (target: number) => void;

const AuthFormScrollContext = createContext<AuthFormScrollHandler | null>(null);
const ignoreAuthFormScroll: AuthFormScrollHandler = () => {};

function useAuthFormScroll() {
  return useContext(AuthFormScrollContext) ?? ignoreAuthFormScroll;
}

function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.brandLockup, compact && styles.brandLockupCompact]}>
      <View style={[styles.brandMark, compact && styles.brandMarkCompact]}>
        <Feather name="home" size={compact ? 16 : 20} color={C.creamSoft} />
      </View>
      <View style={styles.brandCopy}>
        <Text style={[styles.brandName, compact && styles.brandNameCompact]}>LaporDesa</Text>
        <Text style={[styles.brandCaption, compact && styles.brandCaptionCompact]}>SUARA WARGA, AKSI DESA</Text>
      </View>
    </View>
  );
}

/**
 * Kerangka halaman autentikasi dengan nuansa "Terracotta Desa".
 * Desktop: panel brand tanah liat + kartu formulir. Mobile login: satu layar ringkas.
 */
export function AuthShell({ mode, children }: AuthShellProps) {
  const { width } = useWindowDimensions();
  const desktop = width >= 980;
  const compactLogin = mode === 'login' && width < AUTH_COMPACT_BREAKPOINT;
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const entrance = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const pendingInputRef = useRef<number | null>(null);
  const canScrollRef = useRef(false);
  const headline = mode === 'login'
    ? 'Desa yang tanggap dimulai dari satu laporan.'
    : 'Bergabung membangun desa yang lebih baik.';
  const description = mode === 'login'
    ? 'LaporDesa menghubungkan warga, admin desa, dan petugas lapangan dalam satu alur yang jelas dan transparan.'
    : 'Buat akun warga untuk melaporkan kerusakan infrastruktur di sekitar Anda. Gratis, cepat, dan mudah dipantau.';

  const scrollToInput = useCallback<AuthFormScrollHandler>((target) => {
    if (Platform.OS === 'web') return;
    pendingInputRef.current = target;
    if (!canScrollRef.current) return;
    requestAnimationFrame(() => {
      scrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(target, 24, true);
      pendingInputRef.current = null;
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      const target = pendingInputRef.current;
      if (target == null) return;
      requestAnimationFrame(() => {
        scrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(target, 24, true);
      });
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    Animated.timing(entrance, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [entrance]);

  const canScroll = !compactLogin
    || keyboardVisible
    || (viewportHeight > 0 && contentHeight > viewportHeight + 1);
  canScrollRef.current = canScroll;

  useEffect(() => {
    if (!canScroll || Platform.OS === 'web') return;
    const target = pendingInputRef.current;
    if (target == null) return;
    requestAnimationFrame(() => {
      scrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(target, 24, true);
      pendingInputRef.current = null;
    });
  }, [canScroll]);

  const cardMotion = {
    opacity: entrance,
    transform: [
      {
        translateY: entrance.interpolate({
          inputRange: [0, 1],
          outputRange: [18, 0],
        }),
      },
    ],
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <AuthFormScrollContext.Provider value={scrollToInput}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' && compactLogin ? 'height' : undefined}
        >
            <ScrollView
              ref={scrollRef}
              style={styles.flex}
              contentContainerStyle={[styles.scroll, compactLogin && styles.scrollCompact]}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              showsVerticalScrollIndicator={compactLogin && canScroll}
              scrollEnabled={canScroll}
              bounces={canScroll}
              alwaysBounceVertical={canScroll}
              onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
              onContentSizeChange={(_width, height) => setContentHeight(height)}
            >
              <View style={[styles.shell, desktop && styles.shellDesktop, compactLogin && styles.shellCompact]}>
                {compactLogin ? (
                  !keyboardVisible && (
                    <View style={styles.compactBrand}>
                      <BrandLockup compact />
                    </View>
                  )
                ) : (
                  <View style={[styles.brandPanel, desktop ? styles.brandPanelDesktop : styles.brandPanelMobile]}>
                    <View pointerEvents="none" style={styles.decorTop} />
                    <View pointerEvents="none" style={styles.decorBottom} />

                    <View>
                      <BrandLockup />

                      <Text style={[styles.eyebrow, !desktop && styles.eyebrowMobile]}>
                        {mode === 'login' ? 'SELAMAT DATANG KEMBALI' : 'MULAI DARI SINI'}
                      </Text>
                      <Text style={[styles.headline, !desktop && styles.headlineMobile]}>{headline}</Text>
                      <Text style={[styles.description, !desktop && styles.descriptionMobile]}>{description}</Text>
                    </View>

                    {desktop && (
                      <View style={styles.featureList}>
                        {FEATURES.map((feature) => (
                          <View key={feature.index} style={styles.featureRow}>
                            <View style={styles.featureIndex}>
                              <Text style={styles.featureIndexText}>{feature.index}</Text>
                            </View>
                            <View style={styles.featureText}>
                              <Text style={styles.featureTitle}>{feature.title}</Text>
                              <Text style={styles.featureBody}>{feature.body}</Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    )}

                    <View style={styles.roleRow}>
                      {['Warga', 'Admin Desa', 'Petugas'].map((role) => (
                        <View key={role} style={styles.rolePill}>
                          <View style={styles.roleDot} />
                          <Text style={styles.roleText}>{role}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                <View style={[styles.formSide, desktop && styles.formSideDesktop, compactLogin && styles.formSideCompact]}>
                  <Animated.View
                    style={[styles.card, desktop && styles.cardDesktop, compactLogin && styles.cardCompact, cardMotion]}
                  >
                    {children}
                  </Animated.View>
                  {!compactLogin && (
                    <Text style={styles.pageFooter}>LaporDesa · Desa yang lebih tanggap dan transparan</Text>
                  )}
                </View>
              </View>
            </ScrollView>
        </KeyboardAvoidingView>
      </AuthFormScrollContext.Provider>
    </SafeAreaView>
  );
}

type AuthFieldProps = TextInputProps & {
  label: string;
  hint?: string;
  error?: string;
  rightSlot?: React.ReactNode;
  containerStyle?: object;
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
};

/** Input dengan label kecil, fokus terracotta, error per field, dan slot aksi (mis. lihat kata sandi). */
export function AuthField({ label, hint, error, rightSlot, containerStyle, style, inputRef, onFocus, onBlur, ...props }: AuthFieldProps) {
  const [focused, setFocused] = useState(false);
  const localInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const scrollToInput = useAuthFormScroll();

  const assignInputRef = useCallback((instance: React.ComponentRef<typeof TextInput> | null) => {
    localInputRef.current = instance;
    if (typeof inputRef === 'function') {
      inputRef(instance);
      return;
    }
    if (inputRef) {
      (inputRef as React.MutableRefObject<React.ComponentRef<typeof TextInput> | null>).current = instance;
    }
  }, [inputRef]);

  return (
    <View style={[styles.field, containerStyle]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputWrap, focused && styles.inputWrapFocused, !!error && styles.inputWrapError]}>
        <TextInput
          {...props}
          ref={assignInputRef}
          style={[styles.input, style]}
          placeholderTextColor={C.textMuted}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);

            if (Platform.OS === 'web') return;

            const target = findNodeHandle(localInputRef.current);
            if (target != null) {
              scrollToInput(target);
            }
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
        />
        {rightSlot}
      </View>
      {!!error ? (
        <Text style={styles.fieldError} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : !!hint ? (
        <Text style={styles.fieldHint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function AuthPasswordToggle({
  visible,
  onPress,
}: {
  visible: boolean;
  onPress: () => void;
}) {
  const revealAnim = useRef(new Animated.Value(1)).current;

  function handlePress() {
    revealAnim.setValue(0);
    Animated.timing(revealAnim, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
    onPress();
  }

  return (
    <Animated.View
      style={{
        opacity: revealAnim,
        transform: [
          {
            translateY: revealAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [2, 0],
            }),
          },
        ],
      }}
    >
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
        accessibilityHint="Mengubah tampilan kata sandi"
        style={authStyles.passwordToggle}
        hitSlop={4}
        onPress={handlePress}
      >
        <Feather name={visible ? 'eye-off' : 'eye'} size={19} color={C.forest} />
      </TouchableOpacity>
    </Animated.View>
  );
}

export function AuthButton({
  label,
  loading,
  disabled,
  compact = false,
  onPress,
}: {
  label: string;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.button, compact && styles.buttonCompact, (disabled || loading) && styles.buttonDisabled]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.9}
    >
      {loading ? <ActivityIndicator color={C.creamSoft} /> : <Text style={styles.buttonText}>{label}</Text>}
    </TouchableOpacity>
  );
}

export function AuthNotice({ type, message }: { type: 'error' | 'success'; message: string }) {
  return (
    <View
      accessibilityRole="alert"
      style={[styles.notice, type === 'success' ? styles.noticeSuccess : styles.noticeError]}
    >
      <View style={[styles.noticeDot, type === 'success' ? styles.noticeDotSuccess : styles.noticeDotError]} />
      <Text style={[styles.noticeText, type === 'success' ? styles.noticeTextSuccess : styles.noticeTextError]}>
        {message}
      </Text>
    </View>
  );
}

export const authStyles = StyleSheet.create({
  cardEyebrow: {
    color: C.amberDeep,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  cardTitle: {
    color: C.forest,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 7,
  },
  cardTitleCompact: {
    fontSize: 24,
    lineHeight: 30,
    marginTop: 6,
  },
  cardSubtitle: {
    color: C.textMuted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 20,
  },
  cardSubtitleCompact: {
    fontSize: 13.5,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 14,
  },
  fieldCompact: { marginTop: 10 },
  form: { gap: 2 },
  switchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    marginTop: 22,
  },
  switchRowCompact: { marginTop: 16 },
  switchText: { color: C.textMuted, fontSize: 13.5 },
  switchLink: { color: C.forest, fontSize: 13.5, fontWeight: '800' },
  helperText: { color: C.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 14 },
  passwordToggle: {
    width: 48,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: C.cream },
  scroll: { flexGrow: 1, paddingBottom: 32 },
  scrollCompact: { paddingBottom: 8 },
  shell: {
    flex: 1,
    width: '100%',
    maxWidth: 1380,
    alignSelf: 'center',
    padding: 16,
    gap: 16,
  },
  shellDesktop: {
    flexDirection: 'row',
    padding: 28,
    gap: 30,
    alignItems: 'stretch',
    minHeight: '100%',
  },
  shellCompact: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: 'auto',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  compactBrand: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: R.pill,
    backgroundColor: C.forest,
    borderWidth: 1,
    borderColor: C.forestDeep,
  },

  brandPanel: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: C.forest,
    borderRadius: R.panel,
  },
  brandPanelDesktop: {
    flex: 0.54,
    minHeight: 660,
    padding: 44,
    justifyContent: 'space-between',
    gap: 28,
  },
  brandPanelMobile: { padding: 24, gap: 18 },
  decorTop: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    top: -150,
    right: -110,
    backgroundColor: 'rgba(250, 246, 238, 0.1)',
  },
  decorBottom: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    bottom: -130,
    left: -80,
    backgroundColor: 'rgba(224, 164, 94, 0.18)',
  },

  brandLockup: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandLockupCompact: { gap: 9 },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(250, 246, 238, 0.18)',
    backgroundColor: 'rgba(250, 246, 238, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkCompact: { width: 34, height: 34, borderRadius: 11 },
  brandCopy: { flexShrink: 1, minWidth: 0 },
  brandName: { color: C.creamSoft, fontSize: 24, lineHeight: 29, fontWeight: '900', letterSpacing: -0.5 },
  brandNameCompact: { fontSize: 20, lineHeight: 24 },
  brandCaption: { color: C.sage, fontSize: 8.5, fontWeight: '800', letterSpacing: 1.6, marginTop: 3 },
  brandCaptionCompact: { fontSize: 8, letterSpacing: 1.3, marginTop: 1 },

  eyebrow: {
    color: C.amber,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.6,
    marginTop: 42,
  },
  eyebrowMobile: { marginTop: 20 },
  headline: {
    color: C.creamSoft,
    fontSize: 38,
    lineHeight: 45,
    fontWeight: '800',
    letterSpacing: -1.1,
    marginTop: 12,
    maxWidth: 520,
  },
  headlineMobile: { fontSize: 25, lineHeight: 31, letterSpacing: -0.6 },
  description: {
    color: C.sageSoft,
    fontSize: 14.5,
    lineHeight: 23,
    marginTop: 14,
    maxWidth: 470,
  },
  descriptionMobile: { fontSize: 13, lineHeight: 20, marginTop: 9 },

  featureList: { gap: 18 },
  featureRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 13 },
  featureIndex: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(250, 246, 238, 0.28)',
    backgroundColor: 'rgba(250, 246, 238, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureIndexText: { color: C.amber, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4 },
  featureText: { flex: 1, minWidth: 0 },
  featureTitle: { color: C.creamSoft, fontSize: 13.5, fontWeight: '800' },
  featureBody: { color: C.sageSoft, fontSize: 12, lineHeight: 18, marginTop: 3 },

  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: 'rgba(250, 246, 238, 0.22)',
    backgroundColor: 'rgba(250, 246, 238, 0.08)',
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  roleDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.amber },
  roleText: { color: C.sageSoft, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.2 },

  formSide: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 8 },
  formSideDesktop: { flex: 0.46, paddingHorizontal: 8 },
  formSideCompact: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    width: '100%',
    paddingVertical: 0,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: C.white,
    borderRadius: R.card,
    borderWidth: 1,
    borderColor: C.border,
    padding: 24,
    ...AUTH_CARD_SHADOW,
  },
  cardDesktop: { padding: 38 },
  cardCompact: { padding: 20, borderRadius: 24 },
  pageFooter: { color: C.textMuted, fontSize: 10.5, letterSpacing: 0.1, marginTop: 18, textAlign: 'center' },

  field: { marginTop: 14 },
  fieldLabel: {
    color: C.textBody,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    marginBottom: 7,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: R.input,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.input,
    minHeight: 48,
    paddingLeft: 14,
  },
  inputWrapFocused: { borderColor: C.forest, backgroundColor: C.white },
  inputWrapError: { borderColor: C.danger, backgroundColor: C.dangerSoft },
  input: {
    flex: 1,
    minWidth: 0,
    color: C.text,
    fontSize: 15,
    paddingVertical: 11,
    paddingRight: 12,
  },
  fieldHint: { color: C.textMuted, fontSize: 11.5, lineHeight: 17, marginTop: 6 },
  fieldError: { color: C.danger, fontSize: 11.5, lineHeight: 17, marginTop: 6, fontWeight: '600' },

  button: {
    minHeight: 52,
    borderRadius: R.pill,
    backgroundColor: C.forest,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    paddingHorizontal: 20,
  },
  buttonCompact: { minHeight: 48, marginTop: 18 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: C.creamSoft, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },

  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginTop: 4,
    marginBottom: 2,
  },
  noticeError: { backgroundColor: C.dangerSoft, borderColor: '#EFCFCD' },
  noticeSuccess: { backgroundColor: C.successSoft, borderColor: '#CFE3D8' },
  noticeDot: { width: 7, height: 7, borderRadius: 4, marginTop: 5 },
  noticeDotError: { backgroundColor: C.danger },
  noticeDotSuccess: { backgroundColor: C.success },
  noticeText: { flex: 1, fontSize: 13, lineHeight: 19 },
  noticeTextError: { color: C.danger },
  noticeTextSuccess: { color: C.success },
});
