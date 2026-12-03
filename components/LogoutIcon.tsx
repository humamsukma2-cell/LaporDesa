import React from 'react';
import { StyleSheet, View } from 'react-native';

/** Ikon keluar (pintu + panah) yang digambar dengan View agar konsisten di web & Android. */
export function LogoutIcon({ color = '#F1D5D5', size = 20 }: { color?: string; size?: number }) {
  return (
    <View
      style={[styles.logoutIcon, { width: size, height: size }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.logoutDoor, { borderColor: color }]} />
      <View style={[styles.logoutShaft, { backgroundColor: color }]} />
      <View style={[styles.logoutHead, { borderColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  logoutIcon: { position: 'relative' },
  logoutDoor: {
    position: 'absolute',
    left: 0,
    top: 2,
    width: 7,
    height: 16,
    borderWidth: 1.6,
    borderRightWidth: 0,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
  },
  logoutShaft: { position: 'absolute', left: 7, top: 9, width: 8, height: 1.6, borderRadius: 1 },
  logoutHead: {
    position: 'absolute',
    right: 0,
    top: 6.2,
    width: 6,
    height: 6,
    borderTopWidth: 1.6,
    borderRightWidth: 1.6,
    transform: [{ rotate: '45deg' }],
  },
});
