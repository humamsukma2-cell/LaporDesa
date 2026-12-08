import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { getLocalFileSize, getUploadBodySize, readLocalFileForUpload } from '@/lib/local-file';
import { KATEGORI_INFRASTRUKTUR, FOTO_CONFIG } from '@/lib/constants';
import { TingkatType } from '@/types';
import { CITIZEN_CARD_SHADOW, CITIZEN_COLORS as C, CITIZEN_RADIUS } from '@/lib/masyarakat-theme';
import { useMasyarakatShell, MasyarakatPageHeader } from '@/components/MasyarakatShell';
import { useHeaderScroll } from '@/components/CollapsibleHeader';

const MAX_IMAGE_BYTES = FOTO_CONFIG.MAX_SIZE_TOTAL;
const MAX_IMAGE_COUNT = 3;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png'];
type SelectedPhoto = { uri: string; mimeType: string; size: number; file?: Blob };
type FeatherIconName = React.ComponentProps<typeof Feather>['name'];
type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';
type LocationStatus = 'idle' | 'loading' | 'saved' | 'unavailable';
type SupabaseLikeError = {
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
};

const urgencies: { value: TingkatType; label: string; description: string }[] = [
  { value: 'rendah', label: 'Rendah', description: 'Tidak mengganggu aktivitas warga sehari-hari.' },
  { value: 'sedang', label: 'Sedang', description: 'Mengganggu sebagian aktivitas, tetapi masih bisa dilewati.' },
  { value: 'tinggi', label: 'Tinggi', description: 'Berbahaya atau menghambat aktivitas banyak warga.' },
  { value: 'sangat_tinggi', label: 'Sangat tinggi', description: 'Darurat dan berisiko menimbulkan korban.' },
];

const BADGE_TONES = {
  neutral: { backgroundColor: C.surfaceSubtle, borderColor: C.cardBorder, color: C.muted },
  info: { backgroundColor: C.roleAccentSoft, borderColor: C.roleAccentSoftDeep, color: C.roleAccentStrong },
  success: { backgroundColor: C.successSoft, borderColor: C.successBorder, color: C.success },
  warning: { backgroundColor: C.warningSoft, borderColor: C.warningBorder, color: C.warning },
  danger: { backgroundColor: C.dangerSoft, borderColor: C.dangerBorder, color: C.danger },
} as const;

