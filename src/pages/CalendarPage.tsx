import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { Course, Task } from '../types/domain';
import { getCourseColorHex } from '../core/courseColors';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../core/motion';
import {
  HARI_NAMES_SHORT,
  addDaysToDateKey,
  formatAppTime,
  formatDateKeyLong,
  getMonthCalendarGrid,
  getMonthLabel,
  getWeekCalendarDates,
  isCourseScheduledOnDateKey,
  isTaskOverdue,
  toAppDateParts
} from '../core/appDate';
import { useApp } from '../context/AppContext';
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from '../components/Icons';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';

interface CalendarPageProps {
  onOpenCreateTask: (opts?: { courseId?: string | null; dateKey?: string | null }) => void;
  onOpenTaskDetail: (task: Task) => void;
}

export function CalendarPage({ onOpenCreateTask, onOpenTaskDetail }: CalendarPageProps) {
  const shouldReduceMotion = useReducedMotion();
  const {
    activeSemester,
    courses,
    schedules,
    activeTasks,
    dataLoading,
    dataError,
    refreshData,
    isDark
  } = useApp();

  const initialParts = toAppDateParts(new Date());
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [cursorYear, setCursorYear] = useState(initialParts.year);
  const [cursorMonthZero, setCursorMonthZero] = useState(initialParts.month - 1);
  const [selectedDateKey, setSelectedDateKey] = useState(initialParts.dateKey);

  const todayKey = initialParts.dateKey;

  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) map.set(c.id, c);
    return map;
  }, [courses]);

  const activeCourseIds = useMemo(() => {
    return new Set(
      courses
        .filter((c) => !activeSemester || c.semesterId === activeSemester.id)
        .map((c) => c.id)
    );
  }, [courses, activeSemester]);

  const tasksByDateKey = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of activeTasks) {
      const dateKey = toAppDateParts(t.deadline).dateKey;
      const list = map.get(dateKey) ?? [];
      list.push(t);
      map.set(dateKey, list);
    }
    return map;
  }, [activeTasks]);

  const cells = useMemo(() => {
    if (viewMode === 'month') {
      return getMonthCalendarGrid(cursorYear, cursorMonthZero);
    }
    return getWeekCalendarDates(selectedDateKey);
  }, [viewMode, cursorYear, cursorMonthZero, selectedDateKey]);

  function handlePrev() {
    if (viewMode === 'month') {
      const nextMonth = cursorMonthZero - 1;
      if (nextMonth < 0) {
        setCursorMonthZero(11);
        setCursorYear((y) => y - 1);
      } else {
        setCursorMonthZero(nextMonth);
      }
    } else {
      const shifted = addDaysToDateKey(selectedDateKey, -7);
      setSelectedDateKey(shifted);
      const [y, m] = shifted.split('-').map(Number);
      setCursorYear(y);
      setCursorMonthZero(m - 1);
    }
  }

  function handleNext() {
    if (viewMode === 'month') {
      const nextMonth = cursorMonthZero + 1;
      if (nextMonth > 11) {
        setCursorMonthZero(0);
        setCursorYear((y) => y + 1);
      } else {
        setCursorMonthZero(nextMonth);
      }
    } else {
      const shifted = addDaysToDateKey(selectedDateKey, 7);
      setSelectedDateKey(shifted);
      const [y, m] = shifted.split('-').map(Number);
      setCursorYear(y);
      setCursorMonthZero(m - 1);
    }
  }

  function handleToday() {
    const [y, m] = todayKey.split('-').map(Number);
    setCursorYear(y);
    setCursorMonthZero(m - 1);
    setSelectedDateKey(todayKey);
  }

  const selectedDayTasks = (tasksByDateKey.get(selectedDateKey) ?? []).sort((a, b) =>
    a.deadline.localeCompare(b.deadline)
  );
  const selectedDayClasses = useMemo(() => {
    return schedules
      .filter((s) => {
        if (!activeCourseIds.has(s.mataKuliahId)) return false;
        return isCourseScheduledOnDateKey(s.hari, selectedDateKey, activeSemester);
      })
      .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai));
  }, [schedules, selectedDateKey, activeCourseIds, activeSemester]);

  if (dataLoading && activeTasks.length === 0) {
    return <LoadingState label="Memuat kalender..." />;
  }

  if (dataError) {
    return <ErrorState message={dataError} onRetry={() => void refreshData()} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="kumi-display text-[1.375rem] font-semibold text-[var(--text-primary)]">
            Kalender
          </h1>
          <p className="text-[0.84375rem] text-[var(--text-muted)]">
            Ketuk tanggal untuk melihat tenggat tugas dan jadwal kuliah mingguan.
          </p>
        </div>

        <div
          role="group"
          aria-label="Mode tampilan kalender"
          className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            onClick={() => setViewMode('month')}
            data-testid="calendar-mode-month"
            aria-pressed={viewMode === 'month'}
            className={`kumi-pressable min-h-[40px] rounded-full px-4 text-[0.8125rem] font-semibold cursor-pointer ${
              viewMode === 'month'
                ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Bulan
          </button>
          <button
            type="button"
            onClick={() => setViewMode('week')}
            data-testid="calendar-mode-week"
            aria-pressed={viewMode === 'week'}
            className={`kumi-pressable min-h-[40px] rounded-full px-4 text-[0.8125rem] font-semibold cursor-pointer ${
              viewMode === 'week'
                ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Minggu
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr] lg:items-start">
        <section className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="kumi-display text-[0.9375rem] font-semibold text-[var(--text-primary)]">
              {getMonthLabel(cursorYear, cursorMonthZero)}
            </h2>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToday}
                className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-[0.75rem] font-semibold cursor-pointer"
              >
                Hari ini
              </button>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Periode sebelumnya"
                className="kumi-pressable inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] cursor-pointer"
              >
                <ChevronLeftIcon size={17} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Periode berikutnya"
                className="kumi-pressable inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] cursor-pointer"
              >
                <ChevronRightIcon size={17} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[0.75rem] font-semibold text-[var(--text-muted)] mb-1.5">
            {HARI_NAMES_SHORT.map((name) => (
              <div key={name} className="py-1">
                {name}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const dayTasks = tasksByDateKey.get(cell.dateKey) ?? [];
              const dayClasses = schedules.filter((s) => {
                if (!activeCourseIds.has(s.mataKuliahId)) return false;
                return isCourseScheduledOnDateKey(s.hari, cell.dateKey, activeSemester);
              });

              const dotColors = new Set<string>();
              for (const t of dayTasks) {
                const c = t.mataKuliahId ? courseMap.get(t.mataKuliahId) : undefined;
                dotColors.add(c ? getCourseColorHex(c.warna, isDark) : 'var(--accent)');
              }
              for (const s of dayClasses) {
                const c = courseMap.get(s.mataKuliahId);
                if (c) dotColors.add(getCourseColorHex(c.warna, isDark));
              }

              const isSelected = cell.dateKey === selectedDateKey;
              const isToday = cell.dateKey === todayKey;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(cell.dateKey)}
                  data-testid={`cal-day-${cell.dateKey}`}
                  aria-label={formatDateKeyLong(cell.dateKey)}
                  aria-pressed={isSelected}
                  className={`kumi-pressable relative flex min-h-[54px] sm:min-h-[68px] flex-col items-center justify-between rounded-[14px] border p-1.5 sm:p-2 cursor-pointer ${
                    isSelected
                      ? 'border-transparent'
                      : isToday
                        ? 'border-[var(--text-primary)] bg-[var(--bg-canvas)]'
                        : 'border-transparent bg-[var(--bg-canvas)] hover:border-[var(--border-subtle)]'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="kumi-cal-selected"
                      transition={SPRING_SNAPPY}
                      className="pointer-events-none absolute inset-0 rounded-[14px] border-2 border-[var(--accent)] bg-[var(--bg-elevated)]"
                    />
                  )}
                  <span
                    className={`relative z-10 kumi-tabular inline-flex h-7 w-7 items-center justify-center rounded-full text-[0.8125rem] font-semibold ${
                      isToday
                        ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                        : cell.inCurrentMonth || viewMode === 'week'
                          ? 'text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {cell.day}
                  </span>

                  <div className="relative z-10 flex flex-wrap items-center justify-center gap-1 min-h-[12px]">
                    {Array.from(dotColors)
                      .slice(0, 4)
                      .map((color, idx) => (
                        <span
                          key={`${color}-${idx}`}
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                      ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            key={selectedDateKey}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
            className="space-y-4 rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="kumi-display text-[1.0625rem] font-semibold text-[var(--text-primary)]">
                  {formatDateKeyLong(selectedDateKey)}
                </h2>
                <p className="mt-0.5 text-[0.8125rem] text-[var(--text-muted)]">
                  {selectedDayTasks.length} tugas · {selectedDayClasses.length} jadwal kuliah
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenCreateTask({ dateKey: selectedDateKey })}
                data-testid="cal-add-task-btn"
                className="kumi-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--cta-bg)] px-4 text-[0.8125rem] font-semibold text-[var(--cta-fg)] cursor-pointer"
              >
                <PlusIcon size={16} />
                <span>Tugas</span>
              </button>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-[0.8125rem] font-semibold text-[var(--text-muted)]">
                Tugas jatuh tempo
              </h3>
              {selectedDayTasks.length === 0 ? (
                <EmptyState
                  title="Tidak ada tugas pada tanggal ini"
                  description="Tekan tombol Tugas di kanan atas jika ingin menjadwalkan deadline baru."
                />
              ) : (
                <ul className="space-y-2">
                  {selectedDayTasks.map((task) => {
                    const course = task.mataKuliahId ? courseMap.get(task.mataKuliahId) : undefined;
                    const overdue = isTaskOverdue(task);
                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          onClick={() => onOpenTaskDetail(task)}
                          className="kumi-pressable flex w-full items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3 text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              {course && (
                                <span
                                  aria-hidden="true"
                                  className="h-2.5 w-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: getCourseColorHex(course.warna, isDark) }}
                                />
                              )}
                              <p
                                className={`truncate text-[0.84375rem] font-semibold ${
                                  task.status === 'Selesai'
                                    ? 'line-through text-[var(--text-muted)]'
                                    : 'text-[var(--text-primary)]'
                                }`}
                              >
                                {task.judul}
                              </p>
                            </div>
                            <p className="mt-0.5 text-[0.75rem] text-[var(--text-muted)]">
                              {course?.nama ?? 'Umum'}
                              {task.status === 'Selesai' ? ' · Selesai' : ''}
                              {overdue ? ' (Terlambat)' : ''}
                            </p>
                          </div>
                          <span className="kumi-tabular shrink-0 text-[0.75rem] text-[var(--text-muted)]">
                            {formatAppTime(task.deadline)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
              <h3 className="text-[0.8125rem] font-semibold text-[var(--text-muted)]">
                Jadwal kuliah
              </h3>
              {selectedDayClasses.length === 0 ? (
                <p className="text-[0.8125rem] text-[var(--text-muted)]">
                  Tidak ada jadwal kuliah pada hari ini.
                </p>
              ) : (
                <ul className="space-y-2">
                  {selectedDayClasses.map((sched) => {
                    const course = courseMap.get(sched.mataKuliahId);
                    if (!course) return null;
                    return (
                      <li
                        key={sched.id}
                        className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: getCourseColorHex(course.warna, isDark) }}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-[0.84375rem] font-semibold text-[var(--text-primary)]">
                              {course.nama}
                            </p>
                            <p className="text-[0.75rem] text-[var(--text-muted)]">
                              {course.kode ? `${course.kode} · ` : ''}
                              {course.dosen || 'Dosen belum diisi'}
                            </p>
                          </div>
                        </div>
                        <span className="kumi-tabular shrink-0 text-[0.75rem] font-semibold text-[var(--text-primary)]">
                          {sched.jamMulai} - {sched.jamSelesai}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </motion.section>
        </AnimatePresence>
      </div>
    </div>
  );
}
