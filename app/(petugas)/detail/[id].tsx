import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getUploadBodySize, readLocalFileForUpload } from '@/lib/local-file';
import { categoryName, describeError, formatDateTime, priorityMeta, statusMeta } from '@/lib/laporan-ui';
import { fetchPublishedRab, type RabWithVersion } from '@/lib/rab';
import { RabPanel } from '@/components/RabPanel';
import { PhotoLightbox, PhotoZoomBadge } from '@/components/PhotoLightbox';
import { useHeaderScroll } from '@/components/CollapsibleHeader';
import {
  PetugasPageFooter,
  PetugasPageHeader,
  PetugasPanel,
  PetugasSectionTitle,
  PetugasShell,
} from '@/components/PetugasShell';
import {
  PETUGAS_CARD_SHADOW,
  PETUGAS_COLORS as C,
  PETUGAS_RADIUS as R,
  PETUGAS_SOFT_SHADOW,
} from '@/lib/petugas-theme';
import type { StatusLaporanType, TingkatType } from '@/types';

type TaskDetail = {
  id: string;
  kode_laporan: string;
  deskripsi: string;
  urgensi_pelapor: TingkatType;
  patokan_lokasi: string;
  latitude: number | null;
  longitude: number | null;
  akurasi_gps: number | null;
  status: StatusLaporanType;
  created_at: string;
  kategori: { nama: string } | { nama: string }[] | null;
};
type HistoryEntry = { id: string; status_lama: StatusLaporanType | null; status_baru: StatusLaporanType; catatan: string | null; waktu: string };
type PhotoEntry = { id: string; path: string; jenis: string };
type PhotoPreview = PhotoEntry & { url: string };
type PriorityInfo = { skor_rekomendasi: number; prioritas_akhir: TingkatType; created_at: string };
type PickedPhoto = { uri: string };
const BUCKET = 'foto-laporan';
const MAX_RESULT_PHOTOS = 3;
const URGENCY_LABEL: Record<TingkatType, string> = { rendah: 'Rendah', sedang: 'Sedang', tinggi: 'Tinggi', sangat_tinggi: 'Sangat tinggi' };

