import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { signUp } from '@/lib/auth';
import { AuthButton, AuthField, AuthNotice, AuthShell, authStyles } from '@/components/AuthShell';

export default function RegisterScreen() {
  const router = useRouter();
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleRegister() {
    const normalizedName = nama.trim();
    const normalizedEmail = email.trim();

    if (!normalizedName || !normalizedEmail || !password || !confirmPassword) {
      setErrorMessage('Semua kolom harus diisi.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Kata sandi minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Kata sandi dan konfirmasi tidak sama.');
      return;
    }

    setErrorMessage('');
    setLoading(true);
    try {
      await signUp(normalizedEmail, password, normalizedName);
      setSuccess(true);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '';
      setErrorMessage(
        message.toLowerCase().includes('already registered')
          ? 'Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.'
          : message || 'Terjadi kesalahan saat mendaftar. Silakan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <AuthShell mode="register">
        <View style={styles.successMark}>
          <Text style={styles.successMarkText}>✓</Text>
        </View>
        <Text style={[authStyles.cardEyebrow, styles.centerText]}>AKUN DIBUAT</Text>
        <Text style={[authStyles.cardTitle, styles.centerText]}>Selamat bergabung</Text>
        <Text style={[authStyles.cardSubtitle, styles.centerText]}>
          Akun warga Anda berhasil dibuat. Silakan masuk untuk mulai melaporkan
          kerusakan di sekitar Anda.
        </Text>
        <AuthButton label="Masuk ke LaporDesa" onPress={() => router.replace('/(auth)/login')} />
        <Text style={[authStyles.helperText, { marginTop: 18 }]}>
          Jika desa Anda mengaktifkan verifikasi email, cek kotak masuk sebelum masuk.
        </Text>
      </AuthShell>
    );
  }

  return (
    <AuthShell mode="register">
      <Text style={authStyles.cardEyebrow}>AKUN WARGA</Text>
      <Text style={authStyles.cardTitle}>Buat akun baru</Text>
      <Text style={authStyles.cardSubtitle}>
        Lengkapi data berikut untuk melaporkan kerusakan infrastruktur dan memantau
        tindak lanjutnya.
      </Text>

      {!!errorMessage && <AuthNotice type="error" message={errorMessage} />}

      <View style={authStyles.form}>
        <AuthField
          label="Nama lengkap"
          placeholder="Nama sesuai KTP"
          value={nama}
          onChangeText={setNama}
          autoCapitalize="words"
          returnKeyType="next"
          editable={!loading}
        />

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
        />

        <AuthField
          label="Kata sandi"
          placeholder="Minimal 6 karakter"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          editable={!loading}
          hint="Gunakan kombinasi yang mudah Anda ingat."
          rightSlot={(
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
              style={authStyles.passwordToggle}
              onPress={() => setShowPassword((current) => !current)}
            >
              <Text style={authStyles.passwordToggleText}>{showPassword ? 'Sembunyikan' : 'Lihat'}</Text>
            </TouchableOpacity>
          )}
        />

        <AuthField
          label="Ulangi kata sandi"
          placeholder="Masukkan ulang kata sandi"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          editable={!loading}
          onSubmitEditing={() => void handleRegister()}
        />
      </View>

      <AuthButton label="Daftar sebagai warga" loading={loading} onPress={() => void handleRegister()} />

      <View style={authStyles.switchRow}>
        <Text style={authStyles.switchText}>Sudah punya akun?</Text>
        <TouchableOpacity
          accessibilityRole="link"
          onPress={() => router.replace('/(auth)/login')}
          disabled={loading}
        >
          <Text style={authStyles.switchLink}>Masuk di sini</Text>
        </TouchableOpacity>
      </View>

      <Text style={authStyles.helperText}>
        Akun petugas dan admin dibuat oleh pengelola desa.
      </Text>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  successMark: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignSelf: 'center',
    backgroundColor: '#E8F2EC',
    borderWidth: 1,
    borderColor: '#CFE3D8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  successMarkText: { color: '#2F6B52', fontSize: 28, fontWeight: '900' },
  centerText: { textAlign: 'center' },
});
