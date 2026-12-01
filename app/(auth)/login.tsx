import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { signIn } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';
import { AuthButton, AuthField, AuthNotice, AuthShell, authStyles } from '@/components/AuthShell';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export default function LoginScreen() {
  const router = useRouter();
  const { profile, profileError } = useAuth();
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const revealAnim = useRef(new Animated.Value(1)).current;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!profile) return;
    const roleRoutes = {
      masyarakat: '/(masyarakat)/(tabs)/beranda',
      admin: '/(admin)/dashboard',
      petugas: '/(petugas)/beranda',
    } as const;
    const destination = roleRoutes[profile.peran as keyof typeof roleRoutes];
    if (destination) {
      router.replace(destination);
    } else {
      setErrorMessage('Peran akun tidak dikenali. Hubungi admin desa.');
    }
  }, [profile, router]);

  async function handleLogin() {
    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) {
      setErrorMessage('Email dan kata sandi harus diisi.');
      return;
    }

    setErrorMessage('');
    setLoading(true);
    try {
      const data = await signIn(normalizedEmail, password);
      if (!data.user) {
        throw new Error('Login tidak berhasil. Periksa email dan kata sandi, lalu coba lagi.');
      }
      // AuthContext memuat profil, lalu effect di atas mengarahkan sesuai peran.
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '';
      const lowerMessage = message.toLowerCase();
      setErrorMessage(
        lowerMessage.includes('invalid login credentials') || lowerMessage.includes('invalid_credentials')
          ? 'Email atau kata sandi salah. Periksa kembali dan coba lagi.'
          : message || 'Tidak dapat masuk. Periksa koneksi internet dan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  }

  function togglePassword() {
    setShowPassword((current) => !current);
    revealAnim.setValue(0);
    Animated.timing(revealAnim, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.quad),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }

  const visibleError = errorMessage || profileError;

  return (
    <AuthShell mode="login">
      <Text style={authStyles.cardEyebrow}>MASUK AKUN</Text>
      <Text style={authStyles.cardTitle}>Selamat datang kembali</Text>
      <Text style={authStyles.cardSubtitle}>
        Masuk untuk melanjutkan ke ruang layanan desa. Gunakan akun warga, admin desa,
        atau petugas lapangan Anda.
      </Text>

      {!!visibleError && <AuthNotice type="error" message={visibleError} />}

      <View style={authStyles.form}>
        <AuthField
          label="Email"
          placeholder="nama@email.com"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          editable={!loading}
          onSubmitEditing={() => passwordRef.current?.focus()}
        />

        <AuthField
          label="Kata sandi"
          placeholder="Masukkan kata sandi"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          editable={!loading}
          inputRef={passwordRef}
          onSubmitEditing={() => void handleLogin()}
          rightSlot={(
            <Animated.View
              style={{
                opacity: revealAnim,
                transform: [
                  {
                    translateY: revealAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [4, 0],
                    }),
                  },
                ],
              }}
            >
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                accessibilityHint="Mengubah tampilan kata sandi"
                style={authStyles.passwordToggle}
                onPress={togglePassword}
              >
                <Text style={authStyles.passwordToggleText}>
                  {showPassword ? 'Sembunyikan' : 'Lihat'}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          )}
        />
      </View>

      <AuthButton label="Masuk ke LaporDesa" loading={loading} onPress={() => void handleLogin()} />

      <View style={authStyles.switchRow}>
        <Text style={authStyles.switchText}>Belum punya akun warga?</Text>
        <TouchableOpacity
          accessibilityRole="link"
          accessibilityLabel="Daftar sebagai warga"
          onPress={() => router.push('/(auth)/register')}
          disabled={loading}
        >
          <Text style={authStyles.switchLink}>Daftar sebagai warga</Text>
        </TouchableOpacity>
      </View>

      <Text style={authStyles.helperText}>
        Akun petugas dan admin dibuat oleh pengelola desa.
      </Text>
    </AuthShell>
  );
}
