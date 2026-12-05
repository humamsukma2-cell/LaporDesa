import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { categoryName, describeError, formatDateTime, statusMeta } from '@/lib/laporan-ui';
import { ALL_MONTHS, FILTER_CHIP_HOVER, buildMonthOptions, matchesMonth } from '@/lib/periode';
import {
  PetugasPageFooter,
  PetugasPageHeader,
  PetugasSectionTitle,
  PetugasShell,
  PetugasStatCard,
} from '@/components/PetugasShell';
import { PETUGAS_CARD_SHADOW, PETUGAS_COLORS as C, PETUGAS_RADIUS as R } from '@/lib/petugas-theme';
import { useHeaderScroll } from '@/components/CollapsibleHeader';
import type { StatusLaporanType } from '@/types';

type TaskItem = {
  id: string;
  kode_laporan: string;
  deskripsi: string;
  status: StatusLaporanType;
  created_at: string;
  patokan_lokasi: string;
  kategori: { nama: string } | { nama: string }[] | null;
};

const ACTIVE: StatusLaporanType[] = ['assigned', 'in_progress'];

function greetingForHour(hour: number) {
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 19) return 'Selamat sore';
  return 'Selamat malam';
}

function firstName(name?: string | null) {
  const first = (name ?? '').trim().split(/\s+/)[0];
  return first || 'Petugas';
}

