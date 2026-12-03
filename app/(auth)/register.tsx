import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { signUp } from '@/lib/auth';
import { AuthButton, AuthField, AuthNotice, AuthPasswordToggle, AuthShell, authStyles } from '@/components/AuthShell';

type RegisterFieldErrors = {
  nama?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

export default function RegisterScreen() {
  const router = useRouter();
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [success, setSuccess] = useState(false);

  async function handleRegister() {
    const normalizedName = nama.trim();
    const normalizedEmail = email.trim();
    const nextErrors: RegisterFieldErrors = {};

    if (!normalizedName) {
      nextErrors.nama = 'Nama lengkap wajib diisi.';
    }
    if (!normalizedEmail) {
      nextErrors.email = 'Email wajib diisi.';
    }
    if (!password) {
      nextErrors.password = 'Kata sandi wajib diisi.';
    } else if (password.length < 6) {
      nextErrors.password = 'Kata sandi minimal 6 karakter.';
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Ulangi kata sandi wajib diisi.';
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Konfirmasi kata sandi tidak sama.';
    }

    if (nextErrors.nama || nextErrors.email || nextErrors.password || nextErrors.confirmPassword) {
      setFieldErrors(nextErrors);
      setErrorMessage('');
      return;
    }

    setFieldErrors({});
    setErrorMessage('');
    setLoading(true);
    try {
      await signUp(normalizedEmail, password, normalizedName);
      setSuccess(true);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '';
      if (message.toLowerCase().includes('already registered')) {
        setFieldErrors({ email: 'Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.' });
        setErrorMessage('');
      } else {
        setErrorMessage(message || 'Terjadi kesalahan saat mendaftar. Silakan coba lagi.');
      }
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
          onChangeText={(value) => {
            setNama(value);
            setErrorMessage('');
            if (fieldErrors.nama) setFieldErrors((current) => ({ ...current, nama: undefined }));
          }}
          error={fieldErrors.nama}
          autoCapitalize="words"
          returnKeyType="next"
          editable={!loading}
        />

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
          onChangeText={(value) => {
            setPassword(value);
            setErrorMessage('');
            if (fieldErrors.password || fieldErrors.confirmPassword) {
              setFieldErrors((current) => ({ ...current, password: undefined, confirmPassword: undefined }));
            }
          }}
          error={fieldErrors.password}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          editable={!loading}
          hint="Gunakan kombinasi yang mudah Anda ingat."
          rightSlot={(
            <AuthPasswordToggle
              visible={showPassword}
              onPress={() => setShowPassword((current) => !current)}
            />
          )}
        />

        <AuthField
          label="Ulangi kata sandi"
          placeholder="Masukkan ulang kata sandi"
          value={confirmPassword}
          onChangeText={(value) => {
            setConfirmPassword(value);
            setErrorMessage('');
            if (fieldErrors.confirmPassword) setFieldErrors((current) => ({ ...current, confirmPassword: undefined }));
          }}
          error={fieldErrors.confirmPassword}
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
