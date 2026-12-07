import { Platform } from 'react-native';
import { File as ExpoFile } from 'expo-file-system';

export type LocalFileSource = {
  uri: string;
  /** File/Blob asli dari picker web, agar tidak bergantung pada blob URL. */
  file?: Blob | null;
};

/**
 * Membaca file lokal menjadi body yang bisa diunggah ke Supabase Storage.
 *
 * Di web, blob URL bisa dibaca lewat fetch. Di Android/iOS, fetch(file://...)
 * tidak reliable, jadi file dibaca lewat expo-file-system.
 */
export async function readLocalFileForUpload(
  source: LocalFileSource,
  label = 'File'
): Promise<Blob | ArrayBuffer> {
  if (source.file) {
    if (source.file.size === 0) throw new Error(`${label} kosong.`);
    return source.file;
  }

  if (Platform.OS === 'web') {
    let response: Response;
    try {
      response = await fetch(source.uri);
    } catch {
      throw new Error(`${label} tidak dapat dibaca dari perangkat.`);
    }
    if (!response.ok) throw new Error(`${label} tidak dapat dibaca dari perangkat.`);
    const blob = await response.blob();
    if (!blob.size) throw new Error(`${label} kosong.`);
    return blob;
  }

  try {
    const file = new ExpoFile(source.uri);
    if (!file.exists) throw new Error(`${label} tidak ditemukan di perangkat.`);
    const buffer = await file.arrayBuffer();
    if (!buffer.byteLength) throw new Error(`${label} kosong.`);
    return buffer;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith(label)) throw error;
    throw new Error(`${label} tidak dapat dibaca dari perangkat.`);
  }
}

/** Ukuran file lokal tanpa harus menyimpan isi file di state. */
export async function getLocalFileSize(source: LocalFileSource, label = 'File'): Promise<number> {
  if (source.file) return source.file.size;

  if (Platform.OS === 'web') {
    const body = await readLocalFileForUpload(source, label);
    return body instanceof ArrayBuffer ? body.byteLength : body.size;
  }

  try {
    const file = new ExpoFile(source.uri);
    if (!file.exists) throw new Error(`${label} tidak ditemukan di perangkat.`);
    if (!file.size) throw new Error(`${label} kosong.`);
    return file.size;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith(label)) throw error;
    throw new Error(`${label} tidak dapat dibaca dari perangkat.`);
  }
}

export function getUploadBodySize(body: Blob | ArrayBuffer): number {
  return body instanceof ArrayBuffer ? body.byteLength : body.size;
}
