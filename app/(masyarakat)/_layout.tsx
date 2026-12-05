import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { Stack } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { MasyarakatShell } from '@/components/MasyarakatShell';
import { CITIZEN_COLORS } from '@/lib/masyarakat-theme';

export default function MasyarakatLayout() {
  const { profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && (!profile || profile.peran !== 'masyarakat')) {
      router.replace('/');
    }
  }, [profile, loading]);

  if (loading || !profile || profile.peran !== 'masyarakat') {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={CITIZEN_COLORS.primaryStrong} />
      </View>
    );
  }

  return (
    <MasyarakatShell>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: CITIZEN_COLORS.background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="detail/[id]" options={{ headerShown: false }} />
      </Stack>
    </MasyarakatShell>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: CITIZEN_COLORS.background,
  },
});
