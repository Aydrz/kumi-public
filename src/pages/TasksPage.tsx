import { useMemo, useState, type FormEvent } from 'react';
import {
  TASK_GROUP_KEYS,
  TASK_TYPES,
  type Course,
  type Task,
  type TaskGroupKey
} from '../types/domain';
import { getCourseColorHex } from '../core/courseColors';
import { getTaskGroup } from '../core/appDate';
import { useApp } from '../context/AppContext';
import { PlusIcon, SearchIcon } from '../components/Icons';
import { KumiSelect } from '../components/KumiSelect';
import { ModalSheet } from '../components/ModalSheet';
import { PillBridgeButton } from '../components/PillBridgeButton';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { TaskCard } from '../components/TaskCard';

interface TasksPageProps {
  onOpenCreateTask: (opts?: { courseId?: string | null; dateKey?: string | null }) => void;
  onOpenTaskDetail: (task: Task) => void;
}

type SortMode = 'deadline' | 'newest';

export function TasksPage({ onOpenCreateTask, onOpenTaskDetail }: TasksPageProps) {
  const {
    courses,
    activeTasks,
    subtasks,
    dataLoading,
    dataError,
    refreshData,
    isDark,
    quickCreateTask,
    toggleTaskDone,
    softDeleteTask,
    getDisplayName
  } = useApp();

  const [quickTitle, setQuickTitle] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [filterCourse, setFilterCourse] = useState('');
  const [filterType, setFilterType] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('deadline');
  const [pendingDeleteTask, setPendingDeleteTask] = useState<Task | null>(null);

  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) map.set(c.id, c);
    return map;
  }, [courses]);

  const subtasksByTask = useMemo(() => {
    const map = new Map<string, typeof subtasks>();
    for (const s of subtasks) {
      const list = map.get(s.tugasId) ?? [];
      list.push(s);
      map.set(s.tugasId, list);
    }
    return map;
  }, [subtasks]);

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = activeTasks.filter((t) => {
      if (filterCourse && t.mataKuliahId !== filterCourse) return false;
      if (filterType && t.jenis !== filterType) return false;
      if (query) {
        const matchTitle = t.judul.toLowerCase().includes(query);
        const matchNote = t.catatan.toLowerCase().includes(query);
        if (!matchTitle && !matchNote) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortMode === 'newest') {
        return b.dibuatPada.localeCompare(a.dibuatPada);
      }
      return a.deadline.localeCompare(b.deadline);
    });
  }, [activeTasks, search, filterCourse, filterType, sortMode]);

  const groupedTasks = useMemo(() => {
    const groups = new Map<TaskGroupKey, Task[]>();
    for (const key of TASK_GROUP_KEYS) groups.set(key, []);
    const now = new Date();
    for (const task of filteredTasks) {
      const groupKey = getTaskGroup(task, now);
      groups.get(groupKey)?.push(task);
    }
    return groups;
  }, [filteredTasks]);

  const hasFilters = Boolean(search || filterCourse || filterType);

  function resetFilters() {
    setSearch('');
    setFilterCourse('');
    setFilterType('');
  }

  async function handleQuickAdd(e: FormEvent) {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || quickBusy) return;
    setQuickBusy(true);
    try {
      await quickCreateTask(title, filterCourse || null);
      setQuickTitle('');
    } finally {
      setQuickBusy(false);
    }
  }

  if (dataLoading && activeTasks.length === 0) {
    return <LoadingState label="Memuat daftar tugas..." />;
  }

  if (dataError) {
    return <ErrorState message={dataError} onRetry={() => void refreshData()} />;
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-3">
          <h1 className="kumi-display text-[1.25rem] sm:text-[1.375rem] font-semibold text-[var(--text-primary)]">
            Daftar Tugas
          </h1>

          <PillBridgeButton
            label="Form lengkap"
            onClick={() => onOpenCreateTask({ courseId: filterCourse || null })}
            data-testid="tasks-open-full-form"
          />
        </div>
        <p className="text-[0.8125rem] sm:text-[0.84375rem] text-[var(--text-muted)]">
          Geser kanan untuk selesai, geser kiri untuk hapus, atau tekan baris untuk detail.
        </p>
      </div>

      {/* Quick Add */}
      <form
        onSubmit={handleQuickAdd}
        className="flex items-center gap-2.5 rounded-[18px] sm:rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4"
      >
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Tambah tugas cepat..."
          aria-label="Tambah cepat judul tugas"
          data-testid="quick-add-input"
          className="h-10 sm:h-11 min-w-0 flex-1 rounded-[10px] sm:rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-[0.8125rem] sm:text-[0.84375rem] text-[var(--text-primary)]"
        />
        <button
          type="submit"
          disabled={!quickTitle.trim() || quickBusy}
          data-testid="quick-add-submit"
          className="kumi-pressable inline-flex h-10 sm:h-11 shrink-0 items-center justify-center gap-1.5 rounded-[10px] sm:rounded-[12px] bg-[var(--cta-bg)] px-3.5 sm:px-4 text-[0.8125rem] sm:text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer disabled:opacity-45"
        >
          <PlusIcon size={16} />
          <span>Tambah</span>
        </button>
      </form>

      {/* Search, Filters & Sort */}
      <section
        aria-label="Pencarian dan penyaring tugas"
        className="space-y-2.5 sm:space-y-3 rounded-[18px] sm:rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4"
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto] sm:gap-3">
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-muted)]">
              <SearchIcon size={15} />
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul atau catatan..."
              aria-label="Cari tugas"
              data-testid="tasks-search-input"
              className="h-10 sm:h-11 w-full rounded-[10px] sm:rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] pr-3 pl-9 text-[0.8125rem] sm:text-[0.84375rem] text-[var(--text-primary)]"
            />
          </div>

          <KumiSelect
            ariaLabel="Urutkan tugas"
            value={sortMode}
            onChange={(val) => setSortMode(val as SortMode)}
            data-testid="tasks-sort-select"
            className="w-full sm:w-auto sm:min-w-[205px]"
            options={[
              { value: 'deadline', label: 'Urut: Deadline terdekat' },
              { value: 'newest', label: 'Urut: Terbaru' }
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <KumiSelect
            ariaLabel="Filter mata kuliah"
            value={filterCourse}
            onChange={setFilterCourse}
            data-testid="tasks-filter-course"
            className="w-full"
            options={[
              { value: '', label: 'Semua matkul' },
              ...courses.map((c) => ({
                value: c.id,
                label: c.nama,
                dotColor: getCourseColorHex(c.warna, isDark)
              }))
            ]}
          />

          <KumiSelect
            ariaLabel="Filter jenis"
            value={filterType}
            onChange={setFilterType}
            data-testid="tasks-filter-type"
            className="w-full"
            options={[
              { value: '', label: 'Semua jenis' },
              ...TASK_TYPES.map((tp) => ({ value: tp, label: tp }))
            ]}
          />
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between pt-1">
            <span className="kumi-tabular text-[0.8125rem] text-[var(--text-muted)]">
              Menampilkan {filteredTasks.length} tugas
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[40px] px-3 text-[0.8125rem] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              Reset filter
            </button>
          </div>
        )}
      </section>

      {/* Grouped Task List */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'Tidak ada tugas yang cocok' : 'Belum ada tugas tercatat'}
          description={
            hasFilters
              ? 'Coba ubah kata kunci atau reset penyaring untuk melihat tugas lain.'
              : 'Ketik judul tugas di kolom tambah cepat di atas atau buka form lengkap.'
          }
          actionLabel={hasFilters ? 'Reset filter' : 'Tambah tugas'}
          onAction={() => (hasFilters ? resetFilters() : onOpenCreateTask())}
        />
      ) : (
        <div className="space-y-6">
          {TASK_GROUP_KEYS.map((groupKey) => {
            const list = groupedTasks.get(groupKey) ?? [];
            if (list.length === 0) return null;
            return (
              <section key={groupKey} aria-label={groupKey} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <h2
                    className={`kumi-display text-[0.9375rem] font-semibold ${
                      groupKey === 'Terlambat'
                        ? 'text-[var(--danger)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {groupKey}
                  </h2>
                  <span className="kumi-tabular text-[0.8125rem] text-[var(--text-muted)]">
                    ({list.length})
                  </span>
                </div>

                <div className="space-y-2.5">
                  {list.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      course={task.mataKuliahId ? courseMap.get(task.mataKuliahId) : undefined}
                      subtasks={subtasksByTask.get(task.id) ?? []}
                      creatorName={getDisplayName(task.dibuatOleh)}
                      isDark={isDark}
                      onToggleDone={(t) => void toggleTaskDone(t)}
                      onOpenDetail={onOpenTaskDetail}
                      onRequestDelete={(t) => setPendingDeleteTask(t)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <ModalSheet
        open={Boolean(pendingDeleteTask)}
        onClose={() => setPendingDeleteTask(null)}
        title="Hapus tugas?"
        maxWidthClass="max-w-md"
      >
        <p className="text-[0.84375rem] text-[var(--text-muted)]">
          Tugas <span className="font-semibold text-[var(--text-primary)]">{pendingDeleteTask?.judul}</span>{' '}
          akan disimpan di Baru Dihapus selama 30 hari sebelum terhapus permanen.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setPendingDeleteTask(null)}
            className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              if (pendingDeleteTask) {
                void softDeleteTask(pendingDeleteTask);
                setPendingDeleteTask(null);
              }
            }}
            data-testid="confirm-list-delete-btn"
            className="kumi-pressable min-h-[44px] rounded-full bg-[var(--danger)] px-5 py-2 text-[0.84375rem] font-semibold text-white cursor-pointer"
          >
            Hapus
          </button>
        </div>
      </ModalSheet>
    </div>
  );
}
