import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { ClassSchedule, Course, KumiTab } from '../types/domain';
import { getCourseColorHex } from '../core/courseColors';
import { EASE_OUT_EXPO, staggerContainer, staggerItem } from '../core/motion';
import {
  getAppTimezoneLabel,
  getDayName,
  getUpcomingClassSessions
} from '../core/appDate';
import { useApp } from '../context/AppContext';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';

interface SchedulePageProps {
  onNavigateTab: (tab: KumiTab) => void;
}

interface DayScheduleGroup {
  hari: number;
  title: string;
  items: Array<{
    schedule: ClassSchedule;
    course: Course;
  }>;
}

export function SchedulePage({ onNavigateTab }: SchedulePageProps) {
  const shouldReduceMotion = useReducedMotion();
  const {
    activeSemester,
    courses,
    schedules,
    dataLoading,
    dataError,
    refreshData,
    isDark
  } = useApp();

  const now = new Date();
  const tzLabel = getAppTimezoneLabel();

  const activeCourses = useMemo(
    () =>
      courses.filter(
        (c) => !activeSemester || c.semesterId === activeSemester.id
      ),
    [courses, activeSemester]
  );

  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of activeCourses) map.set(c.id, c);
    return map;
  }, [activeCourses]);

  const upcomingClasses = useMemo(
    () => getUpcomingClassSessions(schedules, courses, activeSemester, now),
    [schedules, courses, activeSemester, now]
  );

  const weeklyGroups = useMemo<DayScheduleGroup[]>(() => {
    const byDay = new Map<number, DayScheduleGroup['items']>();

    for (const sched of schedules) {
      const course = courseMap.get(sched.mataKuliahId);
      if (!course) continue;
      const list = byDay.get(sched.hari) ?? [];
      list.push({ schedule: sched, course });
      byDay.set(sched.hari, list);
    }

    const groups: DayScheduleGroup[] = [];
    for (let hari = 1; hari <= 7; hari += 1) {
      const items = byDay.get(hari);
      if (!items || items.length === 0) continue;
      items.sort((a, b) => a.schedule.jamMulai.localeCompare(b.schedule.jamMulai));
      groups.push({
        hari,
        title: getDayName(hari),
        items
      });
    }

    return groups;
  }, [schedules, courseMap]);

  if (dataLoading && courses.length === 0) {
    return <LoadingState label="Memuat jadwal kuliah..." />;
  }

  if (dataError) {
    return <ErrorState message={dataError} onRetry={() => void refreshData()} />;
  }

  return (
    <motion.div
      variants={shouldReduceMotion ? undefined : staggerContainer}
      initial={shouldReduceMotion ? false : 'hidden'}
      animate="show"
      className="space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="kumi-display text-[1.375rem] font-semibold text-[var(--text-primary)]">
            Jadwal Kuliah
          </h1>
          <p className="text-[0.84375rem] text-[var(--text-muted)]">
            {activeSemester?.nama ?? 'Semester aktif'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('kuliah')}
          className="kumi-pressable inline-flex min-h-[40px] items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[0.8125rem] font-semibold text-[var(--text-primary)] hover:border-[var(--border-control)] cursor-pointer"
        >
          Kelola mata kuliah
        </button>
      </div>

      {/* Upcoming classes card */}
      <motion.section
        variants={shouldReduceMotion ? undefined : staggerItem}
        aria-labelledby="heading-upcoming-classes"
        className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="heading-upcoming-classes"
              className="kumi-display text-[1rem] font-semibold text-[var(--text-primary)]"
            >
              Jadwal kuliah terdekat
            </h2>
          </div>
          {upcomingClasses[0] && (
            <span className="kumi-tabular rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-[0.75rem] font-semibold text-[var(--accent)]">
              {upcomingClasses[0].relativeLabel}
            </span>
          )}
        </div>

        {upcomingClasses.length === 0 ? (
          <p className="mt-3 text-[0.84375rem] text-[var(--text-muted)]">
            Belum ada jadwal kuliah yang akan datang pada semester aktif.
          </p>
        ) : (
          <ul className="mt-3.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {upcomingClasses.map((item, index) => {
              const { schedule: sched, course } = item;
              return (
                <motion.li
                  key={`${sched.id}-${item.dateKey}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: index * 0.04, ease: EASE_OUT_EXPO }}
                  className="kumi-card-hover flex items-start justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: getCourseColorHex(course.warna, isDark) }}
                      />
                      <p className="truncate text-[0.84375rem] font-semibold text-[var(--text-primary)]">
                        {course.nama}
                      </p>
                    </div>
                    <p className="mt-0.5 text-[0.75rem] text-[var(--text-muted)]">
                      {course.kode ? `${course.kode} · ` : ''}
                      {course.dosen || 'Dosen belum diisi'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="kumi-tabular text-[0.75rem] font-semibold text-[var(--text-primary)]">
                      {sched.jamMulai} - {sched.jamSelesai} {tzLabel}
                    </div>
                    <div className="mt-0.5 kumi-tabular text-[0.6875rem] text-[var(--text-muted)]">
                      {item.dateLabelShort}
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </ul>
        )}
      </motion.section>

      {/* Weekly schedule breakdown (Senin - Minggu) */}
      {weeklyGroups.length === 0 ? (
        <EmptyState
          title="Belum ada jadwal kuliah"
          description="Tambahkan jadwal kuliah melalui halaman Mata Kuliah."
          actionLabel="Buka Mata Kuliah"
          onAction={() => onNavigateTab('kuliah')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
          {weeklyGroups.map((group) => (
            <motion.section
              key={group.hari}
              variants={shouldReduceMotion ? undefined : staggerItem}
              className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="kumi-display text-[0.9375rem] font-semibold text-[var(--text-primary)]">
                  {group.title}
                </h2>
                <span className="kumi-tabular text-[0.75rem] text-[var(--text-muted)]">
                  {group.items.length} sesi
                </span>
              </div>

              <ul className="mt-3.5 space-y-2.5">
                {group.items.map(({ schedule: sched, course }) => (
                  <li
                    key={sched.id}
                    className="flex items-start justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: getCourseColorHex(course.warna, isDark) }}
                        />
                        <p className="truncate text-[0.84375rem] font-semibold text-[var(--text-primary)]">
                          {course.nama}
                        </p>
                      </div>
                      <p className="mt-0.5 text-[0.75rem] text-[var(--text-muted)]">
                        {course.kode ? `${course.kode} · ` : ''}
                        {course.dosen || 'Dosen belum diisi'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="kumi-tabular text-[0.75rem] font-semibold text-[var(--text-primary)]">
                        {sched.jamMulai} - {sched.jamSelesai} {tzLabel}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </motion.section>
          ))}
        </div>
      )}
    </motion.div>
  );
}
