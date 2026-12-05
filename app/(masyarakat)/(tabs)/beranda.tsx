import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { StatusLaporanType } from '@/types';
import { formatRupiah } from '@/lib/rab';
import { STATUS_META } from '@/lib/laporan-ui';
import { MasyarakatPageFooter, MasyarakatPageHeader, useMasyarakatShell } from '@/components/MasyarakatShell';
import { useHeaderScroll } from '@/components/CollapsibleHeader';
import { CITIZEN_CARD_SHADOW, CITIZEN_COLORS as C, CITIZEN_RADIUS } from '@/lib/masyarakat-theme';

type DashboardReport = {
  id: string;
  kode_laporan: string;
  deskripsi: string;
  status: StatusLaporanType;
  created_at: string;
  kategori: { nama: string } | { nama: string }[] | null;
};
type DashboardRab = { rab_id: string; nomor_rab: string; judul: string; total_anggaran: number | string };

const STATUS_SHORT: Record<StatusLaporanType, string> = {
  pending: 'Menunggu',
  needs_information: 'Perlu info',
  verified: 'Terverifikasi',
  assigned: 'Ditugaskan',
  in_progress: 'Diproses',
  resolved: 'Selesai',
  rejected: 'Ditolak',
};

/** Transisi halus khusus web; diabaikan pada native. */
const webButtonTransition = Platform.OS === 'web'
  ? ({ transitionProperty: 'background-color, border-color, transform', transitionDuration: '200ms' } as object)
  : {};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Tanggal tidak tersedia';
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

