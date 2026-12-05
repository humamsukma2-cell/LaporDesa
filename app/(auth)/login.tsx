import React, { useEffect, useRef, useState } from 'react';
import { Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { signIn } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';
import { AUTH_COMPACT_BREAKPOINT, AuthButton, AuthField, AuthNotice, AuthPasswordToggle, AuthShell, authStyles } from '@/components/AuthShell';

type LoginFieldErrors = {
  email?: string;
  password?: string;
};

export default function LoginScreen() {
  const router = useRouter();
  const { profile, profileError } = useAuth();
  const { width } = useWindowDimensions();
  const compact = width < AUTH_COMPACT_BREAKPOINT;
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});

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
    const nextErrors: LoginFieldErrors = {};

    if (!normalizedEmail) {
      nextErrors.email = 'Email wajib diisi.';
    }
    if (!password) {
      nextErrors.password = 'Kata sandi wajib diisi.';
    }
    if (nextErrors.email || nextErrors.password) {
      setFieldErrors(nextErrors);
      setErrorMessage('');
      return;
    }

    setFieldErrors({});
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

  const visibleError = errorMessage || profileError;

  return (
    <AuthShell mode="login">
      <Text style={authStyles.cardEyebrow}>MASUK AKUN</Text>
      <Text style={[authStyles.cardTitle, compact && authStyles.cardTitleCompact]}>Selamat datang kembali</Text>
      <Text style={[authStyles.cardSubtitle, compact && authStyles.cardSubtitleCompact]}>
        {compact
          ? 'Masuk untuk melanjutkan ke ruang layanan desa.'
          : 'Masuk untuk melanjutkan ke ruang layanan desa. Gunakan akun warga, admin desa, atau petugas lapangan Anda.'}
      </Text>

      {!!visibleError && <AuthNotice type="error" message={visibleError} />}

      <View style={authStyles.form}>
        <AuthField
          label="Email"
          placeholder="nama@email.com"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            setErrorMessage('');
            if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }));
          }}
          error={fieldErrors.email}
          containerStyle={compact ? authStyles.fieldCompact : undefined}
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
          onChangeText={(value) => {
            setPassword(value);
            setErrorMessage('');
            if (fieldErrors.password) setFieldErrors((current) => ({ ...current, password: undefined }));
          }}
          error={fieldErrors.password}
          containerStyle={compact ? authStyles.fieldCompact : undefined}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          editable={!loading}
          inputRef={passwordRef}
          onSubmitEditing={() => void handleLogin()}
          rightSlot={(
            <AuthPasswordToggle
              visible={showPassword}
              onPress={() => setShowPassword((current) => !current)}
            />
          )}
        />
      </View>

      <AuthButton label="Masuk ke LaporDesa" loading={loading} compact={compact} onPress={() => void handleLogin()} />

      <View style={[authStyles.switchRow, compact && authStyles.switchRowCompact]}>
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

      {!compact && (
        <Text style={authStyles.helperText}>
          Akun petugas dan admin dibuat oleh pengelola desa.
        </Text>
      )}
    </AuthShell>
  );
}
