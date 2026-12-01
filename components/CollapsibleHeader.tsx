import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

/**
 * Header halaman yang mengecil saat konten digulir.
 *
 * - Topbar/mobile bar tetap terlihat; hanya page header yang dianimasikan.
 * - Header hanya muncul kembali ketika pengguna berada di paling atas.
 * - Tinggi dianimasikan (bukan overlay), sehingga konten tidak tertutup.
 */

const HIDE_AFTER = 32;
const SHOW_AT = 8;
const DURATION = 180;

type ScrollHandler = (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

const HeaderScrollContext = createContext<ScrollHandler | null>(null);
const HeaderHiddenContext = createContext(false);

export function HeaderScrollProvider({
  children,
  resetKey,
}: {
  children: React.ReactNode;
  resetKey?: string;
}) {
  const [hidden, setHidden] = useState(false);
  const hiddenRef = useRef(false);

  useEffect(() => {
    hiddenRef.current = false;
    setHidden(false);
  }, [resetKey]);

  const onScroll = useCallback<ScrollHandler>((event) => {
    const y = event.nativeEvent.contentOffset.y;
    const next = y > HIDE_AFTER ? true : y <= SHOW_AT ? false : hiddenRef.current;
    if (next === hiddenRef.current) return;
    hiddenRef.current = next;
    setHidden(next);
  }, []);

  return (
    <HeaderScrollContext.Provider value={onScroll}>
      <HeaderHiddenContext.Provider value={hidden}>{children}</HeaderHiddenContext.Provider>
    </HeaderScrollContext.Provider>
  );
}

/** Pasang ke ScrollView/FlatList utama agar header ikut mengecil saat digulir. */
export function useHeaderScroll() {
  return useContext(HeaderScrollContext) ?? (() => {});
}

export function CollapsibleHeader({
  children,
  style,
  measureKey,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  measureKey?: string;
}) {
  const hidden = useContext(HeaderHiddenContext);
  const [measured, setMeasured] = useState(0);
  const [ready, setReady] = useState(false);
  const height = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setReady(false);
    setMeasured(0);
  }, [measureKey]);

  useEffect(() => {
    if (!ready) return;
    Animated.timing(height, {
      toValue: hidden ? 0 : measured,
      duration: DURATION,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [hidden, ready, measured, height]);

  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'auto'}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      onLayout={(event) => {
        if (ready) return;
        const next = event.nativeEvent.layout.height;
        if (next <= 0) return;
        setMeasured(next);
        height.setValue(next);
        setReady(true);
      }}
      style={[style, ready && { height, overflow: 'hidden' }]}
    >
      {children}
    </Animated.View>
  );
}
