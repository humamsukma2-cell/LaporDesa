import { useEffect } from 'react';
import { usePathname, useRouter } from 'expo-router';
import { Stack } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { HeaderScrollProvider } from '@/components/CollapsibleHeader';
import { PETUGAS_COLORS as C } from '@/lib/petugas-theme';

export default function PetugasLayout() {
  const { profile, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && (!profile || profile.peran !== 'petugas')) {
      router.replace('/');
    }
  }, [profile, loading, router]);

  if (loading || !profile || profile.peran !== 'petugas') {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  }

  return (
    <HeaderScrollProvider resetKey={pathname}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.background } }}>
        <Stack.Screen name="beranda" />
        <Stack.Screen name="detail/[id]" />
      </Stack>
    </HeaderScrollProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: C.background,
  },
});