export default function BerandaPetugasScreen() {
  const router = useRouter();
  const onHeaderScroll = useHeaderScroll();
  const { profile } = useAuth();
  const { width } = useWindowDimensions();
  const wide = width >= 768;
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [monthFilter, setMonthFilter] = useState(ALL_MONTHS);
  const [hoveredFilter, setHoveredFilter] = useState('');

  const loadTasks = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMessage('');
    try {
      const { data, error } = await supabase
        .from('laporan')
        .select('id, kode_laporan, deskripsi, status, created_at, patokan_lokasi, kategori(nama)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setTasks((data ?? []) as unknown as TaskItem[]);
    } catch (error) {
      console.error('[PetugasBeranda] Failed to load tasks:', error);
      setErrorMessage(describeError(error));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void loadTasks(); }, [loadTasks]));

  const monthOptions = useMemo(
    () => buildMonthOptions(tasks.map((task) => task.created_at)),
    [tasks],
  );
  const monthTasks = useMemo(
    () => tasks.filter((task) => matchesMonth(task.created_at, monthFilter)),
    [monthFilter, tasks],
  );
  const activeTasks = useMemo(() => monthTasks.filter((task) => ACTIVE.includes(task.status)), [monthTasks]);
  const finishedTasks = useMemo(() => monthTasks.filter((task) => task.status === 'resolved'), [monthTasks]);
  const inProgressCount = useMemo(
    () => monthTasks.filter((task) => task.status === 'in_progress').length,
    [monthTasks]
  );

  const today = useMemo(() => {
    const now = new Date();
    const date = new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(now);
    return `${greetingForHour(now.getHours())} · ${date}`;
  }, []);

  return (
    <PetugasShell
      section="tugas"
      header={(
        <>
          <PetugasPageHeader
            eyebrow="TUGAS LAPANGAN"
            title={`Halo, ${firstName(profile?.nama)}`}
            subtitle="Berikut daftar tugas yang perlu Anda tangani hari ini. Perbarui status agar warga dapat memantau progres."
            note={today}
            accessory={(
              <View style={styles.heroBadge}>
                <View style={styles.heroBadgeDot} />
                <Text style={styles.heroBadgeText}>{activeTasks.length} aktif</Text>
              </View>
            )}
          />
          <View style={styles.monthFilterBar}>
            <View style={[styles.monthFilterInner, wide && styles.monthFilterInnerWide]}>
              <Text style={styles.monthFilterLabel}>Bulan laporan</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.monthFilterRow}
              >
                {monthOptions.map((option) => (
                  <Pressable
                    key={option.key}
                    accessibilityRole="button"
                    accessibilityLabel={option.accessibilityLabel}
                    accessibilityState={{ selected: monthFilter === option.key }}
                    style={({ pressed }) => [
                      styles.monthChip,
                      monthFilter !== option.key && hoveredFilter === `month:${option.key}` && FILTER_CHIP_HOVER,
                      monthFilter === option.key && styles.monthChipActive,
                      pressed && { opacity: 0.8 },
                    ]}
                    onHoverIn={() => setHoveredFilter(`month:${option.key}`)}
                    onHoverOut={() => setHoveredFilter('')}
                    onPress={() => setMonthFilter(option.key)}
                  >
                    <Text style={[styles.monthChipText, monthFilter === option.key && styles.monthChipTextActive]}>
                      {option.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        </>
      )}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        onScroll={onHeaderScroll}
        scrollEventThrottle={16}
        refreshControl={(
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadTasks(true)}
            tintColor={C.primary}
            colors={[C.primary]}
          />
        )}
      >
        <View style={styles.statsRow}>
          <PetugasStatCard
            label="Tugas aktif"
            value={activeTasks.length}
            caption="Perlu ditangani"
            tone="primary"
          />
          <PetugasStatCard
            label="Dikerjakan"
            value={inProgressCount}
            caption="Sedang berjalan"
            tone="accent"
          />
          <PetugasStatCard
            label="Selesai"
            value={finishedTasks.length}
            caption="Tuntas"
            tone="success"
          />
        </View>

        <PetugasSectionTitle
          title="Tugas aktif"
          hint="Tugas yang ditugaskan kepada Anda"
          action={<Text style={styles.sectionCount}>{activeTasks.length} tugas</Text>}
        />

        {loading ? (
          <View style={styles.statePanel}>
            <ActivityIndicator size="large" color={C.primary} />
            <Text style={styles.stateText}>Memuat tugas…</Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.statePanel}>
            <View style={styles.stateMarkError}>
              <Text style={styles.stateMarkErrorText}>!</Text>
            </View>
            <Text style={styles.stateTitle}>Tugas belum dapat dimuat</Text>
            <Text style={styles.stateText}>{errorMessage}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => void loadTasks()}
              accessibilityRole="button"
            >
              <Text style={styles.retryText}>Coba lagi</Text>
            </TouchableOpacity>
          </View>
        ) : activeTasks.length === 0 ? (
          <View style={styles.statePanel}>
            <View style={styles.emptyIllustration}>
              <View style={styles.emptyCircleLarge} />
              <View style={styles.emptyCircleSmall} />
              <View style={styles.emptyCheck}>
                <Text style={styles.emptyCheckText}>✓</Text>
              </View>
            </View>
            <Text style={styles.stateTitle}>Tidak ada tugas aktif</Text>
            <Text style={styles.stateText}>
              {monthFilter === ALL_MONTHS
                ? 'Tugas baru dari admin desa akan muncul di sini. Tarik ke bawah untuk memuat ulang.'
                : 'Tidak ada tugas aktif pada bulan ini. Pilih bulan lain untuk melihat tugas lainnya.'}
            </Text>
          </View>
        ) : (
          <View style={styles.taskGrid}>
            {activeTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                wide={wide}
                onPress={() => router.push({ pathname: '/(petugas)/detail/[id]', params: { id: task.id } })}
              />
            ))}
          </View>
        )}

        {!loading && !errorMessage && finishedTasks.length > 0 && (
          <>
            <PetugasSectionTitle
              title="Riwayat selesai"
              hint="Tugas yang telah Anda tuntaskan"
              action={<Text style={styles.sectionCount}>{finishedTasks.length} tugas</Text>}
            />
            <View style={styles.taskGrid}>
              {finishedTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  wide={wide}
                  onPress={() => router.push({ pathname: '/(petugas)/detail/[id]', params: { id: task.id } })}
                />
              ))}
            </View>
          </>
        )}

        <PetugasPageFooter />
      </ScrollView>
    </PetugasShell>
  );
}