export default function DetailTugasPetugasScreen() {
  const onHeaderScroll = useHeaderScroll();
  const { id: rawId } = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const router = useRouter();
  const { width } = useWindowDimensions();
  const desktop = width >= 1024;
  const twoColumn = width >= 1180;

  const [task, setTask] = useState<TaskDetail | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [photos, setPhotos] = useState<PhotoPreview[]>([]);
  const [activePhoto, setActivePhoto] = useState<PhotoPreview | null>(null);
  const [priority, setPriority] = useState<PriorityInfo | null>(null);
  const [rab, setRab] = useState<RabWithVersion | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [updating, setUpdating] = useState(false);
  const [pickedPhotos, setPickedPhotos] = useState<PickedPhoto[]>([]);
  const [uploading, setUploading] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) {
      setErrorMessage('ID tugas tidak tersedia.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage('');
    try {
      const { data: taskData, error: taskError } = await supabase
        .from('laporan')
        .select('id, kode_laporan, deskripsi, urgensi_pelapor, latitude, longitude, akurasi_gps, patokan_lokasi, status, created_at, kategori(nama)')
        .eq('id', id)
        .maybeSingle();
      if (taskError) throw taskError;
      if (!taskData) {
        setErrorMessage('Tugas tidak ditemukan atau bukan penugasan Anda.');
        setLoading(false);
        return;
      }

      const [historyResult, photoResult, priorityResult, rabResult] = await Promise.all([
        supabase.from('riwayat_status').select('id, status_lama, status_baru, catatan, waktu').eq('laporan_id', id).order('waktu', { ascending: true }),
        supabase.from('foto_laporan').select('id, path, jenis').eq('laporan_id', id).order('uploaded_at', { ascending: true }),
        supabase.from('penilaian_prioritas').select('skor_rekomendasi, prioritas_akhir, created_at').eq('laporan_id', id).maybeSingle(),
        fetchPublishedRab(id),
      ]);
      if (historyResult.error) throw historyResult.error;
      if (photoResult.error) throw photoResult.error;
      if (priorityResult.error) throw priorityResult.error;

      const photoRows = (photoResult.data ?? []) as PhotoEntry[];
      const previews = await Promise.all(photoRows.map(async (photo) => {
        const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(photo.path, 60 * 30);
        if (error) {
          console.warn('[DetailTugas] Could not create photo URL:', error.message);
          return { ...photo, url: '' };
        }
        return { ...photo, url: data.signedUrl };
      }));

      setTask(taskData as unknown as TaskDetail);
      setHistory((historyResult.data ?? []) as HistoryEntry[]);
      setPhotos(previews);
      setPriority((priorityResult.data as unknown as PriorityInfo) ?? null);
      setRab(rabResult ?? null);
    } catch (error) {
      console.error('[DetailTugas] Failed to load task detail:', error);
      setErrorMessage(describeError(error));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void loadDetail(); }, [loadDetail]);

  const initialPhotos = useMemo(() => photos.filter((photo) => photo.jenis === 'dokumentasi_awal'), [photos]);
  const resultPhotos = useMemo(() => photos.filter((photo) => photo.jenis === 'hasil_penanganan'), [photos]);
  const remainingResultSlots = Math.max(0, MAX_RESULT_PHOTOS - resultPhotos.length - pickedPhotos.length);

  function showFeedback(message: string) {
    setActionError('');
    setSuccessMessage(message);
    if (Platform.OS !== 'web') Alert.alert('Berhasil', message);
  }

  function showFailure(message: string) {
    setSuccessMessage('');
    setActionError(message);
    if (Platform.OS !== 'web') Alert.alert('Gagal', message);
  }

  async function startWork() {
    if (!id) return;
    setUpdating(true);
    setActionError('');
    setSuccessMessage('');
    try {
      const { error } = await supabase.rpc('ubah_status_tugas', { p_laporan_id: id, p_status: 'in_progress' });
      if (error) throw error;
      showFeedback('Pekerjaan dimulai.');
      await loadDetail();
    } catch (error) {
      console.error('[DetailTugas] Failed to start work:', error);
      showFailure(describeError(error));
    } finally {
      setUpdating(false);
    }
  }

  async function resolveWork() {
    if (!id) return;
    setUpdating(true);
    setActionError('');
    setSuccessMessage('');
    try {
      const { error } = await supabase.rpc('ubah_status_tugas', { p_laporan_id: id, p_status: 'resolved' });
      if (error) throw error;
      showFeedback('Pekerjaan ditandai selesai.');
      await loadDetail();
    } catch (error) {
      console.error('[DetailTugas] Failed to resolve work:', error);
      showFailure(describeError(error));
    } finally {
      setUpdating(false);
    }
  }

  async function pickResultPhotos() {
    if (remainingResultSlots <= 0) {
      showFailure(`Maksimal ${MAX_RESULT_PHOTOS} foto hasil.`);
      return;
    }
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showFailure('Izinkan akses galeri.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remainingResultSlots,
        quality: 1,
      });
      if (result.canceled) return;
      setPickedPhotos((current) => [...current, ...result.assets.map((asset) => ({ uri: asset.uri }))].slice(0, MAX_RESULT_PHOTOS - resultPhotos.length));
      setActionError('');
    } catch (error) {
      console.error('[DetailTugas] Failed to pick photos:', error);
      showFailure(describeError(error));
    }
  }

  async function uploadResultPhotos() {
    if (!id) return;
    if (resultPhotos.length + pickedPhotos.length === 0) {
      showFailure('Pilih minimal satu foto hasil.');
      return;
    }
    if (!task || !['assigned', 'in_progress'].includes(task.status)) {
      showFailure('Foto hasil hanya saat tugas aktif.');
      return;
    }
    setUploading(true);
    setActionError('');
    setSuccessMessage('');
    const uploadedPaths: string[] = [];
    let rowsSaved = false;
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      const uploaderId = authData.user?.id;
      if (!uploaderId) throw new Error('Sesi login petugas tidak tersedia.');
      const rows: { laporan_id: string; path: string; jenis: 'hasil_penanganan'; uploaded_by: string }[] = [];
      for (let index = 0; index < pickedPhotos.length; index += 1) {
        const compressed = await ImageManipulator.manipulateAsync(
          pickedPhotos[index].uri,
          [{ resize: { width: 1600 } }],
          { compress: 0.72, format: ImageManipulator.SaveFormat.JPEG }
        );
        const body = await readLocalFileForUpload({ uri: compressed.uri }, 'Foto hasil');
        if (getUploadBodySize(body) > 5 * 1024 * 1024) throw new Error('Satu foto > 5 MB.');
        const path = `${id}/hasil-${Date.now()}-${index}.jpg`;
        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: false });
        if (uploadError) throw uploadError;
        uploadedPaths.push(path);
        rows.push({ laporan_id: id, path, jenis: 'hasil_penanganan', uploaded_by: uploaderId });
      }
      const { error: insertError } = await supabase.from('foto_laporan').insert(rows);
      if (insertError) throw insertError;
      rowsSaved = true;
      setPickedPhotos([]);
      showFeedback('Foto hasil berhasil diunggah.');
      await loadDetail();
    } catch (error) {
      // Jangan tinggalkan file yatim jika penyimpanan metadata gagal.
      if (!rowsSaved && uploadedPaths.length) {
        const { error: cleanupError } = await supabase.storage.from(BUCKET).remove(uploadedPaths);
        if (cleanupError) console.warn('[DetailTugas] File cleanup failed:', cleanupError.message);
      }
      console.error('[DetailTugas] Failed to upload:', error);
      showFailure(describeError(error));
    } finally {
      setUploading(false);
    }
  }

  async function openCoordinates() {
    if (task?.latitude == null || task?.longitude == null) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${task.latitude},${task.longitude}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) await Linking.openURL(url);
      else showFailure('Peta tidak tersedia.');
    } catch {
      showFailure('Gagal membuka peta.');
    }
  }

  const backButton = (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Kembali ke daftar tugas"
      style={styles.backButton}
      onPress={() => router.back()}
    >
      <Text style={styles.backButtonText}>‹ Kembali</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <PetugasShell
        section="tugas"
        label="Detail Tugas"
        header={(
          <PetugasPageHeader
            eyebrow="DETAIL TUGAS"
            title="Memuat tugas"
            subtitle="Menyiapkan informasi penugasan dan dokumentasi lapangan."
            accessory={backButton}
          />
        )}
      >
        <View style={styles.loadingPanel}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={styles.loadingText}>Memuat detail tugas…</Text>
        </View>
      </PetugasShell>
    );
  }

  if (!task) {
    return (
      <PetugasShell
        section="tugas"
        label="Detail Tugas"
        header={(
          <PetugasPageHeader
            eyebrow="DETAIL TUGAS"
            title="Tugas tidak ditemukan"
            subtitle={errorMessage || 'Tugas ini mungkin sudah dipindahkan atau bukan penugasan Anda.'}
            accessory={backButton}
          />
        )}
      >
        <View style={styles.loadingPanel}>
          <View style={styles.errorMark}>
            <Text style={styles.errorMarkText}>!</Text>
          </View>
          <Text style={styles.errorTitle}>Data tugas tidak tersedia</Text>
          <Text style={styles.loadingText}>{errorMessage || 'Periksa kembali daftar tugas Anda.'}</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={() => void loadDetail()}>
            <Text style={styles.primaryButtonText}>Coba lagi</Text>
          </TouchableOpacity>
        </View>
      </PetugasShell>
    );
  }

  const status = statusMeta(task.status);
  const isActive = task.status === 'assigned' || task.status === 'in_progress';
  const canResolve = task.status === 'in_progress' && resultPhotos.length > 0;
  const priorityInfo = priority ? priorityMeta(priority.prioritas_akhir) : null;
  const scorePercent = priority ? Math.max(0, Math.min(100, (Number(priority.skor_rekomendasi) / 5) * 100)) : 0;

  return (
    <PetugasShell
      section="tugas"
      label="Detail Tugas"
      header={(
        <PetugasPageHeader
          eyebrow="DETAIL TUGAS"
          title={task.kode_laporan || 'Detail tugas'}
          subtitle={`${categoryName(task.kategori)} · ${task.patokan_lokasi || 'Lokasi tidak dicantumkan'}`}
          note={`Dibuat ${formatDateTime(task.created_at)}`}
          accessory={backButton}
        />
      )}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        onScroll={onHeaderScroll}
        scrollEventThrottle={16}
      >
        {!!successMessage && (
          <View style={styles.successBanner}>
            <View style={styles.successDot} />
            <Text style={styles.successText}>{successMessage}</Text>
          </View>
        )}
        {!!errorMessage && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{errorMessage}</Text>
          </View>
        )}

        <View style={styles.statusHero}>
          <View pointerEvents="none" style={styles.statusDecor} />
          <View style={styles.statusHeroTop}>
            <View style={styles.statusHeroCopy}>
              <Text style={styles.statusEyebrow}>STATUS PENUGASAN</Text>
              <Text style={styles.statusValue}>{status.label}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: status.background }]}>
              <View style={[styles.statusBadgeDot, { backgroundColor: status.color }]} />
              <Text style={[styles.statusBadgeText, { color: status.color }]}>
                {isActive ? 'Aktif' : task.status === 'resolved' ? 'Selesai' : 'Tidak aktif'}
              </Text>
            </View>
          </View>

          <View style={styles.statusMetaRow}>
            <View style={styles.statusMetaItem}>
              <Text style={styles.statusMetaLabel}>URGENSI PELAPOR</Text>
              <Text style={styles.statusMetaValue}>{URGENCY_LABEL[task.urgensi_pelapor] ?? task.urgensi_pelapor}</Text>
            </View>
            <View style={styles.statusMetaItem}>
              <Text style={styles.statusMetaLabel}>PRIORITAS AKHIR</Text>
              <Text style={styles.statusMetaValue}>{priorityInfo?.label ?? 'Belum dinilai'}</Text>
            </View>
            <View style={styles.statusMetaItem}>
              <Text style={styles.statusMetaLabel}>KATEGORI</Text>
              <Text style={styles.statusMetaValue} numberOfLines={1}>{categoryName(task.kategori)}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.detailGrid, twoColumn && styles.detailGridDesktop]}>
          <View style={[styles.sideColumn, twoColumn && styles.sideColumnDesktop]}>
            <PetugasSectionTitle title="Tindakan" hint="Langkah penanganan" />
            <PetugasPanel style={styles.actionPanel}>
              <Text style={styles.panelEyebrow}>LANGKAH BERIKUTNYA</Text>
              <Text style={styles.actionTitle}>
                {task.status === 'assigned'
                  ? 'Siap memulai pekerjaan?'
                  : task.status === 'in_progress'
                    ? 'Pekerjaan sedang berjalan'
                    : task.status === 'resolved'
                      ? 'Tugas telah selesai'
                      : 'Tidak ada tindakan'}
              </Text>
              <Text style={styles.actionBody}>
                {task.status === 'assigned'
                  ? 'Tekan mulai agar warga mengetahui bahwa penanganan telah dimulai.'
                  : task.status === 'in_progress'
                    ? 'Unggah foto hasil penanganan, lalu tandai selesai setelah pekerjaan tuntas.'
                    : task.status === 'resolved'
                      ? 'Terima kasih. Dokumentasi dan riwayat tugas tersimpan untuk transparansi.'
                      : 'Status tugas ini tidak memerlukan tindakan dari petugas.'}
              </Text>

              {!!actionError && <Text style={styles.actionError}>{actionError}</Text>}

              {task.status === 'assigned' && (
                <TouchableOpacity
                  style={[styles.primaryButton, updating && styles.disabled]}
                  onPress={() => void startWork()}
                  disabled={updating}
                >
                  {updating ? <ActivityIndicator color={C.white} /> : <Text style={styles.primaryButtonText}>Mulai pekerjaan</Text>}
                </TouchableOpacity>
              )}

              {task.status === 'in_progress' && (
                <>
                  <TouchableOpacity
                    style={[styles.primaryButton, (!canResolve || updating) && styles.disabled]}
                    onPress={() => void resolveWork()}
                    disabled={!canResolve || updating}
                  >
                    {updating ? <ActivityIndicator color={C.white} /> : <Text style={styles.primaryButtonText}>Tandai selesai</Text>}
                  </TouchableOpacity>
                  {!canResolve && (
                    <Text style={styles.actionHint}>Unggah minimal satu foto hasil penanganan terlebih dahulu.</Text>
                  )}
                </>
              )}

              {task.status === 'resolved' && (
                <View style={styles.completedChip}>
                  <View style={styles.completedDot} />
                  <Text style={styles.completedText}>Selesai ditangani</Text>
                </View>
              )}
            </PetugasPanel>

            <PetugasSectionTitle title="Prioritas" hint="Hasil penilaian admin" />
            <PetugasPanel>
              {priority && priorityInfo ? (
                <>
                  <View style={styles.priorityTop}>
                    <View>
                      <Text style={styles.panelEyebrow}>TINGKAT PRIORITAS</Text>
                      <Text style={[styles.priorityLabel, { color: priorityInfo.color }]}>{priorityInfo.label}</Text>
                    </View>
                    <View style={[styles.priorityBadge, { backgroundColor: priorityInfo.background }]}>
                      <Text style={[styles.priorityBadgeText, { color: priorityInfo.color }]}>
                        {Number(priority.skor_rekomendasi).toFixed(2)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.scoreTrack}>
                    <View style={[styles.scoreFill, { width: `${scorePercent}%`, backgroundColor: priorityInfo.color }]} />
                  </View>
                  <Text style={styles.scoreCaption}>Skor {Number(priority.skor_rekomendasi).toFixed(2)} dari 5,00</Text>
                  <Text style={styles.priorityDate}>Dinilai {formatDateTime(priority.created_at)}</Text>
                </>
              ) : (
                <Text style={styles.mutedText}>Prioritas belum ditetapkan oleh admin desa.</Text>
              )}
            </PetugasPanel>
          </View>

          <View style={styles.mainColumn}>
            <PetugasSectionTitle title="Informasi kerusakan" hint="Detail laporan warga" />
            <PetugasPanel>
              <Text style={styles.panelEyebrow}>DESKRIPSI LAPORAN</Text>
              <Text style={styles.descriptionText}>{task.deskripsi}</Text>

              <View style={styles.infoGrid}>
                <View style={styles.infoCell}>
                  <Text style={styles.infoLabel}>Kategori</Text>
                  <Text style={styles.infoValue}>{categoryName(task.kategori)}</Text>
                </View>
                <View style={styles.infoCell}>
                  <Text style={styles.infoLabel}>Urgensi pelapor</Text>
                  <Text style={styles.infoValue}>{URGENCY_LABEL[task.urgensi_pelapor] ?? task.urgensi_pelapor}</Text>
                </View>
                <View style={styles.infoCellWide}>
                  <Text style={styles.infoLabel}>Patokan lokasi</Text>
                  <Text style={styles.infoValue}>{task.patokan_lokasi || 'Tidak dicantumkan'}</Text>
                </View>
              </View>

              {task.latitude != null && task.longitude != null && (
                <TouchableOpacity
                  style={styles.locationButton}
                  onPress={() => void openCoordinates()}
                  activeOpacity={0.86}
                >
                  <View style={styles.locationCopy}>
                    <Text style={styles.locationLabel}>TITIK KOORDINAT</Text>
                    <Text style={styles.locationValue}>
                      {task.latitude.toFixed(6)}, {task.longitude.toFixed(6)}
                    </Text>
                    <Text style={styles.locationHint}>Akurasi ±{Math.round(task.akurasi_gps ?? 0)} m</Text>
                  </View>
                  <Text style={styles.locationCta}>Buka Maps ›</Text>
                </TouchableOpacity>
              )}
            </PetugasPanel>

            <PetugasSectionTitle
              title="Foto dokumentasi awal"
              hint={`${initialPhotos.length} foto`}
            />
            {initialPhotos.length === 0 ? (
              <PetugasPanel>
                <Text style={styles.mutedText}>Tidak ada foto dokumentasi awal untuk laporan ini.</Text>
              </PetugasPanel>
            ) : (
              <View style={styles.photoGrid}>
                {initialPhotos.map((photo) => (
                  <PhotoTile key={photo.id} photo={photo} desktop={desktop} onOpen={setActivePhoto} />
                ))}
              </View>
            )}

            <PetugasSectionTitle
              title="Foto hasil penanganan"
              hint={`${resultPhotos.length} dari ${MAX_RESULT_PHOTOS} foto`}
            />
            {resultPhotos.length === 0 ? (
              <PetugasPanel>
                <Text style={styles.mutedText}>Belum ada foto hasil. Unggah dokumentasi setelah pekerjaan dilakukan.</Text>
              </PetugasPanel>
            ) : (
              <View style={styles.photoGrid}>
                {resultPhotos.map((photo) => (
                  <PhotoTile key={photo.id} photo={photo} desktop={desktop} onOpen={setActivePhoto} />
                ))}
              </View>
            )}

            {isActive && (
              <PetugasPanel style={styles.uploadPanel}>
                <Text style={styles.panelEyebrow}>UNGGAH DOKUMENTASI</Text>
                <Text style={styles.uploadTitle}>Foto hasil penanganan</Text>
                <Text style={styles.uploadHint}>
                  Maksimal {MAX_RESULT_PHOTOS} foto. Foto akan dikompres otomatis sebelum diunggah.
                </Text>

                <TouchableOpacity
                  style={[styles.uploadButton, (uploading || remainingResultSlots === 0) && styles.disabled]}
                  onPress={() => void pickResultPhotos()}
                  disabled={uploading || remainingResultSlots === 0}
                >
                  <Text style={styles.uploadButtonText}>
                    {remainingResultSlots === 0
                      ? 'Batas foto hasil tercapai'
                      : pickedPhotos.length > 0
                        ? `Tambah foto (${pickedPhotos.length} dipilih)`
                        : 'Pilih foto dari galeri'}
                  </Text>
                </TouchableOpacity>

                {pickedPhotos.length > 0 && (
                  <>
                    <View style={styles.pickedRow}>
                      {pickedPhotos.map((photo) => (
                        <Image key={photo.uri} source={{ uri: photo.uri }} style={styles.pickedPhoto} />
                      ))}
                    </View>
                    <TouchableOpacity
                      style={[styles.primaryButton, uploading && styles.disabled]}
                      onPress={() => void uploadResultPhotos()}
                      disabled={uploading}
                    >
                      {uploading ? <ActivityIndicator color={C.white} /> : <Text style={styles.primaryButtonText}>Unggah foto hasil</Text>}
                    </TouchableOpacity>
                  </>
                )}
              </PetugasPanel>
            )}

            <PetugasSectionTitle title="Riwayat status" hint="Jejak penanganan laporan" />
            {history.length === 0 ? (
              <PetugasPanel>
                <Text style={styles.mutedText}>Belum ada riwayat status.</Text>
              </PetugasPanel>
            ) : (
              <PetugasPanel>
                {history.map((entry, index) => (
                  <View key={entry.id} style={styles.timelineItem}>
                    <View style={styles.timelineRail}>
                      {index < history.length - 1 && <View style={styles.timelineLine} />}
                      <View style={styles.timelineDot} />
                    </View>
                    <View style={styles.timelineContent}>
                      <Text style={styles.historyStatus}>
                        {entry.status_lama ? `${statusMeta(entry.status_lama).label} → ` : ''}
                        {statusMeta(entry.status_baru).label}
                      </Text>
                      <Text style={styles.historyDate}>{formatDateTime(entry.waktu)}</Text>
                      {!!entry.catatan && <Text style={styles.historyNote}>{entry.catatan}</Text>}
                    </View>
                  </View>
                ))}
              </PetugasPanel>
            )}

            <PetugasSectionTitle title="RAB terkait" hint="Dokumen anggaran terbit" />
            <RabPanel data={rab} tone="petugas" />

            <PetugasPageFooter />
          </View>
        </View>
      </ScrollView>
      <PhotoLightbox
        visible={!!activePhoto}
        uri={activePhoto?.url}
        caption={activePhoto?.jenis === 'dokumentasi_awal' ? 'Foto dokumentasi awal' : 'Foto hasil penanganan'}
        onClose={() => setActivePhoto(null)}
      />
    </PetugasShell>
  );
}

