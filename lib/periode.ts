/**
 * Helper filter periode berbasis bulan lokal perangkat.
 *
 * Nilai `created_at` dari Supabase berupa ISO/UTC, sedangkan pengguna melihat
 * tanggal dalam zona waktu lokal. Karena itu pengelompokan bulan juga memakai
 * tanggal lokal agar label dan isi daftar tetap konsisten.
 */

export const ALL_MONTHS = 'all';

/** Hover netral yang sama untuk chip filter di ketiga peran. */
export const FILTER_CHIP_HOVER = {
  backgroundColor: '#F7F1E8',
  borderColor: '#E8DCCD',
} as const;

export type MonthOption = {
  key: string;
  label: string;
  accessibilityLabel: string;
};

const SHORT_MONTH_FORMAT = new Intl.DateTimeFormat('id-ID', {
  month: 'short',
  year: 'numeric',
});

const LONG_MONTH_FORMAT = new Intl.DateTimeFormat('id-ID', {
  month: 'long',
  year: 'numeric',
});

export function monthKeyFromDate(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function matchesMonth(
  value: string | Date | null | undefined,
  monthKey: string,
): boolean {
  if (monthKey === ALL_MONTHS) return true;
  return monthKeyFromDate(value) === monthKey;
}

export function buildMonthOptions(
  values: Array<string | Date | null | undefined>,
): MonthOption[] {
  const seen = new Set<string>();
  const months: MonthOption[] = [];

  for (const value of values) {
    const key = monthKeyFromDate(value);
    if (!key || seen.has(key)) continue;

    const date = value instanceof Date ? value : new Date(value as string);
    if (Number.isNaN(date.getTime())) continue;

    seen.add(key);
    months.push({
      key,
      label: SHORT_MONTH_FORMAT.format(date),
      accessibilityLabel: LONG_MONTH_FORMAT.format(date),
    });
  }

  months.sort((a, b) => b.key.localeCompare(a.key));

  return [
    {
      key: ALL_MONTHS,
      label: 'Semua Bulan',
      accessibilityLabel: 'Semua bulan',
    },
    ...months,
  ];
}