function StatusBadge({
  icon,
  label,
  tone = 'neutral',
  loading = false,
}: {
  icon: FeatherIconName;
  label: string;
  tone?: BadgeTone;
  loading?: boolean;
}) {
  const palette = BADGE_TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}>
      {loading
        ? <ActivityIndicator size="small" color={palette.color} />
        : <Feather name={icon} size={13} color={palette.color} />}
      <Text style={[styles.badgeText, { color: palette.color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

function SectionHeader({
  step,
  title,
  hint,
  icon,
}: {
  step: string;
  title: string;
  hint: string;
  icon: FeatherIconName;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionIcon}>
        <Feather name={icon} size={18} color={C.primaryStrong} />
      </View>
      <View style={styles.sectionHeading}>
        <Text style={styles.sectionKicker}>BAGIAN {step}</Text>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionHint}>{hint}</Text>
      </View>
    </View>
  );
}

export default function BuatLaporanScreen() {
  const router = useRouter();
  const onHeaderScroll = useHeaderScroll();
  const { session } = useAuth();
  const { desktop } = useMasyarakatShell();
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<TingkatType | ''>('');
  const [landmark, setLandmark] = useState('');
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationMessage, setLocationMessage] = useState('Lokasi GPS belum diambil (opsional).');
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle');
  const [formFeedback, setFormFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [successReport, setSuccessReport] = useState<{ id: string; code: string } | null>(null);
  const descriptionRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const landmarkRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const photoBytes = useMemo(() => photos.reduce((sum, photo) => sum + photo.size, 0), [photos]);
  const detailDone = Boolean(category && description.trim() && urgency);
  const locationDone = Boolean(photos.length > 0 && landmark.trim());
  const selectedUrgency = urgencies.find((item) => item.value === urgency);

  const photoBadge: { icon: FeatherIconName; tone: BadgeTone; label: string } = fieldErrors.photos
    ? { icon: 'alert-circle', tone: 'danger', label: 'Foto wajib ditambahkan' }
    : photos.length === 0
      ? { icon: 'image', tone: 'neutral', label: 'Belum ada foto' }
      : photos.length >= MAX_IMAGE_COUNT
        ? { icon: 'check-circle', tone: 'success', label: `${MAX_IMAGE_COUNT}/${MAX_IMAGE_COUNT} foto maksimal` }
        : { icon: 'check-circle', tone: 'success', label: `${photos.length}/${MAX_IMAGE_COUNT} foto siap` };

  const accuracy = location?.coords.accuracy;
  const locationBadge: { icon: FeatherIconName; tone: BadgeTone; label: string } = locationStatus === 'saved'
    ? { icon: 'check-circle', tone: 'success', label: accuracy != null ? `GPS tersimpan · ±${Math.round(accuracy)} m` : 'GPS tersimpan' }
    : locationStatus === 'loading'
      ? { icon: 'navigation', tone: 'info', label: 'Mengambil lokasi…' }
      : locationStatus === 'unavailable'
        ? { icon: 'alert-circle', tone: 'warning', label: 'GPS tidak tersedia' }
        : { icon: 'map-pin', tone: 'neutral', label: 'Belum diambil' };

  function showError(title: string, message: string) {
    setFormFeedback({ type: 'error', message: `${title}: ${message}` });
    if (Platform.OS !== 'web') Alert.alert(title, message);
  }

  /** Detail teknis hanya untuk log; warga menerima pesan yang mudah dipahami. */
  function describeError(error: unknown): string {
    if (error instanceof Error) return error.message;
    if (error && typeof error === 'object') {
      const value = error as SupabaseLikeError;
      const parts = [value.message, value.code ? `Kode: ${value.code}` : null, value.details, value.hint]
        .filter((part): part is string => Boolean(part));
      if (parts.length) return parts.join(' — ');
    }
    if (typeof error === 'string' && error.trim()) return error;
    return 'Terjadi kesalahan yang tidak diketahui. Silakan coba lagi.';
  }

  function friendlyError(error: unknown): string {
    const raw = describeError(error).toLowerCase();
    if (raw.includes('failed to fetch') || raw.includes('network') || raw.includes('timeout')) {
      return 'Koneksi internet bermasalah. Periksa jaringan lalu coba kirim lagi.';
    }
    if (raw.includes('row-level security') || raw.includes('permission') || raw.includes('not authorized')) {
      return 'Akun ini belum memiliki izin untuk mengirim laporan. Silakan login ulang atau hubungi pengelola desa.';
    }
    if (raw.includes('jwt') || raw.includes('session') || raw.includes('refresh token')) {
      return 'Sesi login sudah berakhir. Silakan login kembali lalu kirim laporan.';
    }
    if (raw.includes('duplicate')) {
      return 'Laporan ini sepertinya sudah terkirim. Cek riwayat laporan Anda.';
    }
    if (raw.includes('foto') && (raw.includes('tidak dapat dibaca') || raw.includes('tidak ditemukan') || raw.includes('kosong'))) {
      return 'Foto tidak dapat dibaca dari perangkat. Coba pilih ulang foto atau gunakan foto lain.';
    }
    return 'Laporan belum berhasil dikirim. Silakan coba lagi beberapa saat.';
  }

  function resetForm() {
    setCategory('');
    setDescription('');
    setUrgency('');
    setLandmark('');
    setPhotos([]);
    setLocation(null);
    setLocationMessage('Lokasi GPS belum diambil (opsional).');
    setLocationStatus('idle');
    setFormFeedback(null);
    setFieldErrors({});
    setSuccessReport(null);
  }

  async function pickPhotos() {
    if (photos.length >= MAX_IMAGE_COUNT) {
      showError('Batas foto tercapai', 'Maksimal 3 foto untuk satu laporan.');
      return;
    }
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showError('Izin diperlukan', 'Izinkan akses galeri untuk memilih foto kerusakan.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: MAX_IMAGE_COUNT - photos.length,
        quality: 1,
      });
      if (result.canceled) return;

      const added: SelectedPhoto[] = [];
      for (const asset of result.assets) {
        if (photos.length + added.length >= MAX_IMAGE_COUNT) break;
        const mimeType = asset.mimeType ?? (asset.uri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
        if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
          showError('Format tidak didukung', 'Pilih foto JPG atau PNG saja.');
          continue;
        }

        let uri = asset.uri;
        let size = asset.fileSize ?? 0;
        if (photoBytes + added.reduce((sum, photo) => sum + photo.size, 0) + size > MAX_IMAGE_BYTES || size === 0) {
          const compressed = await ImageManipulator.manipulateAsync(
            uri,
            [{ resize: { width: 1600 } }],
            { compress: 0.72, format: ImageManipulator.SaveFormat.JPEG }
          );
          uri = compressed.uri;
          size = await getLocalFileSize({ uri }, 'Foto hasil kompresi');
          added.push({ uri, mimeType: 'image/jpeg', size });
        } else {
          added.push({ uri, mimeType, size, file: asset.file });
        }
      }

      const total = photoBytes + added.reduce((sum, photo) => sum + photo.size, 0);
      if (total > MAX_IMAGE_BYTES) {
        showError('Ukuran foto terlalu besar', 'Total ukuran foto maksimal 10 MB. Hapus foto atau pilih file yang lebih kecil.');
        return;
      }
      setPhotos((current) => [...current, ...added].slice(0, MAX_IMAGE_COUNT));
      setFieldErrors((current) => {
        const next = { ...current };
        delete next.photos;
        return next;
      });
    } catch (error) {
      console.error('[BuatLaporan] Failed to pick photos:', error);
      showError('Gagal memilih foto', 'Foto tidak dapat dibuka. Silakan coba lagi.');
    }
  }

  function removePhoto(uri: string) {
    setPhotos((current) => current.filter((photo) => photo.uri !== uri));
  }

  async function captureLocation() {
    setLocationStatus('loading');
    setLocationMessage('Memeriksa izin lokasi…');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocation(null);
        setLocationStatus('unavailable');
        setLocationMessage('Izin lokasi ditolak. GPS opsional; patokan lokasi tetap wajib diisi. Anda dapat mengaktifkan izin di pengaturan HP lalu mencoba lagi.');
        return;
      }
      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation(current);
      setLocationStatus('saved');
      setLocationMessage(`GPS tersimpan: ${current.coords.latitude.toFixed(6)}, ${current.coords.longitude.toFixed(6)} (akurasi ±${Math.round(current.coords.accuracy ?? 0)} m). GPS hanya informasi tambahan.`);
    } catch (error) {
      console.error('[BuatLaporan] Failed to get location:', error);
      setLocation(null);
      setLocationStatus('unavailable');
      setLocationMessage('Lokasi GPS tidak tersedia. GPS opsional; patokan teks tetap wajib diisi.');
    }
  }

  async function uploadPhotos(reportId: string, uploadedPaths: string[]): Promise<void> {
    const photoRows: { laporan_id: string; path: string; jenis: 'dokumentasi_awal'; uploaded_by: string }[] = [];
    for (let index = 0; index < photos.length; index += 1) {
      const photo = photos[index];
      const extension = photo.mimeType === 'image/png' ? 'png' : 'jpg';
      const path = `${reportId}/awal-${Date.now()}-${index}.${extension}`;
      const body = await readLocalFileForUpload(
        { uri: photo.uri, file: photo.file },
        `Foto ${index + 1}`
      );
      if (getUploadBodySize(body) === 0) throw new Error(`Foto ${index + 1} kosong.`);
      const { error: uploadError } = await supabase.storage
        .from('foto-laporan')
        .upload(path, body, { contentType: photo.mimeType, upsert: false });
      if (uploadError) throw uploadError;
      uploadedPaths.push(path);
      photoRows.push({
        laporan_id: reportId,
        path,
        jenis: 'dokumentasi_awal',
        uploaded_by: session!.user.id,
      });
    }

    const { error: insertError } = await supabase.from('foto_laporan').insert(photoRows);
    if (insertError) throw insertError;
  }

  function validateReport() {
    const next: Record<string, string> = {};
    if (!category) next.category = 'Pilih jenis kerusakan.';
    if (!description.trim()) next.description = 'Ceritakan kondisi kerusakan.';
    if (!urgency) next.urgency = 'Pilih tingkat urgensi.';
    if (photos.length < 1) next.photos = 'Tambahkan minimal 1 foto kerusakan.';
    if (!landmark.trim()) next.landmark = 'Isi patokan lokasi agar petugas mudah menemukannya.';
    setFieldErrors(next);
    if (Object.keys(next).length === 0) return true;

    showError('Data belum lengkap', 'Lengkapi bagian yang ditandai pada formulir.');
    if (next.description) descriptionRef.current?.focus();
    else if (next.landmark) landmarkRef.current?.focus();
    return false;
  }

  async function submitReport() {
    if (!session?.user) {
      showError('Sesi berakhir', 'Silakan login kembali sebelum mengirim laporan.');
      router.replace('/(auth)/login');
      return;
    }
    if (!validateReport()) return;
    if (photos.length > MAX_IMAGE_COUNT || photoBytes > MAX_IMAGE_BYTES) {
      showError('Foto tidak valid', 'Maksimal 3 foto JPG/PNG dengan total ukuran maksimal 10 MB.');
      return;
    }

    setBusy(true);
    let reportId: string | null = null;
    let uploadedPaths: string[] = [];
    try {
      let stage = 'mencari kategori';
      const { data: categoryRow, error: categoryError } = await supabase
        .from('kategori')
        .select('id, nama')
        .eq('nama', category.trim())
        .maybeSingle();
      if (categoryError) throw new Error(`${stage}: ${describeError(categoryError)}`);
      if (!categoryRow) throw new Error(`${stage}: kategori "${category}" tidak ditemukan atau tidak dapat dibaca oleh sesi ini.`);

      stage = 'membuat laporan';
      const { data: reportRows, error: reportError } = await supabase
        .from('laporan')
        .insert({
          pelapor_id: session.user.id,
          kategori_id: categoryRow.id,
          deskripsi: description.trim(),
          urgensi_pelapor: urgency,
          latitude: location?.coords.latitude ?? null,
          longitude: location?.coords.longitude ?? null,
          akurasi_gps: location?.coords.accuracy ?? null,
          patokan_lokasi: landmark.trim(),
          status: 'pending',
        })
        .select('id, kode_laporan');
      if (reportError) throw new Error(`${stage}: ${describeError(reportError)}`);
      const report = reportRows?.[0];
      if (!report) {
        throw new Error(`${stage}: database menerima permintaan tetapi tidak mengembalikan laporan. Periksa izin SELECT pada tabel laporan.`);
      }
      reportId = report.id;

      stage = 'mengunggah dan menyimpan foto';
      try {
        await uploadPhotos(report.id, uploadedPaths);
      } catch (photoError) {
        throw new Error(`${stage}: ${describeError(photoError)}`);
      }

      setFormFeedback(null);
      setSuccessReport({ id: report.id, code: report.kode_laporan });
    } catch (error) {
      // Prevent a report without its mandatory evidence photo if storage/database upload fails.
      if (reportId) {
        const { error: deleteError } = await supabase.from('laporan').delete().eq('id', reportId);
        if (deleteError) console.error('[BuatLaporan] Failed to clean up report:', deleteError);
        if (uploadedPaths.length) {
          const { error: removeError } = await supabase.storage.from('foto-laporan').remove(uploadedPaths);
          if (removeError) console.error('[BuatLaporan] Failed to clean up uploaded photos:', removeError);
        }
      }
      console.error('[BuatLaporan] Submission failed:', error, describeError(error));
      showError('Laporan belum terkirim', friendlyError(error));
    } finally {
      setBusy(false);
    }
  }

  if (successReport) {
    return (
      <View style={styles.flex}>
        <MasyarakatPageHeader
          eyebrow="LAPORAN TERKIRIM"
          title="Terima kasih"
          subtitle="Laporan Anda sudah diterima pengelola desa."
          note="Simpan nomor laporan untuk memudahkan pengecekan."
        />
        <ScrollView
          contentContainerStyle={[styles.successContent, { paddingHorizontal: desktop ? 40 : 16 }]}
          onScroll={onHeaderScroll}
          scrollEventThrottle={16}
        >
          <View style={styles.successPanel}>
            <View style={styles.successBadge}><Feather name="check" size={28} color={C.success} /></View>
            <Text style={styles.successTitle}>Laporan berhasil dikirim</Text>
            <Text style={styles.successBody}>
              Petugas desa akan memeriksa laporan Anda. Status terbaru dapat dilihat kapan saja di Riwayat.
            </Text>
            <View style={styles.successCodeBox}>
              <Text style={styles.successCodeLabel}>Nomor laporan</Text>
              <Text style={styles.successCode}>{successReport.code || successReport.id}</Text>
            </View>
            <View style={styles.successActions}>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.submitButton, styles.successActionButton]}
                onPress={() => router.replace('/(masyarakat)/(tabs)/riwayat')}
              >
                <Text style={styles.submitText}>Lihat riwayat laporan</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.secondaryButton, styles.successActionButton]}
                onPress={resetForm}
              >
                <Text style={styles.secondaryButtonText}>Buat laporan lagi</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <MasyarakatPageHeader
        eyebrow="LAPORAN BARU"
        title="Buat Laporan"
        subtitle="Sampaikan masalah di sekitar Anda dengan jelas."
        note="Foto dan patokan lokasi membantu petugas menindaklanjuti laporan."
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.container}
          contentContainerStyle={[styles.content, { paddingHorizontal: desktop ? 40 : 16 }]}
          keyboardShouldPersistTaps="handled"
          onScroll={onHeaderScroll}
          scrollEventThrottle={16}
        >
          <View style={styles.stepCard}>
            <View style={styles.step}>
              <View style={[styles.stepCircle, detailDone && styles.stepCircleDone]}>
                {detailDone ? <Feather name="check" size={18} color={C.success} /> : <Text style={styles.stepCircleText}>1</Text>}
              </View>
              <Text style={[styles.stepLabel, detailDone && styles.stepLabelDone]}>Detail</Text>
            </View>
            <View style={styles.stepLine} />
            <View style={styles.step}>
              <View style={[styles.stepCircle, detailDone && !locationDone && styles.stepCircleActive, locationDone && styles.stepCircleDone]}>
                {locationDone ? <Feather name="check" size={18} color={C.success} /> : <Text style={[styles.stepCircleText, detailDone && styles.stepCircleTextActive]}>2</Text>}
              </View>
              <Text style={[styles.stepLabel, locationDone && styles.stepLabelDone]}>Lokasi & bukti</Text>
            </View>
            <View style={styles.stepLine} />
            <View style={styles.step}>
              <View style={[styles.stepCircle, detailDone && locationDone && styles.stepCircleActive]}>
                <Text style={[styles.stepCircleText, detailDone && locationDone && styles.stepCircleTextActive]}>3</Text>
              </View>
              <Text style={styles.stepLabel}>Kirim</Text>
            </View>
            <View style={styles.stepNote}>
              <Text style={styles.stepNoteTitle}>Sampaikan dengan jelas.</Text>
              <Text style={styles.stepNoteText}>Lengkapi detail laporan, bukti foto, dan patokan lokasi, lalu kirim.</Text>
            </View>
          </View>

          {!!formFeedback && (
            <View style={[styles.feedbackBox, formFeedback.type === 'success' ? styles.successBox : styles.errorBox]} accessibilityRole="alert">
              <Text style={formFeedback.type === 'success' ? styles.successText : styles.errorText}>{formFeedback.message}</Text>
            </View>
          )}

          <View style={[styles.formColumns, !desktop && styles.formColumnsMobile]}>
            <View style={[styles.formPanel, { padding: desktop ? 22 : 16 }, desktop && styles.formPanelDesktop]}>
              <SectionHeader
                step="01"
                title="Detail laporan"
                hint="Ceritakan masalah di sekitar Anda. Tanda * wajib diisi."
                icon="edit-3"
              />

              <Text style={styles.label}>Kategori *</Text>
              <View style={styles.optionList}>
                {KATEGORI_INFRASTRUKTUR.map((item) => (
                  <TouchableOpacity
                    key={item}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: category === item }}
                    style={[styles.option, category === item && styles.optionSelected]}
                    onPress={() => {
                      setCategory(item);
                      setFieldErrors((current) => ({ ...current, category: '' }));
                    }}
                    disabled={busy}
                  >
                    <Text style={[styles.optionText, category === item && styles.optionTextSelected]}>{item}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {!!fieldErrors.category && <Text style={styles.fieldError}>{fieldErrors.category}</Text>}

              <Text style={styles.label}>Deskripsi kerusakan *</Text>
              <TextInput
                ref={descriptionRef}
                style={[styles.input, styles.multiline, !!fieldErrors.description && styles.inputError]}
                value={description}
                onChangeText={(value) => {
                  setDescription(value);
                  setFieldErrors((current) => ({ ...current, description: '' }));
                }}
                placeholder="Jelaskan kondisi dan bagian yang rusak"
                multiline
                maxLength={2000}
                editable={!busy}
              />
              {!!fieldErrors.description && <Text style={styles.fieldError}>{fieldErrors.description}</Text>}

              <Text style={styles.label}>Urgensi menurut Anda *</Text>
              <View style={styles.chipRow}>
                {urgencies.map((item) => (
                  <TouchableOpacity
                    key={item.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: urgency === item.value }}
                    style={[styles.chip, urgency === item.value && styles.chipSelected]}
                    onPress={() => {
                      setUrgency(item.value);
                      setFieldErrors((current) => ({ ...current, urgency: '' }));
                    }}
                    disabled={busy}
                  >
                    <Text style={[styles.chipText, urgency === item.value && styles.chipTextSelected]}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {!!fieldErrors.urgency && <Text style={styles.fieldError}>{fieldErrors.urgency}</Text>}
              <Text style={styles.hint}>
                {selectedUrgency?.description ?? 'Pilih tingkat urgensi sesuai kondisi di lokasi.'}
              </Text>
              <Text style={styles.hint}>Ini hanya masukan awal. Prioritas akhir ditetapkan admin setelah verifikasi.</Text>
            </View>

            <View style={[styles.formPanel, { padding: desktop ? 22 : 16 }, desktop && styles.formPanelDesktop]}>
              <SectionHeader
                step="02"
                title="Lokasi & bukti"
                hint="Foto dan patokan lokasi wajib. GPS hanya informasi tambahan."
                icon="map-pin"
              />

              <View style={styles.fieldLabelRow}>
                <Text style={[styles.label, styles.labelInRow]}>Foto kerusakan *</Text>
                <StatusBadge icon={photoBadge.icon} tone={photoBadge.tone} label={photoBadge.label} />
              </View>
              <Text style={styles.hint}>Minimal 1 dan maksimal 3 foto. JPG/PNG, total maksimal 10 MB.</Text>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.secondaryButton, photos.length >= MAX_IMAGE_COUNT && styles.disabledButton]}
                onPress={pickPhotos}
                disabled={busy || photos.length >= MAX_IMAGE_COUNT}
              >
                <Text style={styles.secondaryButtonText}>Pilih foto dari galeri ({photos.length}/{MAX_IMAGE_COUNT})</Text>
              </TouchableOpacity>
              {!!fieldErrors.photos && <Text style={styles.fieldError}>{fieldErrors.photos}</Text>}

              <View style={styles.photoList}>
                {photos.map((photo) => (
                  <View key={photo.uri} style={styles.photoItem}>
                    <Image source={{ uri: photo.uri }} style={styles.photo} />
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Hapus foto"
                      style={styles.removePhotoButton}
                      onPress={() => removePhoto(photo.uri)}
                      disabled={busy}
                    >
                      <Feather name="x" size={16} color={C.danger} />
                    </TouchableOpacity>
                    <Text style={styles.photoSize}>{(photo.size / (1024 * 1024)).toFixed(2)} MB</Text>
                  </View>
                ))}
              </View>
              {photos.length > 0 && <Text style={styles.hint}>Total: {(photoBytes / (1024 * 1024)).toFixed(2)} / 10 MB</Text>}

              <View style={styles.subSectionDivider} />
              <Text style={styles.subSectionKicker}>LOKASI</Text>
              <Text style={[styles.label, styles.labelTight]}>Patokan lokasi *</Text>
              <TextInput
                ref={landmarkRef}
                style={[styles.input, !!fieldErrors.landmark && styles.inputError]}
                value={landmark}
                onChangeText={(value) => {
                  setLandmark(value);
                  setFieldErrors((current) => ({ ...current, landmark: '' }));
                }}
                placeholder="Contoh: depan masjid RT 02"
                maxLength={250}
                editable={!busy}
              />
              {!!fieldErrors.landmark && <Text style={styles.fieldError}>{fieldErrors.landmark}</Text>}
              <Text style={styles.hint}>Tulis tempat yang mudah dikenali petugas desa.</Text>

              <View style={styles.fieldLabelRow}>
                <Text style={[styles.label, styles.labelInRow]}>Lokasi GPS (opsional)</Text>
                <StatusBadge
                  icon={locationBadge.icon}
                  tone={locationBadge.tone}
                  label={locationBadge.label}
                  loading={locationStatus === 'loading'}
                />
              </View>
              <Text style={styles.hint}>GPS hanya informasi tambahan. Laporan tetap dapat dikirim tanpa GPS.</Text>
              <TouchableOpacity style={styles.secondaryButton} onPress={captureLocation} disabled={busy}>
                <Text style={styles.secondaryButtonText}>{location ? 'Ambil ulang lokasi GPS' : 'Ambil lokasi GPS'}</Text>
              </TouchableOpacity>
              <Text style={styles.locationText}>{locationMessage}</Text>
            </View>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.submitButton, !desktop && styles.submitButtonMobile, busy && styles.disabledButton]}
            onPress={submitReport}
            disabled={busy}
          >
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Kirim Laporan</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: 'transparent' },
  container: { flex: 1, backgroundColor: 'transparent' },
  content: { paddingHorizontal: 0, paddingTop: 18, paddingBottom: 24, width: '100%', alignSelf: 'center' },
  stepCard: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, borderRadius: CITIZEN_RADIUS.card, padding: 16, marginBottom: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.cardBorder, ...CITIZEN_CARD_SHADOW },
  step: { alignItems: 'center', gap: 4 },
  stepCircle: { width: 38, height: 38, borderRadius: 20, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  stepCircleActive: { backgroundColor: C.primarySoftDeep },
  stepCircleDone: { backgroundColor: C.successSoft },
  stepCircleText: { color: C.muted, fontWeight: '700', fontSize: 14 },
  stepCircleTextActive: { color: C.text },
  stepLabel: { color: C.muted, fontSize: 10 },
  stepLabelDone: { color: C.success, fontWeight: '700' },
  stepLine: { height: 1, width: 18, backgroundColor: C.cardBorder, marginBottom: 16 },
  stepNote: { flex: 1, flexBasis: 180, minWidth: 160, marginLeft: 4 },
  stepNoteTitle: { color: C.text, fontSize: 12, fontWeight: '700' },
  stepNoteText: { color: C.muted, fontSize: 10, marginTop: 4, lineHeight: 15 },
  formColumns: { flexDirection: 'row', alignItems: 'stretch', gap: 18 },
  formColumnsMobile: { flexDirection: 'column', alignItems: 'stretch', gap: 14 },
  formPanel: { alignSelf: 'stretch', minWidth: 0, borderRadius: CITIZEN_RADIUS.card, padding: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.cardBorder, ...CITIZEN_CARD_SHADOW },
  formPanelDesktop: { flex: 1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: C.cardBorderSoft },
  sectionIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  sectionHeading: { flex: 1, minWidth: 0 },
  sectionKicker: { color: C.primaryStrong, fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  sectionTitle: { color: C.text, fontSize: 17, fontWeight: '800', marginTop: 2 },
  sectionHint: { color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: CITIZEN_RADIUS.pill, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 5, maxWidth: '100%' },
  badgeText: { fontSize: 11, fontWeight: '700', flexShrink: 1 },
  label: { color: C.text, fontSize: 14, fontWeight: '700', marginTop: 19, marginBottom: 8 },
  labelInRow: { marginTop: 0, marginBottom: 0, flexShrink: 1 },
  labelTight: { marginTop: 7 },
  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 19, marginBottom: 8 },
  subSectionDivider: { height: 1, backgroundColor: C.cardBorderSoft, marginTop: 20 },
  subSectionKicker: { color: C.primaryStrong, fontSize: 10, fontWeight: '800', letterSpacing: 1.1, marginTop: 12 },
  hint: { color: C.muted, fontSize: 13, lineHeight: 19, marginBottom: 8 },
  fieldError: { color: C.danger, fontSize: 12, lineHeight: 18, marginTop: 6, fontWeight: '600' },
  optionList: { gap: 8, flexDirection: 'row', flexWrap: 'wrap' },
  option: { minHeight: 48, justifyContent: 'center', flexGrow: 1, flexBasis: 128, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1, borderColor: C.cardBorder, borderRadius: CITIZEN_RADIUS.inner, backgroundColor: C.surfaceSubtle },
  optionSelected: { borderColor: C.primaryStrong, backgroundColor: C.primarySoft },
  optionText: { color: C.textBody, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  optionTextSelected: { color: C.primaryStrong, fontWeight: '800' },
  input: { backgroundColor: C.input, borderColor: C.inputBorder, borderWidth: 1, borderRadius: CITIZEN_RADIUS.field, padding: 13, minHeight: 48, color: C.text, fontSize: 15 },
  inputError: { borderColor: C.danger, backgroundColor: C.dangerSoft },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', borderRadius: CITIZEN_RADIUS.pill, borderWidth: 1, borderColor: C.cardBorder, paddingHorizontal: 15, backgroundColor: C.surfaceSubtle },
  chipSelected: { borderColor: C.primaryStrong, backgroundColor: C.primarySoft },
  chipText: { color: C.textBody, fontWeight: '600' },
  chipTextSelected: { color: C.primaryStrong, fontWeight: '800' },
  secondaryButton: { borderWidth: 1, borderColor: C.primarySoftDeep, borderRadius: CITIZEN_RADIUS.pill, minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, alignItems: 'center', backgroundColor: C.surface, marginVertical: 4 },
  secondaryButtonText: { color: C.primaryStrong, fontWeight: '700' },
  photoList: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  photoItem: { width: 110, backgroundColor: C.surfaceSubtle, borderRadius: CITIZEN_RADIUS.inner, padding: 7, borderWidth: 1, borderColor: C.cardBorder, position: 'relative' },
  photo: { width: 96, height: 96, borderRadius: 10 },
  removePhotoButton: { position: 'absolute', top: 12, right: 12, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.94)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.dangerBorder },
  photoSize: { color: C.muted, fontSize: 11, marginTop: 5, textAlign: 'center' },
  locationText: { color: C.textBody, fontSize: 13, lineHeight: 20, marginTop: 8, padding: 13, borderRadius: CITIZEN_RADIUS.inner, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.surfaceSubtle },
  feedbackBox: { borderWidth: 1, borderRadius: CITIZEN_RADIUS.inner, padding: 12, marginBottom: 12 },
  errorBox: { backgroundColor: C.dangerSoft, borderColor: C.dangerBorder },
  successBox: { backgroundColor: C.successSoft, borderColor: C.successBorder },
  errorText: { color: C.danger, fontSize: 14, lineHeight: 20 },
  successText: { color: C.success, fontSize: 14, lineHeight: 20 },
  submitButton: { backgroundColor: C.primaryStrong, borderRadius: CITIZEN_RADIUS.pill, minHeight: 50, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28, minWidth: 150, alignSelf: 'flex-end', marginTop: 18, ...CITIZEN_CARD_SHADOW },
  submitButtonMobile: { alignSelf: 'stretch', width: '100%' },
  disabledButton: { opacity: 0.55 },
  submitText: { color: C.white, fontSize: 15, fontWeight: '700' },

  successContent: { paddingTop: 24, paddingBottom: 32, flexGrow: 1, justifyContent: 'center' },
  successPanel: { alignSelf: 'center', width: '100%', maxWidth: 520, backgroundColor: C.surface, borderRadius: CITIZEN_RADIUS.card, borderWidth: 1, borderColor: C.cardBorder, padding: 24, ...CITIZEN_CARD_SHADOW },
  successBadge: { width: 58, height: 58, borderRadius: 29, backgroundColor: C.successSoft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  successTitle: { color: C.text, fontSize: 21, fontWeight: '800', textAlign: 'center', marginTop: 16 },
  successBody: { color: C.muted, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8 },
  successCodeBox: { backgroundColor: C.surfaceSubtle, borderWidth: 1, borderColor: C.cardBorder, borderRadius: CITIZEN_RADIUS.inner, padding: 14, marginTop: 20, alignItems: 'center' },
  successCodeLabel: { color: C.muted, fontSize: 11, fontWeight: '600' },
  successCode: { color: C.text, fontSize: 17, fontWeight: '800', marginTop: 4, letterSpacing: 0.3 },
  successActions: { width: '100%', alignItems: 'center', marginTop: 20, gap: 10 },
  successActionButton: { alignSelf: 'stretch', width: '100%', marginTop: 0, marginVertical: 0 },
});
