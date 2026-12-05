import React, { useEffect } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';

type PhotoLightboxProps = {
  visible: boolean;
  uri?: string | null;
  caption?: string;
  onClose: () => void;
};

/** Tampilan foto layar penuh untuk membaca detail foto laporan. */
export function PhotoLightbox({ visible, uri, caption, onClose }: PhotoLightboxProps) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return;
    const browser = globalThis as unknown as {
      addEventListener?: (type: string, listener: (event: { key: string }) => void) => void;
      removeEventListener?: (type: string, listener: (event: { key: string }) => void) => void;
    };
    const handleKeyDown = (event: { key: string }) => {
      if (event.key === 'Escape') onClose();
    };
    browser.addEventListener?.('keydown', handleKeyDown);
    return () => browser.removeEventListener?.('keydown', handleKeyDown);
  }, [visible, onClose]);

  return (
    <Modal
      visible={visible && !!uri}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Tutup pratinjau foto"
        />
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']} pointerEvents="box-none">
          <View style={styles.topBar} pointerEvents="box-none">
            {!!caption && (
              <View style={styles.captionChip}>
                <Feather name="image" size={13} color="#FFFFFF" />
                <Text style={styles.captionText} numberOfLines={1}>{caption}</Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup foto"
              hitSlop={8}
            >
              <Feather name="x" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.imageWrap} pointerEvents="box-none">
            {!!uri && (
              <Image
                source={{ uri }}
                style={styles.image}
                resizeMode="contain"
                accessibilityLabel={caption ?? 'Foto laporan'}
              />
            )}
          </View>

          <Text style={[styles.hint, isDesktop && styles.hintDesktop]}>
            Ketuk area gelap atau tombol × untuk menutup
          </Text>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/** Penanda kecil bahwa foto dapat dibuka layar penuh. */
export function PhotoZoomBadge() {
  return (
    <View style={styles.zoomBadge} pointerEvents="none">
      <Feather name="maximize-2" size={13} color="#FFFFFF" />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(20, 16, 12, 0.93)' },
  safeArea: { flex: 1, paddingHorizontal: 16, paddingVertical: 10 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 48 },
  captionChip: { flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 0, paddingHorizontal: 12, minHeight: 34, borderRadius: 999, backgroundColor: 'rgba(255, 255, 255, 0.11)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.12)' },
  captionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', flexShrink: 1 },
  closeButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.13)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.14)' },
  imageWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 0, paddingVertical: 8 },
  image: { width: '100%', height: '100%' },
  hint: { color: 'rgba(255, 255, 255, 0.62)', fontSize: 11.5, textAlign: 'center', paddingVertical: 4 },
  hintDesktop: { fontSize: 12 },
  zoomBadge: { position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(30, 23, 18, 0.62)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.22)' },
});
