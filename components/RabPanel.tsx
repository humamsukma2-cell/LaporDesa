import React, { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { formatDateTime } from '@/lib/laporan-ui';
import { supabase } from '@/lib/supabase';
import { CITIZEN_COLORS as C, CITIZEN_GLASS_SHADOW } from '@/lib/masyarakat-theme';
import { PETUGAS_COLORS as P } from '@/lib/petugas-theme';
import {
  formatFileSize,
  formatRupiah,
  openRabPdf,
  RAB_BUCKET,
  type RabWithVersion,
} from '@/lib/rab';

type Props = {
  data: RabWithVersion | null;
  emptyText?: string;
  /** Saat true, panel tidak menggambar kartu sendiri agar tidak bertumpuk di dalam kartu induk. */
  embedded?: boolean;
  /** Palet warna mengikuti aktor yang sedang melihat. */
  tone?: 'masyarakat' | 'petugas';
};

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('PDF tidak dapat disiapkan untuk diunduh.'));
    reader.onloadend = () => resolve(String(reader.result ?? '').split(',')[1] ?? '');
    reader.readAsDataURL(blob);
  });
}

export function RabPanel({ data, emptyText = 'RAB belum tersedia untuk laporan ini.', embedded = false, tone = 'masyarakat' }: Props) {
  const [opening, setOpening] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const petugas = tone === 'petugas';

  if (!data) return <Text style={[styles.muted, petugas && styles.mutedPetugas]}>{emptyText}</Text>;
  if (!data.version) {
    return <Text style={[styles.muted, petugas && styles.mutedPetugas]}>RAB sudah terbit, tetapi file PDF belum tersedia. Hubungi admin desa.</Text>;
  }

  const { rab, version } = data;

  async function handleOpen() {
    if (!version) return;
    setOpening(true);
    setError('');
    try {
      await openRabPdf(version.path_pdf);
    } catch (openError) {
      console.error('[RabPanel] Failed to open RAB PDF:', openError);
      setError(openError instanceof Error ? openError.message : 'PDF RAB gagal dibuka. Periksa koneksi lalu coba lagi.');
    } finally {
      setOpening(false);
    }
  }

  async function handleDownload() {
    if (!version) return;
    setDownloading(true);
    setError('');
    try {
      const { data: signed, error: signedError } = await supabase.storage.from(RAB_BUCKET).createSignedUrl(version.path_pdf, 60 * 10);
      if (signedError) throw signedError;
      const response = await fetch(signed.signedUrl);
      if (!response.ok) throw new Error('PDF RAB gagal diunduh.');
      const blob = await response.blob();
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(blob);
        const browserDocument = (globalThis as unknown as { document?: { createElement: (tag: string) => { href: string; download: string; click: () => void } } }).document;
        if (!browserDocument) throw new Error('Unduh PDF tidak didukung di lingkungan ini.');
        const anchor = browserDocument.createElement('a');
        anchor.href = url;
        anchor.download = `${rab.nomor_rab}-v${version.nomor_versi}.pdf`;
        anchor.click();
        URL.revokeObjectURL(url);
      } else {
        const base64 = await blobToBase64(blob);
        const uri = `${FileSystem.cacheDirectory}${rab.nomor_rab}-v${version.nomor_versi}.pdf`;
        await FileSystem.writeAsStringAsync(uri, base64, { encoding: 'base64' });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Unduh atau bagikan RAB' });
        } else {
          throw new Error('Fitur unduh PDF tidak tersedia pada perangkat ini.');
        }
      }
    } catch (downloadError) {
      console.error('[RabPanel] Failed to download RAB PDF:', downloadError);
      setError(downloadError instanceof Error ? downloadError.message : 'PDF RAB gagal diunduh.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <View style={[styles.card, embedded && styles.embeddedCard, petugas && styles.cardPetugas]}>
      <View style={styles.row}>
        <Text style={[styles.label, petugas && styles.labelPetugas]}>Nomor RAB</Text>
        <Text style={[styles.value, petugas && styles.valuePetugas]}>{rab.nomor_rab}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, petugas && styles.labelPetugas]}>Judul</Text>
        <Text style={[styles.value, petugas && styles.valuePetugas]}>{rab.judul}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, petugas && styles.labelPetugas]}>Total anggaran</Text>
        <Text style={[styles.total, petugas && styles.totalPetugas]}>{formatRupiah(rab.total_anggaran)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, petugas && styles.labelPetugas]}>Sumber dana</Text>
        <Text style={[styles.value, petugas && styles.valuePetugas]}>{rab.sumber_dana}</Text>
      </View>
      {!!rab.catatan && (
        <View style={styles.row}>
          <Text style={[styles.label, petugas && styles.labelPetugas]}>Catatan</Text>
          <Text style={[styles.value, petugas && styles.valuePetugas]}>{rab.catatan}</Text>
        </View>
      )}
      <View style={styles.row}>
        <Text style={[styles.label, petugas && styles.labelPetugas]}>Dokumen PDF</Text>
        <Text style={[styles.value, petugas && styles.valuePetugas]}>Versi {version.nomor_versi} · {formatFileSize(version.ukuran_file)}</Text>
      </View>
      {!!rab.published_at && (
        <View style={styles.row}>
          <Text style={[styles.label, petugas && styles.labelPetugas]}>Diterbitkan</Text>
          <Text style={[styles.value, petugas && styles.valuePetugas]}>{formatDateTime(rab.published_at)}</Text>
        </View>
      )}

      {!!error && <Text style={[styles.error, petugas && styles.errorPetugas]}>{error}</Text>}

      <TouchableOpacity
        style={[styles.button, petugas && styles.buttonPetugas, opening && styles.disabled]}
        onPress={() => void handleOpen()}
        disabled={opening}
      >
        {opening ? <ActivityIndicator color={P.white} /> : <Text style={styles.buttonText}>{error ? 'Coba buka lagi' : 'Buka PDF RAB'}</Text>}
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.downloadButton, petugas && styles.downloadButtonPetugas, downloading && styles.disabled]}
        onPress={() => void handleDownload()}
        disabled={downloading}
      >
        {downloading ? <ActivityIndicator color={petugas ? P.primaryDark : C.primaryStrong} /> : <Text style={[styles.downloadText, petugas && styles.downloadTextPetugas]}>Unduh PDF RAB</Text>}
      </TouchableOpacity>

      <Text style={[styles.note, petugas && styles.notePetugas]}>
        RAB diterbitkan untuk transparansi. Keputusan penggunaan anggaran tetap berada pada pihak berwenang.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.glass, borderRadius: 20, borderWidth: 1, borderColor: C.border, padding: 15, ...CITIZEN_GLASS_SHADOW },
  embeddedCard: { backgroundColor: 'transparent', borderWidth: 0, padding: 0, shadowOpacity: 0, shadowRadius: 0, elevation: 0 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingVertical: 7 },
  label: { color: C.muted, fontSize: 13, flexShrink: 1 },
  value: { color: C.text, fontSize: 13, fontWeight: '600', textAlign: 'right', flexShrink: 1, flex: 1 },
  total: { color: C.primaryStrong, fontSize: 16, fontWeight: '800', textAlign: 'right', flexShrink: 1 },
  button: { backgroundColor: C.primaryStrong, borderRadius: 999, minHeight: 46, justifyContent: 'center', paddingHorizontal: 16, alignItems: 'center', marginTop: 10 },
  buttonText: { color: C.white, fontWeight: '700' },
  downloadButton: { borderWidth: 1, borderColor: C.primarySoftDeep, borderRadius: 999, minHeight: 46, justifyContent: 'center', paddingHorizontal: 14, alignItems: 'center', marginTop: 8 },
  downloadText: { color: C.primaryStrong, fontWeight: '700' },
  disabled: { opacity: 0.6 },
  error: { color: C.danger, fontSize: 13, lineHeight: 19, marginTop: 6 },
  note: { color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 10 },
  muted: { color: C.muted, fontSize: 13, lineHeight: 20, marginTop: 6 },
  cardPetugas: { backgroundColor: P.surface, borderRadius: 16, borderColor: P.borderSoft, shadowColor: P.shadow, shadowOpacity: 0.08 },
  labelPetugas: { color: P.textMuted },
  valuePetugas: { color: P.textStrong },
  totalPetugas: { color: P.primaryDark },
  buttonPetugas: { backgroundColor: P.primary, borderRadius: 12 },
  downloadButtonPetugas: { borderColor: P.primaryLine, backgroundColor: P.primarySoft, borderRadius: 12 },
  downloadTextPetugas: { color: P.primaryDark },
  errorPetugas: { color: P.danger },
  notePetugas: { color: P.textMuted },
  mutedPetugas: { color: P.textMuted },
});
