import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Linking, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { priorityMeta } from '@/lib/laporan-ui';
import { fetchPublishedRab, type RabWithVersion } from '@/lib/rab';
import { RabPanel } from '@/components/RabPanel';
import { PhotoLightbox, PhotoZoomBadge } from '@/components/PhotoLightbox';
import type { StatusLaporanType, TingkatType } from '@/types';
import { CITIZEN_CARD_SHADOW, CITIZEN_COLORS as C, CITIZEN_RADIUS } from '@/lib/masyarakat-theme';
import { useMasyarakatShell } from '@/components/MasyarakatShell';

type ReportDetail = {
  id: string;
  kode_laporan: string;
  pelapor_id: string;
  deskripsi: string;
  urgensi_pelapor: TingkatType;
  latitude: number | null;
  longitude: number | null;
  akurasi_gps: number | null;
  patokan_lokasi: string;
  status: StatusLaporanType;
  created_at: string;
  kategori: { nama: string } | { nama: string }[] | null;
};
type HistoryEntry = { id: string; status_lama: StatusLaporanType | null; status_baru: StatusLaporanType; catatan: string | null; waktu: string };
type PhotoEntry = { id: string; path: string; jenis: string };
type PhotoPreview = PhotoEntry & { url: string };
type PriorityPreview = { skor_rekomendasi: number; prioritas_akhir: TingkatType; created_at: string; catatan_override: string | null };
type InfoRequest = { id: string; permintaan: string; jawaban: string | null; created_at: string; dijawab_pada: string | null };

const STATUS: Record<StatusLaporanType, string> = {
  pending: 'Menunggu verifikasi', needs_information: 'Perlu informasi', verified: 'Terverifikasi',
  assigned: 'Ditugaskan', in_progress: 'Sedang ditangani', resolved: 'Selesai', rejected: 'Ditolak',
};
const URGENCY: Record<TingkatType, string> = { rendah: 'Rendah', sedang: 'Sedang', tinggi: 'Tinggi', sangat_tinggi: 'Sangat tinggi' };
const STATUS_TONE: Record<StatusLaporanType, { color: string; bg: string }> = {
  pending: { color: '#B7791F', bg: '#FEFCBF' },
  needs_information: { color: '#6B46C1', bg: '#E9D8FD' },
  verified: { color: '#2B6CB0', bg: '#DBEAFE' },
  assigned: { color: '#2C5282', bg: '#E0E7FF' },
  in_progress: { color: '#C05621', bg: '#FEEBC8' },
  resolved: { color: '#2F855A', bg: '#C6F6D5' },
  rejected: { color: '#C53030', bg: '#FED7D7' },
};
const PROGRESS_STAGES: { label: string; value: string }[] = [
  { label: 'Dikirim', value: 'pending' },
  { label: 'Diverifikasi', value: 'verified' },
  { label: 'Ditangani', value: 'in_progress' },
  { label: 'Selesai', value: 'resolved' },
];
const BUCKET = 'foto-laporan';

