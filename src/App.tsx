import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { EASE_OUT_EXPO } from './core/motion';
import type { Course, KumiTab, Task, TaskInput } from './types/domain';
import { isTaskOverdue } from './core/appDate';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/AppShell';
import { LoadingState } from './components/StateViews';
import { TaskDetailSheet } from './components/TaskDetailSheet';
import { TaskFormSheet } from './components/TaskFormSheet';
import { ToastViewport } from './components/ToastViewport';
import { CalendarPage } from './pages/CalendarPage';
import { CoursesPage } from './pages/CoursesPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { PinGatePage } from './pages/PinGatePage';
import { SchedulePage } from './pages/SchedulePage';
import { SettingsPage } from './pages/SettingsPage';
import { TasksPage } from './pages/TasksPage';

function AuthenticatedWorkspace() {
  const {
    session,
    activeTab,
    setActiveTab,
    activeSemester,
    courses,
    activeTasks,
    subtasks,
    themePreference,
    isDark,
    quickToggleTheme,
    lockNow,
    createTask,
    updateTask,
    toggleTaskDone,
    softDeleteTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    getDisplayName,
    getTaskCompletedUserIds
  } = useApp();

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultCourseId, setDefaultCourseId] = useState<string | null>(null);
  const [defaultDateKey, setDefaultDateKey] = useState<string | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as KumiTab | null;
    if (
      tabParam &&
      (['beranda', 'tugas', 'jadwal', 'kalender', 'kuliah', 'pengaturan'] as string[]).includes(tabParam)
    ) {
      setActiveTab(tabParam);
    }
  }, [setActiveTab]);

  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) map.set(c.id, c);
    return map;
  }, [courses]);

  const detailTask = useMemo(
    () => activeTasks.find((t) => t.id === detailTaskId) ?? null,
    [activeTasks, detailTaskId]
  );

  const detailSubtasks = useMemo(
    () => subtasks.filter((s) => s.tugasId === detailTaskId).sort((a, b) => a.urutan - b.urutan),
    [subtasks, detailTaskId]
  );

  const detailCompletedUserNames = useMemo(() => {
    if (!detailTask) return [];
    return getTaskCompletedUserIds(detailTask.id).map((uid) => getDisplayName(uid));
  }, [detailTask, getTaskCompletedUserIds, getDisplayName]);

  const overdueCount = useMemo(
    () => activeTasks.filter((t) => isTaskOverdue(t)).length,
    [activeTasks]
  );

  function handleOpenCreateTask(opts?: { courseId?: string | null; dateKey?: string | null }) {
    setEditingTask(null);
    setDefaultCourseId(opts?.courseId ?? null);
    setDefaultDateKey(opts?.dateKey ?? null);
    setFormOpen(true);
  }

  function handleOpenEditTask(task: Task) {
    setDetailTaskId(null);
    setEditingTask(task);
    setDefaultCourseId(task.mataKuliahId);
    setDefaultDateKey(null);
    setFormOpen(true);
  }

  async function handleFormSubmit(input: TaskInput) {
    if (editingTask) {
      await updateTask(editingTask.id, input);
    } else {
      await createTask(input);
    }
  }

  const shouldReduceMotion = useReducedMotion();

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      userDisplayName={session?.namaTampil ?? 'Teman'}
      semesterName={activeSemester?.nama ?? ''}
      themePreference={themePreference}
      isDark={isDark}
      onQuickToggleTheme={quickToggleTheme}
      onLockNow={lockNow}
      overdueCount={overdueCount}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
        >
          {activeTab === 'beranda' && (
            <DashboardPage
              onOpenCreateTask={handleOpenCreateTask}
              onOpenTaskDetail={(t) => setDetailTaskId(t.id)}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'tugas' && (
            <TasksPage
              onOpenCreateTask={handleOpenCreateTask}
              onOpenTaskDetail={(t) => setDetailTaskId(t.id)}
            />
          )}

          {activeTab === 'jadwal' && (
            <SchedulePage onNavigateTab={setActiveTab} />
          )}

          {activeTab === 'kalender' && (
            <CalendarPage
              onOpenCreateTask={handleOpenCreateTask}
              onOpenTaskDetail={(t) => setDetailTaskId(t.id)}
            />
          )}

          {activeTab === 'kuliah' && (
            <CoursesPage
              onOpenCreateTask={handleOpenCreateTask}
              onOpenTaskDetail={(t) => setDetailTaskId(t.id)}
            />
          )}

          {activeTab === 'pengaturan' && <SettingsPage />}
        </motion.div>
      </AnimatePresence>

      <TaskFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        courses={courses}
        isDark={isDark}
        initialTask={editingTask}
        defaultCourseId={defaultCourseId}
        defaultDateKey={defaultDateKey}
        onSubmit={handleFormSubmit}
      />

      <TaskDetailSheet
        task={detailTask}
        course={detailTask?.mataKuliahId ? courseMap.get(detailTask.mataKuliahId) : undefined}
        subtasks={detailSubtasks}
        creatorName={getDisplayName(detailTask?.dibuatOleh ?? null)}
        editorName={getDisplayName(detailTask?.diubahOleh ?? null)}
        completedUserNames={detailCompletedUserNames}
        isDark={isDark}
        onClose={() => setDetailTaskId(null)}
        onEdit={handleOpenEditTask}
        onToggleDone={(t) => void toggleTaskDone(t)}
        onDelete={(t) => void softDeleteTask(t)}
        onAddSubtask={addSubtask}
        onToggleSubtask={toggleSubtask}
        onDeleteSubtask={deleteSubtask}
      />
    </AppShell>
  );
}

function KumiRouter() {
  const { authReady, session, pinGateMode, toasts, dismissToast } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-dvh bg-[var(--bg-canvas)] px-4 flex items-center justify-center">
        <div className="w-full max-w-md">
          <LoadingState label="Menyiapkan KuMi..." />
        </div>
      </div>
    );
  }

  const routeKey = !session ? 'login' : pinGateMode !== 'none' ? `pin-${pinGateMode}` : 'workspace';

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={routeKey}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {!session ? (
            <LoginPage />
          ) : pinGateMode !== 'none' ? (
            <PinGatePage />
          ) : (
            <AuthenticatedWorkspace />
          )}
        </motion.div>
      </AnimatePresence>
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <KumiRouter />
      </AppProvider>
    </MotionConfig>
  );
}

export default App;
