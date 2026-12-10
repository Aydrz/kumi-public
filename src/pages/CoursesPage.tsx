import { useMemo, useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { ClassSchedule, Course, CourseInput, Task } from '../types/domain';
import { getCourseColorHex } from '../core/courseColors';
import { staggerContainer, staggerItem } from '../core/motion';
import {
  getAppTimezoneLabel,
  getDayName,
  getDefaultSemesterDateRange
} from '../core/appDate';
import { useApp } from '../context/AppContext';
import { CourseFormSheet } from '../components/CourseFormSheet';
import { ChevronLeftIcon, EditIcon, PlusIcon, TrashIcon } from '../components/Icons';
import { KumiSelect } from '../components/KumiSelect';
import { ModalSheet } from '../components/ModalSheet';
import { PillBridgeButton } from '../components/PillBridgeButton';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { TaskCard } from '../components/TaskCard';

const EMPTY_SCHEDULES: ClassSchedule[] = [];

interface CoursesPageProps {
  onOpenCreateTask: (opts?: { courseId?: string | null; dateKey?: string | null }) => void;
  onOpenTaskDetail: (task: Task) => void;
}

export function CoursesPage({ onOpenCreateTask, onOpenTaskDetail }: CoursesPageProps) {
  const shouldReduceMotion = useReducedMotion();
  const {
    semesters,
    activeSemester,
    courses,
    schedules,
    activeTasks,
    subtasks,
    dataLoading,
    dataError,
    refreshData,
    isDark,
    createSemester,
    setActiveSemesterById,
    createCourse,
    updateCourse,
    deleteCourse,
    toggleTaskDone,
    softDeleteTask,
    getDisplayName
  } = useApp();

  const [selectedSemesterId, setSelectedSemesterId] = useState<string>('');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [courseFormOpen, setCourseFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [semesterModalOpen, setSemesterModalOpen] = useState(false);
  const [confirmDeleteCourse, setConfirmDeleteCourse] = useState<Course | null>(null);

  const defaultRange = useMemo(() => getDefaultSemesterDateRange(), []);
  const tzLabel = getAppTimezoneLabel();
  const [semNama, setSemNama] = useState('');
  const [semMulai, setSemMulai] = useState(defaultRange.mulai);
  const [semSelesai, setSemSelesai] = useState(defaultRange.selesai);
  const [semAktif, setSemAktif] = useState(true);
  const [semError, setSemError] = useState('');

  const effectiveSemesterId = selectedSemesterId || activeSemester?.id || semesters[0]?.id || '';
  const viewedSemester = semesters.find((s) => s.id === effectiveSemesterId) ?? activeSemester;

  const schedulesByCourse = useMemo(() => {
    const map = new Map<string, typeof schedules>();
    for (const s of schedules) {
      const list = map.get(s.mataKuliahId) ?? [];
      list.push(s);
      map.set(s.mataKuliahId, list);
    }
    return map;
  }, [schedules]);

  const visibleCourses = useMemo(() => {
    const list = courses.filter((c) => c.semesterId === effectiveSemesterId);
    return [...list].sort((a, b) => {
      const codeCmp = (a.kode || '').localeCompare(b.kode || '');
      if (codeCmp !== 0) return codeCmp;
      const aFirst = schedulesByCourse.get(a.id)?.[0];
      const bFirst = schedulesByCourse.get(b.id)?.[0];
      if (aFirst && bFirst) {
        if (aFirst.hari !== bFirst.hari) return aFirst.hari - bFirst.hari;
        return aFirst.jamMulai.localeCompare(bFirst.jamMulai);
      }
      return a.nama.localeCompare(b.nama);
    });
  }, [courses, effectiveSemesterId, schedulesByCourse]);

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) ?? null;

  const subtasksByTask = useMemo(() => {
    const map = new Map<string, typeof subtasks>();
    for (const s of subtasks) {
      const list = map.get(s.tugasId) ?? [];
      list.push(s);
      map.set(s.tugasId, list);
    }
    return map;
  }, [subtasks]);

  async function handleSaveCourse(input: CourseInput) {
    if (editingCourse) {
      await updateCourse(editingCourse.id, input);
    } else {
      await createCourse(input);
    }
  }

  async function handleCreateSemester(e: FormEvent) {
    e.preventDefault();
    if (!semNama.trim()) {
      setSemError('Nama semester wajib diisi.');
      return;
    }
    if (semSelesai < semMulai) {
      setSemError('Tanggal selesai harus setelah tanggal mulai.');
      return;
    }
    setSemError('');
    await createSemester({
      nama: semNama.trim(),
      mulai: semMulai,
      selesai: semSelesai,
      aktif: semAktif
    });
    setSemesterModalOpen(false);
    setSemNama('');
  }

  if (dataLoading && courses.length === 0) {
    return <LoadingState label="Memuat mata kuliah..." />;
  }

  if (dataError) {
    return <ErrorState message={dataError} onRetry={() => void refreshData()} />;
  }

  // Course Detail View
  if (selectedCourse) {
    const courseSchedules = schedulesByCourse.get(selectedCourse.id) ?? [];
    const courseTasks = activeTasks
      .filter((t) => t.mataKuliahId === selectedCourse.id)
      .sort((a, b) => a.deadline.localeCompare(b.deadline));

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedCourseId(null)}
            className="kumi-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[0.84375rem] font-semibold cursor-pointer"
          >
            <ChevronLeftIcon size={17} />
            <span>Semua mata kuliah</span>
          </button>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingCourse(selectedCourse);
                setCourseFormOpen(true);
              }}
              className="kumi-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[0.84375rem] font-semibold cursor-pointer"
            >
              <EditIcon size={16} />
              <span>Ubah</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteCourse(selectedCourse)}
              className="kumi-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[0.84375rem] font-semibold text-[var(--danger)] cursor-pointer"
            >
              <TrashIcon size={16} />
              <span>Hapus</span>
            </button>
          </div>
        </div>

        <section className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: getCourseColorHex(selectedCourse.warna, isDark) }}
                />
                <span className="text-[0.8125rem] font-semibold text-[var(--text-muted)]">
                  {selectedCourse.kode || 'Tanpa kode'}
                </span>
              </div>
              <h1 className="mt-1 kumi-display text-[1.375rem] font-semibold text-[var(--text-primary)]">
                {selectedCourse.nama}
              </h1>
              <p className="mt-1 text-[0.84375rem] text-[var(--text-muted)]">
                Dosen: {selectedCourse.dosen || 'Belum diisi'}
              </p>
            </div>

            <PillBridgeButton
              label="Tambah tugas"
              onClick={() => onOpenCreateTask({ courseId: selectedCourse.id })}
            />
          </div>

          <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
            <h2 className="text-[0.8125rem] font-semibold text-[var(--text-muted)]">
              Jadwal kuliah
            </h2>
            {courseSchedules.length === 0 ? (
              <p className="mt-1.5 text-[0.84375rem] text-[var(--text-muted)]">
                Belum ada sesi kuliah terjadwal.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {courseSchedules.map((sched) => (
                  <span
                    key={sched.id}
                    className="kumi-tabular rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-[0.8125rem] font-semibold text-[var(--text-primary)]"
                  >
                    {getDayName(sched.hari)} · {sched.jamMulai} - {sched.jamSelesai} {tzLabel}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="kumi-display text-[1.0625rem] font-semibold text-[var(--text-primary)]">
            Tugas mata kuliah ini ({courseTasks.length})
          </h2>

          {courseTasks.length === 0 ? (
            <EmptyState
              title="Belum ada tugas untuk mata kuliah ini"
              description="Tambahkan tugas baru agar deadline dan pengingat ikut tercatat di sini."
              actionLabel="Tambah tugas"
              onAction={() => onOpenCreateTask({ courseId: selectedCourse.id })}
            />
          ) : (
            <div className="space-y-2.5">
              {courseTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  course={selectedCourse}
                  subtasks={subtasksByTask.get(task.id) ?? []}
                  creatorName={getDisplayName(task.dibuatOleh)}
                  isDark={isDark}
                  onToggleDone={(t) => void toggleTaskDone(t)}
                  onOpenDetail={onOpenTaskDetail}
                  onRequestDelete={(t) => void softDeleteTask(t)}
                />
              ))}
            </div>
          )}
        </section>

        <CourseFormSheet
          open={courseFormOpen}
          onClose={() => setCourseFormOpen(false)}
          semesterId={selectedCourse.semesterId}
          isDark={isDark}
          initialCourse={editingCourse}
          initialSchedules={editingCourse ? schedulesByCourse.get(editingCourse.id) ?? EMPTY_SCHEDULES : EMPTY_SCHEDULES}
          onSubmit={handleSaveCourse}
        />

        <ModalSheet
          open={Boolean(confirmDeleteCourse)}
          onClose={() => setConfirmDeleteCourse(null)}
          title="Hapus mata kuliah?"
          maxWidthClass="max-w-md"
        >
          <p className="text-[0.84375rem] text-[var(--text-muted)]">
            Mata kuliah <span className="font-semibold text-[var(--text-primary)]">{confirmDeleteCourse?.nama}</span>{' '}
            dan jadwalnya akan dihapus. Tugas yang sudah ada tetap tersimpan sebagai tugas umum.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteCourse(null)}
              className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDeleteCourse) {
                  void deleteCourse(confirmDeleteCourse.id);
                  setConfirmDeleteCourse(null);
                  setSelectedCourseId(null);
                }
              }}
              className="kumi-pressable min-h-[44px] rounded-full bg-[var(--danger)] px-5 py-2 text-[0.84375rem] font-semibold text-white cursor-pointer"
            >
              Hapus
            </button>
          </div>
        </ModalSheet>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="kumi-display text-[1.375rem] font-semibold text-[var(--text-primary)]">
            Mata Kuliah
          </h1>
          <p className="text-[0.84375rem] text-[var(--text-muted)]">
            Kelola semester aktif, jadwal kuliah, dan arsip semester lama.
          </p>
        </div>

        <PillBridgeButton
          label="Tambah kuliah"
          onClick={() => {
            setEditingCourse(null);
            setCourseFormOpen(true);
          }}
          data-testid="add-course-btn"
        />
      </div>

      {/* Semester Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="semester-select" className="text-[0.8125rem] font-semibold">
            Semester:
          </label>
          <KumiSelect
            id="semester-select"
            data-testid="semester-select"
            ariaLabel="Pilih semester"
            value={effectiveSemesterId}
            onChange={setSelectedSemesterId}
            className="min-w-[230px]"
            options={semesters.map((sem) => ({
              value: sem.id,
              label: sem.nama,
              badge: sem.aktif ? 'Aktif' : 'Arsip'
            }))}
          />

          {viewedSemester && !viewedSemester.aktif && (
            <button
              type="button"
              onClick={() => void setActiveSemesterById(viewedSemester.id)}
              className="kumi-pressable min-h-[44px] rounded-full border border-[var(--accent)] px-4 text-[0.8125rem] font-semibold text-[var(--accent)] cursor-pointer"
            >
              Jadikan semester aktif
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSemesterModalOpen(true)}
          className="kumi-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-[0.8125rem] font-semibold cursor-pointer"
        >
          <PlusIcon size={16} />
          <span>Semester baru</span>
        </button>
      </section>

      {visibleCourses.length === 0 ? (
        <EmptyState
          title="Belum ada mata kuliah di semester ini"
          description="Tambahkan mata kuliah beserta jadwal kuliahnya untuk mulai mengelompokkan tugas."
          actionLabel="Tambah mata kuliah"
          onAction={() => {
            setEditingCourse(null);
            setCourseFormOpen(true);
          }}
        />
      ) : (
        <motion.div
          variants={shouldReduceMotion ? undefined : staggerContainer}
          initial={shouldReduceMotion ? false : 'hidden'}
          animate="show"
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {visibleCourses.map((course) => {
            const schedList = schedulesByCourse.get(course.id) ?? [];
            const activeCount = activeTasks.filter(
              (t) => t.mataKuliahId === course.id && t.status !== 'Selesai'
            ).length;

            return (
              <motion.button
                key={course.id}
                variants={shouldReduceMotion ? undefined : staggerItem}
                type="button"
                onClick={() => setSelectedCourseId(course.id)}
                data-testid={`course-card-${course.id}`}
                className="kumi-pressable kumi-card-hover flex flex-col justify-between rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left hover:border-[var(--border-control)] cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[0.75rem] font-semibold text-[var(--text-muted)]">
                      <span
                        aria-hidden="true"
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: getCourseColorHex(course.warna, isDark) }}
                      />
                      <span>{course.kode || 'Umum'}</span>
                    </span>
                    <span className="kumi-tabular text-[0.75rem] text-[var(--text-muted)]">
                      {activeCount} tugas aktif
                    </span>
                  </div>

                  <h2 className="mt-2 kumi-display text-[1.0625rem] font-semibold text-[var(--text-primary)]">
                    {course.nama}
                  </h2>

                  <p className="mt-1 text-[0.8125rem] text-[var(--text-muted)]">
                    {course.dosen || 'Dosen belum diisi'}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-3">
                  {schedList.length === 0 ? (
                    <span className="text-[0.75rem] text-[var(--text-muted)]">
                      Belum ada jadwal kuliah
                    </span>
                  ) : (
                    schedList.map((s) => (
                      <span
                        key={s.id}
                        className="kumi-tabular rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-[0.75rem] font-semibold text-[var(--text-primary)]"
                      >
                        {getDayName(s.hari)} · {s.jamMulai}-{s.jamSelesai}
                      </span>
                    ))
                  )}
                </div>
              </motion.button>
            );
          })}
        </motion.div>
      )}

      <CourseFormSheet
        open={courseFormOpen}
        onClose={() => setCourseFormOpen(false)}
        semesterId={effectiveSemesterId}
        isDark={isDark}
        initialCourse={editingCourse}
        initialSchedules={editingCourse ? schedulesByCourse.get(editingCourse.id) ?? EMPTY_SCHEDULES : EMPTY_SCHEDULES}
        onSubmit={handleSaveCourse}
      />

      <ModalSheet
        open={semesterModalOpen}
        onClose={() => setSemesterModalOpen(false)}
        title="Tambah Semester Baru"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateSemester} className="space-y-4">
          {semError && (
            <div
              role="alert"
              className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-bg)] px-4 py-2.5 text-[0.8125rem] font-semibold text-[var(--danger)]"
            >
              {semError}
            </div>
          )}

          <div>
            <label htmlFor="sem-nama" className="block text-[0.8125rem] font-semibold">
              Nama semester
            </label>
            <input
              id="sem-nama"
              type="text"
              value={semNama}
              onChange={(e) => setSemNama(e.target.value)}
              placeholder="Contoh: Semester Genap 2026/2027"
              className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[0.84375rem] text-[var(--text-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sem-mulai" className="block text-[0.8125rem] font-semibold">
                Tanggal mulai
              </label>
              <input
                id="sem-mulai"
                type="date"
                value={semMulai}
                onChange={(e) => setSemMulai(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 py-2 text-[0.84375rem] text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label htmlFor="sem-selesai" className="block text-[0.8125rem] font-semibold">
                Tanggal selesai
              </label>
              <input
                id="sem-selesai"
                type="date"
                value={semSelesai}
                onChange={(e) => setSemSelesai(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 py-2 text-[0.84375rem] text-[var(--text-primary)]"
              />
            </div>
          </div>

          <label className="flex min-h-[44px] items-center gap-2.5 text-[0.84375rem] cursor-pointer">
            <input
              type="checkbox"
              checked={semAktif}
              onChange={(e) => setSemAktif(e.target.checked)}
              className="h-4 w-4"
            />
            <span>Langsung jadikan semester aktif (semester sebelumnya diarsipkan)</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSemesterModalOpen(false)}
              className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="kumi-pressable min-h-[44px] rounded-full bg-[var(--cta-bg)] px-6 py-2 text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer"
            >
              Simpan
            </button>
          </div>
        </form>
      </ModalSheet>
    </div>
  );
}