export default function BerandaMasyarakatScreen() {
  const router = useRouter();
  const onHeaderScroll = useHeaderScroll();
  const { profile } = useAuth();
  const { desktop } = useMasyarakatShell();
  const [reports, setReports] = useState<DashboardReport[]>([]);
  const [rabs, setRabs] = useState<DashboardRab[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [primaryHovered, setPrimaryHovered] = useState(false);
  const [emptyHovered, setEmptyHovered] = useState(false);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMessage('');
    try {
      const [reportResult, rabResult] = await Promise.all([
        supabase
          .from('laporan')
          .select('id, kode_laporan, deskripsi, status, created_at, kategori(nama)')
          .eq('pelapor_id', profile?.id ?? '')
          .order('created_at', { ascending: false }),
        supabase.rpc('daftar_rab_terbit'),
      ]);
      if (reportResult.error) throw reportResult.error;
      if (rabResult.error) throw rabResult.error;
      setReports((reportResult.data ?? []) as unknown as DashboardReport[]);
      setRabs((rabResult.data ?? []) as DashboardRab[]);
    } catch (error) {
      console.error('[BerandaMasyarakat] Failed to load dashboard:', error);
      setErrorMessage('Ringkasan belum dapat dimuat. Periksa koneksi internet lalu coba lagi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile?.id]);

  useFocusEffect(useCallback(() => { void loadDashboard(); }, [loadDashboard]));

  const activeCount = reports.filter((report) => !['resolved', 'rejected'].includes(report.status)).length;
  const resolvedCount = reports.filter((report) => report.status === 'resolved').length;
  const pendingCount = reports.filter((report) => report.status === 'pending').length;
  const rejectedCount = reports.filter((report) => report.status === 'rejected').length;
  const latestRab = rabs[0];
  const pad = desktop ? 40 : 16;
  const hasReports = reports.length > 0;

  return (
    <View style={styles.page}>
      <MasyarakatPageHeader
        eyebrow="RINGKASAN PELAYANAN WARGA"
        title="Beranda"
        subtitle={`Selamat datang, ${profile?.nama ?? 'Warga Desa'}.`}
        note="Pantau laporan dan tindak lanjut pelayanan desa."
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        onScroll={onHeaderScroll}
        scrollEventThrottle={16}
        refreshControl={(
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadDashboard(true)}
            tintColor={C.primaryStrong}
            colors={[C.primaryStrong]}
          />
        )}
      >
        {loading && !refreshing ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={C.primaryStrong} />
            <Text style={styles.muted}>Memuat ringkasan laporan…</Text>
          </View>
        ) : (
          <>
            {(!errorMessage || hasReports) && (
            <View style={[styles.metricGrid, { paddingHorizontal: pad }]}>
              <View style={styles.metricCard}>
                <View style={styles.metricTop}>
                  <Text style={styles.metricLabel}>Total Laporan</Text>
                  <View style={styles.metricIcon}><Feather name="file-text" size={18} color={C.roleAccentStrong} /></View>
                </View>
                <Text style={styles.metricValue}>{reports.length}</Text>
                <Text style={styles.metricHint}>Seluruh laporan Anda</Text>
              </View>

              <View style={styles.metricCard}>
                <View style={styles.metricTop}>
                  <Text style={styles.metricLabel}>Sedang diproses</Text>
                  <View style={styles.warningIcon}><Feather name="alert-circle" size={18} color={C.warning} /></View>
                </View>
                <Text style={styles.metricValue}>{activeCount}</Text>
                <Text style={styles.metricHint}>Masih dalam penanganan</Text>
              </View>

              <View style={styles.metricCard}>
                <View style={styles.metricTop}>
                  <Text style={styles.metricLabel}>Selesai</Text>
                  <View style={styles.successIcon}><Feather name="check-circle" size={18} color={C.success} /></View>
                </View>
                <Text style={styles.metricValue}>{resolvedCount}</Text>
                <Text style={styles.metricHint}>{hasReports ? `${((resolvedCount / reports.length) * 100).toFixed(1).replace('.', ',')}% dari seluruh laporan` : 'Belum ada laporan selesai'}</Text>
              </View>
            </View>
            )}

            {!!errorMessage && (
              <View style={[styles.errorBox, { marginHorizontal: pad }]} accessibilityRole="alert">
                <Text style={styles.errorText}>{errorMessage}</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.retryButton}
                  onPress={() => void loadDashboard()}
                >
                  <Text style={styles.retryText}>Coba lagi</Text>
                </TouchableOpacity>
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buat laporan baru"
              onHoverIn={() => setPrimaryHovered(true)}
              onHoverOut={() => setPrimaryHovered(false)}
              style={({ pressed }) => [
                styles.primaryButton,
                { marginHorizontal: pad },
                primaryHovered && styles.primaryButtonHover,
                pressed && styles.primaryButtonPressed,
                webButtonTransition,
              ]}
              onPress={() => router.push('/(masyarakat)/(tabs)/buat-laporan')}
            >
              <Feather name="plus" size={18} color={C.white} />
              <Text style={styles.primaryButtonText}>Buat laporan baru</Text>
            </Pressable>

            {(!errorMessage || hasReports) && (
            <>
            <View style={[styles.panel, { marginHorizontal: pad, padding: desktop ? 20 : 16 }]}>
              <View style={styles.panelHeader}>
                <Text style={styles.panelTitle}>Laporan Terbaru</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Lihat semua riwayat laporan"
                  style={styles.panelLinkRow}
                  onPress={() => router.push('/(masyarakat)/(tabs)/riwayat')}
                >
                  <Text style={styles.panelLink}>Lihat semua</Text>
                  <Feather name="arrow-right" size={13} color={C.primaryStrong} />
                </TouchableOpacity>
              </View>
              <Text style={styles.panelHint}>Laporan yang Anda kirim dan status penanganannya.</Text>

              {!hasReports ? (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyTitle}>Belum ada laporan</Text>
                  <Text style={styles.emptyText}>Mulai dengan membuat laporan pertama Anda agar petugas desa dapat menindaklanjuti.</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Buat laporan pertama"
                    onHoverIn={() => setEmptyHovered(true)}
                    onHoverOut={() => setEmptyHovered(false)}
                    style={({ pressed }) => [
                      styles.emptyButton,
                      emptyHovered && styles.emptyButtonHover,
                      pressed && styles.emptyButtonPressed,
                      webButtonTransition,
                    ]}
                    onPress={() => router.push('/(masyarakat)/(tabs)/buat-laporan')}
                  >
                    <Text style={styles.emptyButtonText}>Buat laporan pertama</Text>
                  </Pressable>
                </View>
              ) : (
                reports.slice(0, 4).map((report, index) => {
                  const category = Array.isArray(report.kategori) ? report.kategori[0]?.nama : report.kategori?.nama;
                  return (
                    <TouchableOpacity
                      key={report.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Buka laporan ${report.kode_laporan || 'tanpa kode'}`}
                      style={[styles.reportRow, index === 0 && styles.reportRowFirst]}
                      onPress={() => router.push({ pathname: '/(masyarakat)/detail/[id]', params: { id: report.id } })}
                    >
                      <View style={styles.reportCopy}>
                        <Text style={styles.reportMeta} numberOfLines={1}>#{report.kode_laporan || 'Laporan'} · {category ?? 'Kategori tidak tersedia'}</Text>
                        <Text style={styles.reportDescription} numberOfLines={2}>{report.deskripsi}</Text>
                        <View style={styles.reportBottomRow}>
                          <Text style={styles.reportDate}>{formatDate(report.created_at)}</Text>
                          <View style={styles.reportTrailing}>
                            <Text
                              numberOfLines={1}
                              style={[styles.statusPill, { color: STATUS_META[report.status]?.color ?? C.muted, backgroundColor: STATUS_META[report.status]?.background ?? C.surfaceSubtle }]}
                            >
                              {STATUS_SHORT[report.status] ?? report.status}
                            </Text>
                            <Feather name="chevron-right" size={15} color={C.muted} />
                          </View>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>

            <View style={[styles.panel, { marginHorizontal: pad, padding: desktop ? 20 : 16 }]}>
              <Text style={styles.panelTitle}>Status Laporan</Text>
              <Text style={styles.panelHint}>Ringkasan laporan berdasarkan tahap penanganan.</Text>
              <View style={styles.statusRows}>
                <StatusRow label="Menunggu verifikasi" value={pendingCount} tone="pending" />
                <StatusRow label="Sedang diproses" value={activeCount} tone="progress" />
                <StatusRow label="Selesai" value={resolvedCount} tone="done" />
                <StatusRow label="Ditolak" value={rejectedCount} tone="rejected" last />
              </View>
            </View>

            <View style={[styles.panel, { marginHorizontal: pad, padding: desktop ? 20 : 16 }]}>
              <View style={styles.panelHeader}>
                <Text style={styles.panelTitle}>RAB Terbaru</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Lihat semua RAB"
                  style={styles.panelLinkRow}
                  onPress={() => router.push('/(masyarakat)/(tabs)/rab')}
                >
                  <Text style={styles.panelLink}>Lihat RAB</Text>
                  <Feather name="arrow-right" size={13} color={C.primaryStrong} />
                </TouchableOpacity>
              </View>
              <Text style={styles.panelHint}>Rencana anggaran biaya yang diterbitkan untuk warga.</Text>
              {latestRab ? (
                <View style={styles.rabSummary}>
                  <Text style={styles.rabNumber}>#{latestRab.nomor_rab}</Text>
                  <Text style={styles.rabTitle}>{latestRab.judul}</Text>
                  <Text style={styles.rabAmount}>{formatRupiah(latestRab.total_anggaran)}</Text>
                </View>
              ) : (
                <Text style={styles.emptyText}>Belum ada RAB yang diterbitkan.</Text>
              )}
            </View>

            <MasyarakatPageFooter note="Angka berasal dari laporan warga Anda." />
            </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function StatusRow({
  label,
  value,
  tone,
  last,
}: {
  label: string;
  value: number;
  tone: 'pending' | 'progress' | 'done' | 'rejected';
  last?: boolean;
}) {
  const dot = { pending: C.warning, progress: C.roleAccentStrong, done: C.success, rejected: C.danger }[tone];
  return (
    <View style={[styles.statusRow, last && styles.statusRowLast]}>
      <View style={[styles.statusDot, { backgroundColor: dot }]} />
      <Text style={styles.statusLabel}>{label}</Text>
      <Text style={styles.statusValue}>{value} laporan</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: 'transparent' },
  container: { flex: 1, backgroundColor: 'transparent' },
  content: { flexGrow: 1, paddingBottom: 24, backgroundColor: 'transparent' },

  loadingBox: { alignItems: 'center', padding: 32 },
  muted: { color: C.muted, marginTop: 10, textAlign: 'center', fontSize: 12 },

  metricGrid: { paddingTop: 22, flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  metricCard: { flexGrow: 1, flexBasis: 150, minHeight: 138, backgroundColor: C.surface, padding: 16, borderRadius: CITIZEN_RADIUS.card, borderWidth: 1, borderColor: C.cardBorder, ...CITIZEN_CARD_SHADOW },
  metricTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metricLabel: { color: C.muted, fontSize: 13, fontWeight: '500' },
  metricIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: C.roleAccentSoft, justifyContent: 'center', alignItems: 'center' },
  warningIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: C.warningSoft, justifyContent: 'center', alignItems: 'center' },
  successIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: C.successSoft, justifyContent: 'center', alignItems: 'center' },
  metricValue: { color: C.text, fontSize: 32, fontWeight: '800', marginTop: 1 },
  metricHint: { color: C.muted, fontSize: 12, marginTop: 'auto', paddingTop: 12 },

  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.primaryStrong,
    marginTop: 18,
    padding: 15,
    borderRadius: CITIZEN_RADIUS.pill,
    minHeight: 50,
  },
  primaryButtonHover: { backgroundColor: C.primaryStrongHover },
  primaryButtonPressed: { backgroundColor: C.primaryStrongPressed, transform: [{ translateY: 1 }] },
  primaryButtonText: { color: C.white, fontWeight: '700', fontSize: 14 },

  errorBox: { marginTop: 16, backgroundColor: C.dangerSoft, borderWidth: 1, borderColor: C.dangerBorder, borderRadius: CITIZEN_RADIUS.inner, padding: 14 },
  errorText: { color: C.danger, fontSize: 13, lineHeight: 20 },
  retryButton: { alignSelf: 'flex-start', backgroundColor: C.danger, borderRadius: CITIZEN_RADIUS.pill, paddingHorizontal: 16, paddingVertical: 9, marginTop: 10 },
  retryText: { color: C.white, fontWeight: '700', fontSize: 12 },

  panel: { backgroundColor: C.surface, marginTop: 18, padding: 18, borderRadius: CITIZEN_RADIUS.card, borderWidth: 1, borderColor: C.cardBorder, ...CITIZEN_CARD_SHADOW },
  panelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  panelLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  panelTitle: { color: C.text, fontSize: 17, fontWeight: '800' },
  panelLink: { color: C.primaryStrong, fontSize: 12, fontWeight: '700' },
  panelHint: { color: C.muted, fontSize: 12, marginTop: 5, marginBottom: 6, lineHeight: 18 },
  emptyState: { paddingTop: 8, paddingBottom: 4 },
  emptyTitle: { color: C.text, fontSize: 15, fontWeight: '800' },
  emptyText: { color: C.muted, fontSize: 13, lineHeight: 20, marginTop: 6 },
  emptyButton: { alignSelf: 'flex-start', backgroundColor: C.primaryStrong, borderRadius: CITIZEN_RADIUS.pill, paddingHorizontal: 18, paddingVertical: 11, marginTop: 14 },
  emptyButtonHover: { backgroundColor: C.primaryStrongHover },
  emptyButtonPressed: { backgroundColor: C.primaryStrongPressed, transform: [{ translateY: 1 }] },
  emptyButtonText: { color: C.white, fontSize: 12, fontWeight: '700' },

  reportRow: { paddingVertical: 14, borderTopWidth: 1, borderTopColor: C.cardBorderSoft },
  reportRowFirst: { borderTopWidth: 0, marginTop: 6 },
  reportCopy: { minWidth: 0 },
  reportBottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 8, flexWrap: 'wrap' },
  reportMeta: { color: C.muted, fontSize: 11.5, flexShrink: 1 },
  reportDescription: { color: C.text, fontSize: 14, fontWeight: '700', marginTop: 6, lineHeight: 21 },
  reportDate: { color: C.muted, fontSize: 11.5 },
  reportTrailing: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  statusPill: { overflow: 'hidden', borderRadius: CITIZEN_RADIUS.pill, paddingHorizontal: 11, paddingVertical: 6, fontSize: 10.5, fontWeight: '700' },

  statusRows: { marginTop: 8 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderBottomWidth: 1, borderBottomColor: C.cardBorderSoft },
  statusRowLast: { borderBottomWidth: 0 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusLabel: { flex: 1, minWidth: 0, color: C.textBody, fontSize: 13, fontWeight: '600' },
  statusValue: { color: C.text, fontSize: 12, fontWeight: '800' },

  rabSummary: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.cardBorderSoft },
  rabNumber: { color: C.primaryStrong, fontSize: 11, fontWeight: '700' },
  rabTitle: { color: C.text, fontSize: 15, fontWeight: '700', marginTop: 6, lineHeight: 21 },
  rabAmount: { color: C.text, fontSize: 20, fontWeight: '800', marginTop: 8 },
});