function progressIndex(status: StatusLaporanType) {
  if (status === 'pending' || status === 'needs_information') return 0;
  if (status === 'verified' || status === 'assigned') return 1;
  if (status === 'in_progress') return 2;
  if (status === 'resolved') return 3;
  return -1;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Tanggal tidak tersedia' : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export default function DetailLaporanScreen() {
  const { desktop } = useMasyarakatShell();
  const { width } = useWindowDimensions();
  const twoColumn = width >= 1200;
  const { id: rawId } = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const router = useRouter();
  const { session } = useAuth();
  const [report, setReport] = useState<ReportDetail | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [photos, setPhotos] = useState<PhotoPreview[]>([]);
  const [activePhoto, setActivePhoto] = useState<PhotoPreview | null>(null);
  const [priority, setPriority] = useState<PriorityPreview | null>(null);
  const [rab, setRab] = useState<RabWithVersion | null>(null);
  const [infoRequests, setInfoRequests] = useState<InfoRequest[]>([]);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [submittingAnswerId, setSubmittingAnswerId] = useState('');
  const [infoError, setInfoError] = useState('');
  const [infoSuccess, setInfoSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadDetail = useCallback(async (refresh = false) => {
    if (!id || !session?.user.id) {
      setErrorMessage('Laporan atau sesi pengguna tidak tersedia.');
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setErrorMessage('');
    try {
      const { data: reportData, error: reportError } = await supabase
        .from('laporan')
        .select('id, kode_laporan, pelapor_id, deskripsi, urgensi_pelapor, latitude, longitude, akurasi_gps, patokan_lokasi, status, created_at, kategori(nama)')
        .eq('id', id)
        .eq('pelapor_id', session.user.id)
        .maybeSingle();
      if (reportError) throw reportError;
      if (!reportData) {
        setErrorMessage('Laporan tidak ditemukan atau Anda tidak memiliki akses ke laporan ini.');
        setLoading(false);
        setRefreshing(false);
        return;
      }
      const { data: historyData, error: historyError } = await supabase
        .from('riwayat_status')
        .select('id, status_lama, status_baru, catatan, waktu')
        .eq('laporan_id', id)
        .order('waktu', { ascending: true });
      if (historyError) throw historyError;

      const { data: photoData, error: photoError } = await supabase
        .from('foto_laporan')
        .select('id, path, jenis')
        .eq('laporan_id', id)
        .order('uploaded_at', { ascending: true });
      if (photoError) throw photoError;

      const { data: priorityData, error: priorityError } = await supabase
        .from('penilaian_prioritas')
        .select('skor_rekomendasi, prioritas_akhir, created_at, catatan_override')
        .eq('laporan_id', id)
        .maybeSingle();
      if (priorityError) throw priorityError;

      const { data: infoData, error: infoErrorResult } = await supabase
        .from('informasi_tambahan')
        .select('id, permintaan, jawaban, created_at, dijawab_pada')
        .eq('laporan_id', id)
        .order('created_at', { ascending: true });
      if (infoErrorResult) throw infoErrorResult;

      let rabData: RabWithVersion | null = null;
      try {
        rabData = await fetchPublishedRab(id);
      } catch (rabError) {
        console.warn('[DetailLaporan] RAB unavailable:', rabError);
      }

      const photoRows = (photoData ?? []) as PhotoEntry[];
      const previews = await Promise.all(photoRows.map(async (photo) => {
        const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(photo.path, 60 * 30);
        if (error) {
          console.warn('[DetailLaporan] Could not create photo URL:', error.message);
          return { ...photo, url: '' };
        }
        return { ...photo, url: data.signedUrl };
      }));

      setReport(reportData as unknown as ReportDetail);
      setHistory((historyData ?? []) as HistoryEntry[]);
      setPhotos(previews);
      setPriority((priorityData as unknown as PriorityPreview) ?? null);
      setRab(rabData);
      setInfoRequests((infoData ?? []) as InfoRequest[]);
    } catch (error) {
      console.error('[DetailLaporan] Failed to load report detail:', error);
      setErrorMessage('Detail laporan belum dapat dimuat. Periksa koneksi internet lalu coba lagi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, session?.user.id]);

  React.useEffect(() => { void loadDetail(); }, [loadDetail]);

  async function submitAnswer(requestId: string) {
    const draft = (answerDrafts[requestId] ?? '').trim();
    if (!draft) {
      setInfoError('Jawaban wajib diisi sebelum dikirim.');
      return;
    }
    setSubmittingAnswerId(requestId);
    setInfoError('');
    setInfoSuccess('');
    try {
      const { error } = await supabase.rpc('jawab_informasi_tambahan', {
        p_permintaan_id: requestId,
        p_jawaban: draft,
      });
      if (error) throw error;
      setAnswerDrafts((current) => {
        const next = { ...current };
        delete next[requestId];
        return next;
      });
      setInfoSuccess('Jawaban berhasil dikirim. Laporan kembali menunggu verifikasi admin.');
      await loadDetail(true);
    } catch (error) {
      console.error('[DetailLaporan] Failed to answer information request:', error);
      setInfoError('Jawaban belum dapat dikirim. Periksa koneksi internet lalu coba lagi.');
    } finally {
      setSubmittingAnswerId('');
    }
  }

  async function openCoordinates() {
    if (report?.latitude == null || report.longitude == null) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${report.latitude},${report.longitude}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) await Linking.openURL(url);
      else setErrorMessage('Aplikasi untuk membuka tautan peta tidak tersedia pada perangkat ini.');
    } catch {
      setErrorMessage('Gagal membuka tautan peta. Coba lagi dari perangkat.');
    }
  }

  if (loading && !refreshing) return <View style={styles.center}><ActivityIndicator size="large" color={C.primaryStrong} /><Text style={styles.muted}>Memuat detail laporan…</Text></View>;
  if (errorMessage && !report) return <View style={styles.center}><Text style={styles.errorTitle}>Detail belum dapat ditampilkan</Text><Text style={styles.errorText}>{errorMessage}</Text><TouchableOpacity style={styles.button} onPress={() => void loadDetail()}><Text style={styles.buttonText}>Coba lagi</Text></TouchableOpacity><TouchableOpacity onPress={() => router.back()}><Text style={[styles.backLink, styles.backLinkStandalone]}>Kembali</Text></TouchableOpacity></View>;
  if (!report) return null;

  const categoryName = (Array.isArray(report.kategori) ? report.kategori[0]?.nama : report.kategori?.nama) ?? null;
  const statusTone = STATUS_TONE[report.status];

  return (
    <>
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingHorizontal: desktop ? 40 : 16 }]}
      refreshControl={(
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadDetail(true)}
          tintColor={C.primaryStrong}
          colors={[C.primaryStrong]}
        />
      )}
    >
      <View style={[styles.pageHeading, !desktop && styles.pageHeadingMobile]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Kembali" style={styles.backLinkRow} hitSlop={8} onPress={() => router.back()}>
          <Feather name="arrow-left" size={16} color={C.primaryStrong} />
          <Text style={styles.backLink}>Kembali</Text>
        </TouchableOpacity>
        <Text style={styles.reportMeta}>Portal warga / Detail Laporan</Text>
        <Text style={[styles.code, !desktop && styles.codeMobile]}>{categoryName ?? 'Detail Laporan'}</Text>
        <Text style={styles.reportMeta}>{report.kode_laporan} · {formatDate(report.created_at)}</Text>
      </View>
      {!!errorMessage && <View style={styles.inlineError}><Text style={styles.errorText}>{errorMessage}</Text></View>}

      {!twoColumn && <StatusSummary status={report.status} />}

      <View style={[styles.detailColumns, !twoColumn && styles.detailColumnsMobile]}>
        <View style={[styles.detailMainPanel, { padding: desktop ? 20 : 16 }, twoColumn && styles.detailMainPanelWide]}>
          <Text style={[styles.sectionTitle, styles.sectionTitleFirst]}>Foto & deskripsi laporan</Text>
          {photos.length === 0 ? <Text style={styles.muted}>Belum ada foto yang tercatat.</Text> : (
            <View style={styles.photoGrid}>{photos.map((photo) => (
              <TouchableOpacity
                key={photo.id}
                style={styles.photoCard}
                activeOpacity={photo.url ? 0.88 : 1}
                onPress={() => { if (photo.url) setActivePhoto(photo); }}
                disabled={!photo.url}
                accessibilityRole={photo.url ? 'button' : undefined}
                accessibilityLabel={photo.url ? `Perbesar ${photo.jenis === 'hasil_penanganan' ? 'foto hasil' : 'foto awal'}` : undefined}
              >
                {photo.url ? (
                  <>
                    <Image source={{ uri: photo.url }} style={styles.photo} resizeMode="cover" />
                    <PhotoZoomBadge />
                  </>
                ) : <View style={[styles.photo, styles.photoUnavailable]}><Text style={styles.muted}>Foto tidak dapat dimuat</Text></View>}
                <Text style={styles.photoCaption}>{photo.jenis === 'hasil_penanganan' ? 'Foto hasil' : 'Foto awal'}</Text>
              </TouchableOpacity>
            ))}</View>
          )}
          <Text style={styles.sectionTitle}>Deskripsi laporan</Text>
          <Text style={styles.body}>{report.deskripsi}</Text>
          <Text style={styles.sectionTitle}>Perkembangan laporan</Text>
          {history.length === 0 ? <Text style={styles.muted}>Riwayat status belum tersedia.</Text> : history.map((entry) => (
            <View key={entry.id} style={styles.timelineItem}><View style={styles.timelineDot} /><View style={styles.timelineContent}><View style={styles.historyStatusRow}>{!!entry.status_lama && (<><Text style={styles.historyStatus}>{STATUS[entry.status_lama]}</Text><Feather name="arrow-right" size={12} color={C.muted} /></>)}<Text style={styles.historyStatus}>{STATUS[entry.status_baru] ?? entry.status_baru}</Text></View><Text style={styles.muted}>{formatDate(entry.waktu)}</Text>{!!entry.catatan && <Text style={styles.body}>{entry.catatan}</Text>}</View></View>
          ))}
        </View>
        <View style={[styles.detailSide, twoColumn && styles.detailSideWide]}>
          {twoColumn && (
            <View style={[styles.sidePanel, { padding: 18 }]}>
              <Text style={styles.sectionTitleCompact}>Status laporan</Text>
              <Text style={[styles.statusPill, { color: statusTone.color, backgroundColor: statusTone.bg }]}>{STATUS[report.status] ?? report.status}</Text>
              {report.status === 'needs_information' && (
                <View style={styles.warningBox}>
                  <Text style={styles.warningText}>Admin meminta informasi tambahan. Lengkapi jawaban pada bagian “Permintaan informasi dari admin” di bawah.</Text>
                </View>
              )}
              <StatusProgress status={report.status} />
            </View>
          )}
          <View style={[styles.sidePanel, { padding: desktop ? 18 : 16 }]}>
            <Text style={styles.sectionTitleCompact}>Informasi laporan</Text>
            <Info label="Kategori" value={categoryName ?? 'Tidak tersedia'} />
            <Info label="Tanggal dikirim" value={formatDate(report.created_at)} />
            <Info label="Urgensi pelapor" value={URGENCY[report.urgensi_pelapor] ?? report.urgensi_pelapor} />
            <Info label="Lokasi" value={report.patokan_lokasi} />
            {report.latitude != null && report.longitude != null && (
              <>
                <TouchableOpacity style={styles.linkRow} onPress={() => void openCoordinates()}><Text style={[styles.link, styles.linkInline]}>Buka lokasi di peta</Text><Feather name="external-link" size={13} color={C.primaryStrong} /></TouchableOpacity>
                <Text style={styles.muted}>Koordinat: {report.latitude.toFixed(6)}, {report.longitude.toFixed(6)}</Text>
                {report.akurasi_gps != null && <Text style={styles.muted}>Akurasi ±{Math.round(report.akurasi_gps)} m</Text>}
              </>
            )}
          </View>
          <View style={[styles.sidePanel, { padding: desktop ? 18 : 16 }]}><Text style={styles.sectionTitleCompact}>Prioritas penanganan</Text>{priority ? <><Text style={[styles.priorityValue, { color: priorityMeta(priority.prioritas_akhir).color }]}>{priorityMeta(priority.prioritas_akhir).label}</Text><Text style={styles.body}>Skor penilaian: {Number(priority.skor_rekomendasi).toFixed(2)} dari 5,00</Text>{!!priority.catatan_override && <Text style={styles.body}>Alasan penetapan admin: {priority.catatan_override}</Text>}<Text style={styles.muted}>Dinilai {formatDate(priority.created_at)}. Keputusan akhir tetap pada pihak berwenang.</Text></> : <Text style={styles.muted}>Prioritas belum ditetapkan.</Text>}</View>
          <View style={[styles.sidePanel, { padding: desktop ? 18 : 16 }]}><Text style={styles.sectionTitleCompact}>RAB terkait</Text><RabPanel data={rab} embedded /></View>
        </View>
      </View>

      {infoRequests.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Permintaan informasi dari admin</Text>
          {!!infoError && <View style={styles.inlineError}><Text style={styles.errorText}>{infoError}</Text></View>}
          {!!infoSuccess && <View style={styles.successBox}><Text style={styles.successText}>{infoSuccess}</Text></View>}
          {infoRequests.map((request) => (
            <View key={request.id} style={styles.requestBox}>
              <Text style={styles.requestMeta}>Diminta {formatDate(request.created_at)}</Text>
              <Text style={styles.body}>{request.permintaan}</Text>
              {request.jawaban ? (
                <View style={styles.answerBox}><Text style={styles.infoLabel}>Jawaban Anda</Text><Text style={styles.body}>{request.jawaban}</Text>{!!request.dijawab_pada && <Text style={styles.muted}>Dikirim {formatDate(request.dijawab_pada)}</Text>}</View>
              ) : report.status === 'needs_information' ? (
                <View><Text style={styles.infoLabel}>Jawaban Anda (wajib)</Text><TextInput style={styles.answerInput} value={answerDrafts[request.id] ?? ''} onChangeText={(text) => setAnswerDrafts((current) => ({ ...current, [request.id]: text }))} placeholder="Tuliskan informasi yang diminta admin" multiline maxLength={1500} editable={submittingAnswerId !== request.id} /><TouchableOpacity style={[styles.answerButton, submittingAnswerId === request.id && styles.answerButtonDisabled]} onPress={() => void submitAnswer(request.id)} disabled={submittingAnswerId === request.id}>{submittingAnswerId === request.id ? <ActivityIndicator color={C.white} /> : <Text style={styles.answerButtonText}>Kirim jawaban</Text>}</TouchableOpacity></View>
              ) : <Text style={styles.muted}>Belum dijawab. Permintaan hanya dapat dijawab saat status laporan “Perlu informasi”.</Text>}
            </View>
          ))}
        </>
      )}
    </ScrollView>
    <PhotoLightbox
      visible={!!activePhoto}
      uri={activePhoto?.url}
      caption={activePhoto?.jenis === 'hasil_penanganan' ? 'Foto hasil penanganan' : 'Foto dokumentasi awal'}
      onClose={() => setActivePhoto(null)}
    />
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.body}>{value}</Text></View>;
}