function PhotoTile({ photo, desktop, onOpen }: { photo: PhotoPreview; desktop: boolean; onOpen: (photo: PhotoPreview) => void }) {
  const caption = photo.jenis === 'dokumentasi_awal' ? 'Dokumentasi awal' : 'Hasil penanganan';
  return (
    <View style={[styles.photoCard, desktop && styles.photoCardDesktop]}>
      {photo.url ? (
        <TouchableOpacity
          style={styles.photoButton}
          activeOpacity={0.88}
          onPress={() => onOpen(photo)}
          accessibilityRole="button"
          accessibilityLabel={`Perbesar ${caption.toLowerCase()}`}
        >
          <Image source={{ uri: photo.url }} style={styles.photo} resizeMode="cover" />
          <PhotoZoomBadge />
        </TouchableOpacity>
      ) : (
        <View style={styles.photoPlaceholder}>
          <Text style={styles.photoPlaceholderText}>Foto tidak tersedia</Text>
        </View>
      )}
      <View style={styles.photoCaptionRow}>
        <View style={styles.photoCaptionDot} />
        <Text style={styles.photoCaption}>{caption}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingBottom: 20 },

  loadingPanel: {
    flex: 1,
    minHeight: 300,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.borderSoft,
    padding: 28,
  },
  loadingText: { color: C.textMuted, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 12 },
  errorMark: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: C.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorMarkText: { color: C.danger, fontSize: 23, fontWeight: '900' },
  errorTitle: { color: C.textStrong, fontSize: 18, fontWeight: '900', marginTop: 14 },

  backButton: {
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  backButtonText: { color: C.textBody, fontSize: 12, fontWeight: '800' },

  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.successSoft,
    borderWidth: 1,
    borderColor: C.successBorder,
    borderRadius: R.md,
    padding: 11,
    marginBottom: 12,
  },
  successDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.success },
  successText: { flex: 1, color: C.success, fontSize: 12, lineHeight: 18, fontWeight: '600' },
  errorBanner: {
    backgroundColor: C.dangerSoft,
    borderWidth: 1,
    borderColor: C.dangerBorder,
    borderRadius: R.md,
    padding: 11,
    marginBottom: 12,
  },
  errorBannerText: { color: C.danger, fontSize: 12, lineHeight: 18 },

  statusHero: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: C.sidebar,
    borderRadius: R.lg,
    padding: 20,
    marginBottom: 4,
    ...PETUGAS_CARD_SHADOW,
  },
  statusDecor: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    right: -70,
    top: -110,
    backgroundColor: C.heroDecor,
  },
  statusHeroTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14 },
  statusHeroCopy: { flex: 1, minWidth: 0 },
  statusEyebrow: { color: C.heroAccent, fontSize: 10, fontWeight: '800', letterSpacing: 1.3 },
  statusValue: { color: C.white, fontSize: 24, lineHeight: 30, fontWeight: '900', letterSpacing: -0.5, marginTop: 6 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: R.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  statusBadgeDot: { width: 6, height: 6, borderRadius: 3 },
  statusBadgeText: { fontSize: 10.5, fontWeight: '800' },
  statusMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    marginTop: 16,
    paddingTop: 14,
  },
  statusMetaItem: { flex: 1, minWidth: 108 },
  statusMetaLabel: { color: C.navMuted, fontSize: 9.5, fontWeight: '800', letterSpacing: 0.9 },
  statusMetaValue: { color: C.navText, fontSize: 12, fontWeight: '700', marginTop: 4 },

  detailGrid: { flexDirection: 'column' },
  detailGridDesktop: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 20 },
  mainColumn: { flex: 1, minWidth: 0 },
  sideColumn: { width: '100%' },
  sideColumnDesktop: { width: 340 },
  actionPanel: { borderColor: C.primaryLine, backgroundColor: C.surface },
  panelEyebrow: { color: C.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  actionTitle: { color: C.textStrong, fontSize: 17, fontWeight: '900', marginTop: 7 },
  actionBody: { color: C.textBody, fontSize: 12.5, lineHeight: 19, marginTop: 6 },

  primaryButton: {
    minHeight: 46,
    borderRadius: R.pill,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    marginTop: 14,
  },
  primaryButtonText: { color: C.white, fontSize: 12.5, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  actionError: { color: C.danger, fontSize: 12, lineHeight: 18, marginTop: 10 },
  actionHint: { color: C.textMuted, fontSize: 12, lineHeight: 18, marginTop: 9 },
  completedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
    borderRadius: R.pill,
    backgroundColor: C.successSoft,
    paddingHorizontal: 11,
    paddingVertical: 7,
    marginTop: 14,
  },
  completedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.success },
  completedText: { color: C.success, fontSize: 11, fontWeight: '800' },

  priorityTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  priorityLabel: { fontSize: 20, fontWeight: '900', marginTop: 6 },
  priorityBadge: { borderRadius: R.md, paddingHorizontal: 10, paddingVertical: 6 },
  priorityBadgeText: { fontSize: 11, fontWeight: '900' },
  scoreTrack: { height: 7, borderRadius: 4, backgroundColor: C.surfaceSoft, overflow: 'hidden', marginTop: 14 },
  scoreFill: { height: '100%', borderRadius: 4 },
  scoreCaption: { color: C.textMuted, fontSize: 11, marginTop: 7 },
  priorityDate: { color: C.textMuted, fontSize: 11, marginTop: 4 },

  descriptionText: { color: C.textBody, fontSize: 13.5, lineHeight: 21, marginTop: 8 },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: C.borderSoft,
  },
  infoCell: {
    flex: 1,
    minWidth: 150,
    paddingVertical: 2,
    paddingRight: 8,
  },
  infoCellWide: {
    width: '100%',
    paddingVertical: 4,
  },
  infoLabel: { color: C.textMuted, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' },
  infoValue: { color: C.textStrong, fontSize: 12.5, fontWeight: '700', lineHeight: 18, marginTop: 5 },

  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: R.md,
    backgroundColor: C.primarySoft,
    borderWidth: 1,
    borderColor: C.primaryLine,
    padding: 14,
    marginTop: 14,
  },
  locationCopy: { flex: 1, minWidth: 0 },
  locationLabel: { color: C.primaryDark, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  locationValue: { color: C.primaryDark, fontSize: 12.5, fontWeight: '800', marginTop: 4 },
  locationHint: { color: C.textBody, fontSize: 11, marginTop: 3 },
  locationCta: { color: C.primaryDark, fontSize: 12, fontWeight: '800' },

  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  photoCard: {
    flexBasis: '48%',
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.borderSoft,
    overflow: 'hidden',
    ...PETUGAS_SOFT_SHADOW,
  },
  photoCardDesktop: { flexBasis: '31%' },
  photoButton: { position: 'relative' },
  photo: { width: '100%', aspectRatio: 1.25 },
  photoPlaceholder: {
    width: '100%',
    aspectRatio: 1.25,
    backgroundColor: C.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  photoPlaceholderText: { color: C.textMuted, fontSize: 11, textAlign: 'center' },
  photoCaptionRow: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 9 },
  photoCaptionDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.accent },
  photoCaption: { flex: 1, minWidth: 0, color: C.textBody, fontSize: 10.5, fontWeight: '700' },

  uploadPanel: { marginTop: 10, borderStyle: 'dashed', borderColor: C.primaryLine },
  uploadTitle: { color: C.textStrong, fontSize: 14, fontWeight: '900', marginTop: 5 },
  uploadHint: { color: C.textMuted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  uploadButton: {
    minHeight: 44,
    borderRadius: R.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.primaryLine,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    marginTop: 12,
  },
  uploadButtonText: { color: C.primaryDark, fontSize: 12, fontWeight: '800' },
  pickedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pickedPhoto: { width: 62, height: 62, borderRadius: R.sm, borderWidth: 1, borderColor: C.border },

  timelineItem: { flexDirection: 'row', gap: 10 },
  timelineRail: { width: 14, alignItems: 'center' },
  timelineLine: { position: 'absolute', top: 12, bottom: -8, width: 2, backgroundColor: C.border },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: C.primary,
    borderWidth: 2,
    borderColor: C.white,
    marginTop: 3,
  },
  timelineContent: { flex: 1, minWidth: 0, paddingBottom: 16 },
  historyStatus: { color: C.textStrong, fontSize: 12, fontWeight: '800' },
  historyDate: { color: C.textMuted, fontSize: 11, marginTop: 3 },
  historyNote: { color: C.textBody, fontSize: 12, lineHeight: 18, marginTop: 5 },

  mutedText: { color: C.textMuted, fontSize: 12, lineHeight: 19 },
});