function TaskCard({
  task,
  wide,
  onPress,
}: {
  task: TaskItem;
  wide: boolean;
  onPress: () => void;
}) {
  const status = statusMeta(task.status);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`Buka tugas ${task.kode_laporan || ''}`}
      style={[styles.taskCard, wide && styles.taskCardWide]}
      onPress={onPress}
      activeOpacity={0.86}
    >
      <View style={[styles.taskAccent, { backgroundColor: status.color }]} />
      <View style={styles.taskBody}>
        <View style={styles.taskTop}>
          <Text style={styles.taskCode} numberOfLines={1}>{task.kode_laporan || 'Tugas'}</Text>
          <View style={[styles.statusBadge, { backgroundColor: status.background }]}>
            <Text style={[styles.statusBadgeText, { color: status.color }]}>{status.label}</Text>
          </View>
        </View>

        <Text style={styles.taskCategory}>{categoryName(task.kategori)}</Text>
        <Text style={styles.taskDescription} numberOfLines={2}>{task.deskripsi}</Text>

        <View style={styles.locationRow}>
          <View style={styles.pin}>
            <View style={styles.pinDot} />
          </View>
          <Text style={styles.locationText} numberOfLines={1}>
            {task.patokan_lokasi || 'Lokasi tidak dicantumkan'}
          </Text>
        </View>

        <View style={styles.taskDivider} />

        <View style={styles.taskFooter}>
          <Text style={styles.taskDate}>{formatDateTime(task.created_at)}</Text>
          <View style={styles.taskCta}>
            <Text style={styles.taskCtaText}>Buka tugas</Text>
            <Text style={styles.taskCtaArrow}>›</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 8 },

  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.accentLine,
    backgroundColor: C.accentSoft,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  heroBadgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.accent },
  heroBadgeText: { color: C.accentDeep, fontSize: 11, fontWeight: '800' },

  monthFilterBar: {
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingVertical: 10,
  },
  monthFilterInner: {
    width: '100%',
    maxWidth: 1200,
    alignSelf: 'center',
    paddingHorizontal: 16,
    gap: 7,
  },
  monthFilterInnerWide: { paddingHorizontal: 32 },
  monthFilterLabel: { color: C.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  monthFilterRow: { gap: 8, alignItems: 'center', paddingRight: 4 },
  monthChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: R.pill,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    justifyContent: 'center',
  },
  monthChipActive: { backgroundColor: C.accentSoft, borderColor: C.accentLine },
  monthChipText: { color: C.textBody, fontSize: 12, fontWeight: '600' },
  monthChipTextActive: { color: C.accentDeep, fontWeight: '800' },

  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },

  sectionCount: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: '700',
    borderRadius: R.pill,
    backgroundColor: C.surfaceSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    overflow: 'hidden',
  },

  taskGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  taskCard: {
    flexBasis: '100%',
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    ...PETUGAS_CARD_SHADOW,
  },
  taskCardWide: { flexBasis: '48%' },
  taskAccent: { width: 4, borderTopLeftRadius: R.lg, borderBottomLeftRadius: R.lg },
  taskBody: { flex: 1, minWidth: 0, padding: 18 },
  taskTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  taskCode: { flex: 1, minWidth: 0, color: C.textStrong, fontSize: 12.5, fontWeight: '800' },
  statusBadge: { borderRadius: R.pill, paddingHorizontal: 9, paddingVertical: 4 },
  statusBadgeText: { fontSize: 10.5, fontWeight: '800' },
  taskCategory: {
    color: C.accentDeep,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginTop: 11,
  },
  taskDescription: { color: C.textBody, fontSize: 13, lineHeight: 19, marginTop: 5 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 11 },
  pin: {
    width: 15,
    height: 15,
    borderRadius: 5,
    backgroundColor: C.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.accent },
  locationText: { flex: 1, minWidth: 0, color: C.textMuted, fontSize: 11.5 },
  taskDivider: { height: 1, backgroundColor: C.borderSoft, marginTop: 12 },
  taskFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 10,
  },
  taskDate: { flex: 1, minWidth: 0, color: C.textMuted, fontSize: 11 },
  taskCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.primarySoft,
    borderRadius: R.pill,
    paddingLeft: 10,
    paddingRight: 7,
    paddingVertical: 5,
  },
  taskCtaText: { color: C.primaryDark, fontSize: 11, fontWeight: '800' },
  taskCtaArrow: { color: C.primaryDark, fontSize: 15, fontWeight: '800', marginTop: -1 },

  statePanel: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.borderSoft,
    padding: 28,
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    ...PETUGAS_CARD_SHADOW,
  },
  stateTitle: { color: C.textStrong, fontSize: 16, fontWeight: '900', marginTop: 12, textAlign: 'center' },
  stateText: { color: C.textMuted, fontSize: 12.5, lineHeight: 19, textAlign: 'center', marginTop: 7, maxWidth: 420 },
  stateMarkError: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: C.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateMarkErrorText: { color: C.danger, fontSize: 21, fontWeight: '900' },
  retryButton: {
    backgroundColor: C.primary,
    borderRadius: R.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 16,
  },
  retryText: { color: C.white, fontSize: 12, fontWeight: '800' },

  emptyIllustration: { width: 76, height: 62, alignItems: 'center', justifyContent: 'center' },
  emptyCircleLarge: {
    position: 'absolute',
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: C.primarySoft,
  },
  emptyCircleSmall: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    right: 0,
    top: 0,
    backgroundColor: C.accentSoft,
  },
  emptyCheck: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCheckText: { color: C.white, fontSize: 16, fontWeight: '900' },
});