/** Ringkasan status di atas konten agar warga langsung tahu posisi laporannya di mobile. */
function StatusSummary({ status }: { status: StatusLaporanType }) {
  const tone = STATUS_TONE[status];
  return (
    <View style={[styles.sidePanel, styles.summaryPanel]}>
      <Text style={styles.sectionTitleCompact}>Status laporan</Text>
      <Text style={[styles.statusPill, { color: tone.color, backgroundColor: tone.bg }]}>
        {STATUS[status] ?? status}
      </Text>
      {status === 'needs_information' && (
        <View style={styles.warningBox}>
          <Text style={styles.warningText}>
            Admin meminta informasi tambahan. Lengkapi jawaban pada bagian “Permintaan informasi dari admin” di bawah.
          </Text>
        </View>
      )}
      <StatusProgress status={status} />
    </View>
  );
}

function StatusProgress({ status }: { status: StatusLaporanType }) {
  if (status === 'rejected') {
    return (
      <View style={styles.rejectedBox}>
        <Text style={styles.rejectedText}>Laporan ditolak. Alasan penolakan dapat dilihat pada bagian perkembangan laporan.</Text>
      </View>
    );
  }
  const activeIndex = progressIndex(status);
  return (
    <View style={styles.progressRow}>
      {PROGRESS_STAGES.map((stage, index) => {
        const done = index <= activeIndex;
        return (
          <View key={stage.value} style={styles.progressItem}>
            <View style={styles.progressTrack}>
              <View style={[styles.progressLine, index === 0 && styles.progressLineHidden, index <= activeIndex && styles.progressLineDone]} />
              <View style={[styles.progressDot, done && styles.progressDotDone]}>
                {done && <Feather name="check" size={11} color={C.success} />}
              </View>
              <View style={[styles.progressLine, index === PROGRESS_STAGES.length - 1 && styles.progressLineHidden, index < activeIndex && styles.progressLineDone]} />
            </View>
            <Text style={[styles.progressLabel, done && styles.progressLabelDone]}>{stage.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  content: { paddingHorizontal: 0, paddingTop: 22, paddingBottom: 28, width: '100%', alignSelf: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, backgroundColor: C.background },
  pageHeading: { marginBottom: 18 },
  pageHeadingMobile: { marginBottom: 14 },
  code: { color: C.text, fontSize: 27, fontWeight: '800', marginTop: 8, lineHeight: 35 },
  codeMobile: { fontSize: 23, lineHeight: 30 },
  reportMeta: { color: C.muted, fontSize: 11.5, marginTop: 5 },
  detailColumns: { flexDirection: 'row', alignItems: 'flex-start', gap: 18 },
  detailColumnsMobile: { flexDirection: 'column', alignItems: 'stretch', gap: 14 },
  detailMainPanel: { alignSelf: 'stretch', minWidth: 0, borderRadius: CITIZEN_RADIUS.card, padding: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.cardBorder, ...CITIZEN_CARD_SHADOW },
  detailMainPanelWide: { flex: 1.6, alignSelf: 'flex-start' },
  detailSide: { alignSelf: 'stretch', minWidth: 0, gap: 14 },
  detailSideWide: { flex: 1, alignSelf: 'flex-start' },
  sidePanel: { borderRadius: CITIZEN_RADIUS.card, padding: 18, backgroundColor: C.surface, borderWidth: 1, borderColor: C.cardBorder, ...CITIZEN_CARD_SHADOW },
  summaryPanel: { marginBottom: 14 },
  rejectedBox: { backgroundColor: C.dangerSoft, borderWidth: 1, borderColor: C.dangerBorder, borderRadius: CITIZEN_RADIUS.inner, padding: 12, marginTop: 12 },
  rejectedText: { color: C.danger, fontSize: 12, lineHeight: 18 },
  progressRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 16 },
  progressItem: { flex: 1, alignItems: 'center', minWidth: 0 },
  progressTrack: { flexDirection: 'row', alignItems: 'center', width: '100%' },
  progressLine: { flex: 1, height: 2, backgroundColor: C.cardBorder },
  progressLineDone: { backgroundColor: C.success },
  progressLineHidden: { backgroundColor: 'transparent' },
  progressDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.cardBorder, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  progressDotDone: { borderColor: C.success, backgroundColor: C.successSoft },
  progressLabel: { color: C.muted, fontSize: 10.5, marginTop: 6, textAlign: 'center' },
  progressLabelDone: { color: C.success, fontWeight: '700' },
  sectionTitleCompact: { color: C.text, fontWeight: '800', fontSize: 15, marginBottom: 12 },
  statusPill: { alignSelf: 'flex-start', overflow: 'hidden', color: C.roleAccentStrong, backgroundColor: C.roleAccentSoft, fontSize: 11, fontWeight: '700', paddingHorizontal: 13, paddingVertical: 7, borderRadius: CITIZEN_RADIUS.pill },
  statusBox: { backgroundColor: C.primarySoft, padding: 16, borderRadius: CITIZEN_RADIUS.inner, borderColor: C.cardBorder, borderWidth: 1 },
  statusLabel: { color: C.muted, fontSize: 13 },
  statusValue: { color: C.primaryStrong, fontWeight: '800', fontSize: 17, marginTop: 4 },
  sectionTitle: { color: C.text, fontWeight: '800', fontSize: 17, marginTop: 24, marginBottom: 10 },
  sectionTitleFirst: { marginTop: 0 },
  info: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.cardBorderSoft },
  infoLabel: { color: C.muted, fontSize: 12, marginBottom: 5 },
  body: { color: C.textBody, fontSize: 14, lineHeight: 21 },
  locationBox: { backgroundColor: C.surfaceSubtle, padding: 14, borderRadius: CITIZEN_RADIUS.inner, marginTop: 4, borderWidth: 1, borderColor: C.cardBorder },
  link: { color: C.primaryStrong, fontWeight: '700', marginTop: 9, minHeight: 36, textAlignVertical: 'center' },
  linkInline: { marginTop: 0 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 9, minHeight: 36 },
  priorityValue: { fontSize: 19, fontWeight: '800', marginVertical: 6 },
  warningBox: { backgroundColor: C.warningSoft, borderWidth: 1, borderColor: C.warningBorder, borderRadius: CITIZEN_RADIUS.inner, padding: 14, marginTop: 12 },
  warningText: { color: C.warning, fontSize: 13, lineHeight: 20 },
  requestBox: { backgroundColor: C.surface, borderRadius: CITIZEN_RADIUS.card, borderWidth: 1, borderColor: C.cardBorder, padding: 16, marginBottom: 10, ...CITIZEN_CARD_SHADOW },
  requestMeta: { color: C.muted, fontSize: 12, marginBottom: 6 },
  answerBox: { backgroundColor: C.successSoft, borderRadius: CITIZEN_RADIUS.inner, padding: 12, marginTop: 10 },
  answerInput: { backgroundColor: C.surfaceSubtle, borderWidth: 1, borderColor: C.inputBorder, borderRadius: CITIZEN_RADIUS.field, padding: 12, minHeight: 88, textAlignVertical: 'top', color: C.text, marginTop: 4 },
  answerButton: { backgroundColor: C.primaryStrong, borderRadius: CITIZEN_RADIUS.pill, minHeight: 48, justifyContent: 'center', paddingHorizontal: 18, alignItems: 'center', marginTop: 10 },
  answerButtonDisabled: { opacity: 0.6 },
  answerButtonText: { color: C.white, fontWeight: '700' },
  successBox: { backgroundColor: C.successSoft, padding: 12, borderRadius: CITIZEN_RADIUS.inner, marginBottom: 10 },
  successText: { color: C.success, lineHeight: 20 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoCard: { flexGrow: 1, flexBasis: 140, maxWidth: '100%', padding: 0, position: 'relative' },
  photo: { width: '100%', aspectRatio: 1, borderRadius: CITIZEN_RADIUS.inner },
  photoUnavailable: { alignItems: 'center', justifyContent: 'center', padding: 8, backgroundColor: C.surfaceSubtle },
  photoCaption: { color: C.muted, fontSize: 12, marginTop: 6 },
  timelineItem: { flexDirection: 'row', marginBottom: 0 },
  timelineDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: C.primaryStrong, marginTop: 17, marginRight: 11 },
  timelineContent: { flex: 1, paddingVertical: 12, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: C.cardBorderSoft },
  historyStatusRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginBottom: 5 },
  historyStatus: { color: C.text, fontWeight: '700' },
  muted: { color: C.muted, fontSize: 13, lineHeight: 20, marginTop: 6 },
  errorTitle: { color: C.text, fontSize: 18, fontWeight: '800', marginBottom: 8, textAlign: 'center' },
  errorText: { color: C.danger, textAlign: 'center', lineHeight: 21 },
  button: { backgroundColor: C.primaryStrong, minHeight: 46, justifyContent: 'center', paddingHorizontal: 20, borderRadius: 999, marginTop: 16 },
  buttonText: { color: C.white, fontWeight: '700', textAlign: 'center' },
  backLink: { color: C.primaryStrong, fontWeight: '700', fontSize: 14, lineHeight: 20 },
  backLinkStandalone: { marginTop: 16, minHeight: 40, textAlignVertical: 'center' },
  backLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 16, minHeight: 40, paddingVertical: 8 },
  inlineError: { backgroundColor: C.dangerSoft, padding: 12, borderRadius: 14, marginBottom: 12 },
});
