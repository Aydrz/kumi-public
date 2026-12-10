import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Course, KumiTab, Task } from '../types/domain';
import { staggerContainer, staggerItem } from '../core/motion';
import { isTaskOverdue } from '../core/appDate';
import { useApp } from '../context/AppContext';
import { FrostedDateCard } from '../components/FrostedDateCard';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { TaskCard } from '../components/TaskCard';

interface DashboardPageProps {
  onOpenCreateTask: (opts?: { courseId?: string | null; dateKey?: string | null }) => void;
  onOpenTaskDetail: (task: Task) => void;
  onNavigateTab: (tab: KumiTab) => void;
}

export function DashboardPage({
  onOpenCreateTask,
  onOpenTaskDetail,
  onNavigateTab
}: DashboardPageProps) {
  const shouldReduceMotion = useReducedMotion();
  const {
    activeSemester,
    courses,
    activeTasks,
    subtasks,
    dataLoading,
    dataError,
    refreshData,
    isDark,
    toggleTaskDone,
    softDeleteTask,
    getDisplayName
  } = useApp();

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

  const now = new Date();

  const overdueTasks = useMemo(
    () =>
      activeTasks
        .filter((t) => isTaskOverdue(t, now))
        .sort((a, b) => a.deadline.localeCompare(b.deadline)),
    [activeTasks, now]
  );

  const unfinishedTasks = useMemo(
    () =>
      activeTasks
        .filter((t) => t.status !== 'Selesai')
        .sort((a, b) => a.deadline.localeCompare(b.deadline)),
    [activeTasks]
  );

  if (dataLoading && activeTasks.length === 0) {
    return <LoadingState label="Memuat beranda KuMi..." />;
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
      <FrostedDateCard
        semesterName={activeSemester?.nama ?? ''}
        unfinishedCount={unfinishedTasks.length}
        overdueCount={overdueTasks.length}
        onQuickCreate={() => onOpenCreateTask()}
      />

      <motion.section
        variants={shouldReduceMotion ? undefined : staggerItem}
        aria-labelledby="heading-unfinished"
        className="space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="heading-unfinished"
            className="kumi-display text-[1.0625rem] font-semibold text-[var(--text-primary)]"
          >
            Tugas Sekarang ({unfinishedTasks.length})
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('tugas')}
            className="min-h-[40px] px-2 text-[0.8125rem] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
          >
            Daftar tugas
          </button>
        </div>

        {unfinishedTasks.length === 0 ? (
          <EmptyState
            title="Semua tugas sudah dikerjakan"
            description="Tidak ada tugas aktif yang menunggu diselesaikan."
            actionLabel="Tambah tugas baru"
            onAction={() => onOpenCreateTask()}
          />
        ) : (
          <div className="space-y-2.5">
            {unfinishedTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                course={task.mataKuliahId ? courseMap.get(task.mataKuliahId) : undefined}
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
      </motion.section>
    </motion.div>
  );
}
