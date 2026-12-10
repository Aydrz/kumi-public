import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import type {
  AppSession,
  BackupPayload,
  ClassSchedule,
  Course,
  CourseInput,
  KumiTab,
  Semester,
  Subtask,
  Task,
  TaskCompletion,
  TaskInput,
  ThemePreference,
  UserProfile
} from '../types/domain';
import {
  clearBackgroundTimestamp,
  clearPinRecord,
  getPinRecord,
  markBackgroundTimestamp,
  recordFailedPinAttempt,
  resetFailedPinAttempts,
  setCustomPinRecord,
  shouldLockAfterBackground,
  verifyPin
} from '../core/pinSecurity';
import {
  getLastBackupTimestamp,
  isBackupStale,
  saveLastBackupTimestamp,
  triggerJsonDownload
} from '../core/backupSchema';
import { localInputToUtcIso, toAppDateParts } from '../core/appDate';
import type { LocalAccountRegistrationInput, LocalAccountSummary } from '../data/repository';
import { createRepository } from '../data/supabaseAdapter';
import type { ToastItem } from '../components/ToastViewport';

type PinGateMode = 'none' | 'setup' | 'unlock';

const THEME_STORAGE_KEY = 'kumi_theme';
const HAD_PIN_FLAG_KEY = 'kumi_had_active_session';

interface AppContextValue {
  mode: 'demo' | 'supabase';
  themePreference: ThemePreference;
  isDark: boolean;
  setThemePreference: (pref: ThemePreference) => void;
  quickToggleTheme: () => void;
  session: AppSession | null;
  authReady: boolean;
  pinGateMode: PinGateMode;
  sessionExpiredMessage: string | null;
  activeTab: KumiTab;
  setActiveTab: (tab: KumiTab) => void;
  profiles: UserProfile[];
  currentProfile: UserProfile | null;
  semesters: Semester[];
  activeSemester: Semester | null;
  courses: Course[];
  schedules: ClassSchedule[];
  activeTasks: Task[];
  deletedTasks: Task[];
  taskCompletions: TaskCompletion[];
  subtasks: Subtask[];
  dataLoading: boolean;
  dataError: string | null;
  lastBackupAt: string | null;
  isBackupReminderDue: boolean;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  refreshData: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  registerLocalAccount: (input: LocalAccountRegistrationInput) => Promise<void>;
  listLocalAccounts: () => Promise<LocalAccountSummary[]>;
  logout: () => Promise<void>;
  lockNow: () => void;
  forgotPinReset: () => Promise<void>;
  completePinSetup: (newPin: string) => Promise<void>;
  submitUnlockPin: (pin: string) => Promise<{ ok: boolean; error?: string }>;
  triggerPinChangeFlow: () => void;
  changePassword: (newPassword: string) => Promise<void>;
  updateNotificationPrefs: (
    patch: Partial<Pick<UserProfile, 'jamRingkasanPagi' | 'pengingatAktif' | 'pengingatJadwalAktif'>>
  ) => Promise<void>;
  createSemester: (input: { nama: string; mulai: string; selesai: string; aktif: boolean }) => Promise<void>;
  setActiveSemesterById: (semesterId: string) => Promise<void>;
  createCourse: (input: CourseInput) => Promise<void>;
  updateCourse: (courseId: string, input: CourseInput) => Promise<void>;
  deleteCourse: (courseId: string) => Promise<void>;
  createTask: (input: TaskInput) => Promise<Task>;
  quickCreateTask: (judul: string, defaultCourseId?: string | null) => Promise<Task>;
  updateTask: (taskId: string, patch: Partial<TaskInput>) => Promise<Task>;
  toggleTaskDone: (task: Task) => Promise<void>;
  softDeleteTask: (task: Task) => Promise<void>;
  restoreDeletedTask: (taskId: string) => Promise<void>;
  permanentlyDeleteTask: (taskId: string) => Promise<void>;
  addSubtask: (tugasId: string, teks: string) => Promise<void>;
  toggleSubtask: (subtask: Subtask) => Promise<void>;
  deleteSubtask: (subtaskId: string) => Promise<void>;
  exportBackupJson: () => Promise<void>;
  restoreBackupJson: (payload: BackupPayload) => Promise<void>;
  savePushSub: (sub: { endpoint: string; p256dh: string; auth: string; perangkat: string }) => Promise<void>;
  removePushSub: (endpoint: string) => Promise<void>;
  getDisplayName: (userId: string | null) => string;
  getTaskCompletedUserIds: (taskId: string) => string[];
}

const AppContext = createContext<AppContextValue | null>(null);

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function readStoredThemePreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // Ignore storage read failure.
  }
  return 'system';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const repoRef = useRef(createRepository());
  const repo = repoRef.current;

  const [themePreference, setThemePrefState] = useState<ThemePreference>(readStoredThemePreference);
  const [systemDark, setSystemDark] = useState<boolean>(getSystemPrefersDark);
  const isDark = themePreference === 'dark' || (themePreference === 'system' && systemDark);

  const [session, setSession] = useState<AppSession | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [pinGateMode, setPinGateMode] = useState<PinGateMode>('none');
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<KumiTab>('beranda');

  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [schedules, setSchedules] = useState<ClassSchedule[]>([]);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [taskCompletions, setTaskCompletions] = useState<TaskCompletion[]>([]);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => getLastBackupTimestamp());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  }, [isDark]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePrefState(pref);
    localStorage.setItem(THEME_STORAGE_KEY, pref);
  }, []);

  const quickToggleTheme = useCallback(() => {
    setThemePreference(isDark ? 'light' : 'dark');
  }, [isDark, setThemePreference]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    setToasts([{ ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, toast.onAction ? 5500 : 3200);
  }, []);

  const refreshData = useCallback(async () => {
    if (!session) return;
    setDataLoading(true);
    setDataError(null);
    try {
      const snap = await repo.fetchAll();
      setProfiles(snap.profiles);
      setSemesters(snap.semesters);
      setCourses(snap.courses);
      setSchedules(snap.schedules);
      setAllTasks(snap.tasks);
      setTaskCompletions(snap.taskCompletions);
      setSubtasks(snap.subtasks);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal memuat data.');
    } finally {
      setDataLoading(false);
    }
  }, [repo, session]);

  useEffect(() => {
    let active = true;
    async function boot() {
      const existing = await repo.getSession();
      if (!active) return;

      if (!existing) {
        const hadPrevSession = localStorage.getItem(HAD_PIN_FLAG_KEY) === '1';
        if (hadPrevSession) {
          setSessionExpiredMessage('Sesi habis, masuk lagi pakai password.');
          localStorage.removeItem(HAD_PIN_FLAG_KEY);
        }
        setSession(null);
        setPinGateMode('none');
        setAuthReady(true);
        return;
      }

      setSession(existing);
      const pinRecord = getPinRecord(existing.userId);
      if (!pinRecord) {
        setPinGateMode('setup');
      } else {
        setPinGateMode('unlock');
      }
      setAuthReady(true);
    }
    void boot();
    return () => {
      active = false;
    };
  }, [repo]);

  useEffect(() => {
    if (session && pinGateMode === 'none') {
      void refreshData();
    }
  }, [session, pinGateMode, refreshData]);

  // Lock screen automatically after 5 minutes in background (PRD 4.2).
  useEffect(() => {
    function handleVisibilityChange() {
      if (!session) return;
      if (document.visibilityState === 'hidden') {
        markBackgroundTimestamp(Date.now());
      } else if (document.visibilityState === 'visible' && pinGateMode === 'none') {
        if (shouldLockAfterBackground(Date.now())) {
          const pinRec = getPinRecord(session.userId);
          setPinGateMode(!pinRec ? 'setup' : 'unlock');
        }
        clearBackgroundTimestamp();
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [session, pinGateMode]);

  const login = useCallback(
    async (username: string, password: string) => {
      const loggedIn = await repo.signInWithUsername(username, password);
      localStorage.setItem(HAD_PIN_FLAG_KEY, '1');
      setSessionExpiredMessage(null);
      setSession(loggedIn);

      const pinRec = getPinRecord(loggedIn.userId);
      if (!pinRec) {
        setPinGateMode('setup');
      } else {
        resetFailedPinAttempts(loggedIn.userId);
        clearBackgroundTimestamp();
        setPinGateMode('none');
      }
    },
    [repo]
  );

  const registerLocalAccount = useCallback(
    async (input: LocalAccountRegistrationInput) => {
      if (!repo.registerLocalAccount) {
        throw new Error('Pendaftaran akun lokal hanya tersedia pada mode demo lokal.');
      }
      const created = await repo.registerLocalAccount(input);
      localStorage.setItem(HAD_PIN_FLAG_KEY, '1');
      setSessionExpiredMessage(null);
      setSession(created);
      setPinGateMode('setup');
    },
    [repo]
  );

  const listLocalAccounts = useCallback(async (): Promise<LocalAccountSummary[]> => {
    if (!repo.listLocalAccounts) return [];
    return repo.listLocalAccounts();
  }, [repo]);

  const logout = useCallback(async () => {
    await repo.signOut();
    localStorage.removeItem(HAD_PIN_FLAG_KEY);
    clearBackgroundTimestamp();
    setSession(null);
    setAllTasks([]);
    setTaskCompletions([]);
    setSubtasks([]);
    setPinGateMode('none');
    setSessionExpiredMessage(null);
    setActiveTab('beranda');
  }, [repo]);

  const lockNow = useCallback(() => {
    if (!session) return;
    const pinRec = getPinRecord(session.userId);
    setPinGateMode(!pinRec ? 'setup' : 'unlock');
  }, [session]);

  const forgotPinReset = useCallback(async () => {
    clearPinRecord();
    await repo.signOut();
    localStorage.removeItem(HAD_PIN_FLAG_KEY);
    setSession(null);
    setAllTasks([]);
    setTaskCompletions([]);
    setSubtasks([]);
    setPinGateMode('none');
    setSessionExpiredMessage('PIN perangkat direset. Masuk lagi pakai password lalu buat PIN baru.');
  }, [repo]);

  const completePinSetup = useCallback(
    async (newPin: string) => {
      if (!session) throw new Error('Sesi belum aktif.');
      await setCustomPinRecord(session.userId, newPin);
      clearBackgroundTimestamp();
      setPinGateMode('none');
      pushToast({ message: 'PIN baru berhasil disimpan untuk perangkat ini.' });
    },
    [session, pushToast]
  );

  const submitUnlockPin = useCallback(
    async (pin: string): Promise<{ ok: boolean; error?: string }> => {
      if (!session) return { ok: false, error: 'Sesi habis, masuk lagi pakai password.' };
      const record = getPinRecord(session.userId);
      if (!record) {
        setPinGateMode('setup');
        return { ok: false, error: 'PIN perangkat belum diatur.' };
      }

      const valid = await verifyPin(pin, record);
      if (valid) {
        resetFailedPinAttempts(session.userId);
        clearBackgroundTimestamp();
        setPinGateMode('none');
        return { ok: true };
      }

      const attemptResult = recordFailedPinAttempt(session.userId);
      if (attemptResult.lockedOut) {
        clearPinRecord();
        await repo.signOut();
        localStorage.removeItem(HAD_PIN_FLAG_KEY);
        setSession(null);
        setAllTasks([]);
        setTaskCompletions([]);
        setSubtasks([]);
        setPinGateMode('none');
        setSessionExpiredMessage('Salah PIN 5 kali. Sesi dihapus, masuk lagi pakai password.');
        return {
          ok: false,
          error: 'Salah PIN 5 kali. Sesi dihapus, masuk lagi pakai password.'
        };
      }

      return {
        ok: false,
        error: `PIN salah. Sisa kesempatan: ${attemptResult.remaining} kali.`
      };
    },
    [repo, session]
  );

  const triggerPinChangeFlow = useCallback(() => {
    if (!session) return;
    setPinGateMode('setup');
  }, [session]);

  const changePassword = useCallback(
    async (newPassword: string) => {
      await repo.changePassword(newPassword);
      pushToast({ message: 'Password berhasil diperbarui.' });
    },
    [repo, pushToast]
  );

  const updateNotificationPrefs = useCallback(
    async (
      patch: Partial<Pick<UserProfile, 'jamRingkasanPagi' | 'pengingatAktif' | 'pengingatJadwalAktif'>>
    ) => {
      if (!session) return;
      const updated = await repo.updateProfileSettings(session.userId, patch);
      setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      pushToast({ message: 'Pengaturan pengingat disimpan.' });
    },
    [repo, session, pushToast]
  );

  const createSemester = useCallback(
    async (input: { nama: string; mulai: string; selesai: string; aktif: boolean }) => {
      await repo.createSemester(input);
      await refreshData();
      pushToast({ message: `Semester "${input.nama}" ditambahkan.` });
    },
    [repo, refreshData, pushToast]
  );

  const setActiveSemesterById = useCallback(
    async (semesterId: string) => {
      await repo.setActiveSemester(semesterId);
      await refreshData();
      pushToast({ message: 'Semester aktif diperbarui.' });
    },
    [repo, refreshData, pushToast]
  );

  const createCourse = useCallback(
    async (input: CourseInput) => {
      const { course, schedules: newSchedules } = await repo.createCourse(input);
      setCourses((prev) => [...prev, course]);
      setSchedules((prev) => [...prev, ...newSchedules]);
      pushToast({ message: `Mata kuliah "${course.nama}" ditambahkan.` });
    },
    [repo, pushToast]
  );

  const updateCourse = useCallback(
    async (courseId: string, input: CourseInput) => {
      const { course, schedules: nextSchedules } = await repo.updateCourse(courseId, input);
      setCourses((prev) => prev.map((c) => (c.id === courseId ? course : c)));
      setSchedules((prev) => [...prev.filter((s) => s.mataKuliahId !== courseId), ...nextSchedules]);
      pushToast({ message: `Mata kuliah "${course.nama}" diperbarui.` });
    },
    [repo, pushToast]
  );

  const deleteCourse = useCallback(
    async (courseId: string) => {
      await repo.deleteCourse(courseId);
      await refreshData();
      pushToast({ message: 'Mata kuliah dihapus.' });
    },
    [repo, refreshData, pushToast]
  );

  const createTask = useCallback(
    async (input: TaskInput): Promise<Task> => {
      if (!session) throw new Error('Sesi belum aktif.');
      const created = await repo.createTask(input, session.userId);
      setAllTasks((prev) => [created, ...prev]);
      if (input.status === 'Selesai') {
        setTaskCompletions((prev) => [
          ...prev.filter((c) => !(c.tugasId === created.id && c.userId === session.userId)),
          { tugasId: created.id, userId: session.userId, selesaiPada: created.dibuatPada }
        ]);
      }
      pushToast({ message: `Tugas "${created.judul}" disimpan.` });
      return created;
    },
    [repo, session, pushToast]
  );

  const quickCreateTask = useCallback(
    async (judul: string, defaultCourseId?: string | null): Promise<Task> => {
      if (!session) throw new Error('Sesi belum aktif.');
      const todayKey = toAppDateParts(new Date()).dateKey;
      const defaultDeadline = localInputToUtcIso(todayKey, '23:59');
      const created = await repo.createTask(
        {
          mataKuliahId: defaultCourseId ?? courses[0]?.id ?? null,
          judul,
          jenis: 'Tugas',
          catatan: '',
          deadline: defaultDeadline,
          prioritas: 'Sedang',
          status: 'Belum Mulai',
          links: [],
          pengingatMenit: [4320, 1440]
        },
        session.userId
      );
      setAllTasks((prev) => [created, ...prev]);
      pushToast({ message: `Tugas "${created.judul}" ditambahkan.` });
      return created;
    },
    [repo, session, courses, pushToast]
  );

  const updateTask = useCallback(
    async (taskId: string, patch: Partial<TaskInput>): Promise<Task> => {
      if (!session) throw new Error('Sesi belum aktif.');
      const updated = await repo.updateTask(taskId, patch, session.userId);
      setAllTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      return updated;
    },
    [repo, session]
  );

  const currentUserCompletedSet = useMemo(() => {
    const set = new Set<string>();
    if (!session) return set;
    for (const comp of taskCompletions) {
      if (comp.userId === session.userId) {
        set.add(comp.tugasId);
      }
    }
    return set;
  }, [taskCompletions, session]);

  const applyTaskCompletion = useCallback(
    async (taskId: string, userId: string, completed: boolean) => {
      const saved = await repo.setTaskCompletion(taskId, userId, completed);
      setTaskCompletions((prev) => {
        const withoutCurrent = prev.filter(
          (c) => !(c.tugasId === taskId && c.userId === userId)
        );
        return saved ? [...withoutCurrent, saved] : withoutCurrent;
      });
    },
    [repo]
  );

  const toggleTaskDone = useCallback(
    async (task: Task) => {
      if (!session) return;
      const actorUserId = session.userId;
      const wasDone = currentUserCompletedSet.has(task.id);
      const nextDone = !wasDone;
      try {
        await applyTaskCompletion(task.id, actorUserId, nextDone);
        pushToast({
          message: nextDone
            ? `Selesai di akunmu: ${task.judul}`
            : `Dibuka lagi di akunmu: ${task.judul}`,
          actionLabel: 'Urungkan',
          onAction: () => {
            void applyTaskCompletion(task.id, actorUserId, wasDone).catch((err) => {
              pushToast({
                message: err instanceof Error ? err.message : 'Gagal membatalkan status tugas.'
              });
            });
          }
        });
      } catch (err) {
        pushToast({
          message: err instanceof Error ? err.message : 'Gagal memperbarui status tugas.'
        });
      }
    },
    [session, currentUserCompletedSet, applyTaskCompletion, pushToast]
  );

  const softDeleteTask = useCallback(
    async (task: Task) => {
      if (!session) return;
      const deleted = await repo.softDeleteTask(task.id, session.userId);
      setAllTasks((prev) => prev.map((t) => (t.id === task.id ? deleted : t)));
      pushToast({
        message: `Dipindahkan ke Baru Dihapus: ${task.judul}`,
        actionLabel: 'Urungkan',
        onAction: () => {
          void repo.restoreTask(task.id, session.userId).then((restored) => {
            setAllTasks((prev) => prev.map((t) => (t.id === task.id ? restored : t)));
          });
        }
      });
    },
    [repo, session, pushToast]
  );

  const restoreDeletedTask = useCallback(
    async (taskId: string) => {
      if (!session) return;
      const restored = await repo.restoreTask(taskId, session.userId);
      setAllTasks((prev) => prev.map((t) => (t.id === taskId ? restored : t)));
      pushToast({ message: `Tugas "${restored.judul}" dipulihkan.` });
    },
    [repo, session, pushToast]
  );

  const permanentlyDeleteTask = useCallback(
    async (taskId: string) => {
      await repo.permanentlyDeleteTask(taskId);
      setAllTasks((prev) => prev.filter((t) => t.id !== taskId));
      setTaskCompletions((prev) => prev.filter((c) => c.tugasId !== taskId));
      setSubtasks((prev) => prev.filter((s) => s.tugasId !== taskId));
      pushToast({ message: 'Tugas dihapus permanen.' });
    },
    [repo, pushToast]
  );

  const addSubtask = useCallback(
    async (tugasId: string, teks: string) => {
      const existingCount = subtasks.filter((s) => s.tugasId === tugasId).length;
      const created = await repo.createSubtask(tugasId, teks, existingCount);
      setSubtasks((prev) => [...prev, created]);
    },
    [repo, subtasks]
  );

  const toggleSubtask = useCallback(
    async (subtask: Subtask) => {
      const updated = await repo.toggleSubtask(subtask.id, !subtask.selesai);
      setSubtasks((prev) => prev.map((s) => (s.id === subtask.id ? updated : s)));
    },
    [repo]
  );

  const deleteSubtask = useCallback(
    async (subtaskId: string) => {
      await repo.deleteSubtask(subtaskId);
      setSubtasks((prev) => prev.filter((s) => s.id !== subtaskId));
    },
    [repo]
  );

  const exportBackupJson = useCallback(async () => {
    const payload = await repo.exportBackup();
    const todayKey = toAppDateParts(new Date()).dateKey;
    triggerJsonDownload(`kumi-cadangan-${todayKey}.json`, payload);
    const nowIso = new Date().toISOString();
    saveLastBackupTimestamp(nowIso);
    setLastBackupAt(nowIso);
    pushToast({ message: 'Cadangan data berhasil diunduh.' });
  }, [repo, pushToast]);

  const restoreBackupJson = useCallback(
    async (payload: BackupPayload) => {
      if (!session) throw new Error('Sesi belum aktif.');
      // Download a safety JSON snapshot right before overwriting current data.
      const safetyBackup = await repo.exportBackup();
      const todayKey = toAppDateParts(new Date()).dateKey;
      triggerJsonDownload(`kumi-pengaman-sebelum-pulihkan-${todayKey}.json`, safetyBackup);

      await repo.restoreBackup(payload, session.userId);
      await refreshData();
      pushToast({ message: 'Data berhasil dipulihkan dari file cadangan.' });
    },
    [repo, session, refreshData, pushToast]
  );

  const savePushSub = useCallback(
    async (sub: { endpoint: string; p256dh: string; auth: string; perangkat: string }) => {
      if (!session) return;
      await repo.savePushSubscription(session.userId, sub);
    },
    [repo, session]
  );

  const removePushSub = useCallback(
    async (endpoint: string) => {
      if (!session) return;
      await repo.removePushSubscription(session.userId, endpoint);
    },
    [repo, session]
  );

  const currentProfile = useMemo(() => {
    if (!session) return null;
    return profiles.find((p) => p.id === session.userId) ?? null;
  }, [profiles, session]);

  const activeSemester = useMemo(
    () => semesters.find((s) => s.aktif) ?? semesters[0] ?? null,
    [semesters]
  );

  const projectedTasks = useMemo(
    () =>
      allTasks.map((t) => ({
        ...t,
        status: currentUserCompletedSet.has(t.id)
          ? ('Selesai' as const)
          : t.status === 'Selesai'
            ? ('Belum Mulai' as const)
            : t.status
      })),
    [allTasks, currentUserCompletedSet]
  );

  const activeTasks = useMemo(
    () => projectedTasks.filter((t) => t.dihapusPada === null),
    [projectedTasks]
  );

  const deletedTasks = useMemo(
    () =>
      projectedTasks
        .filter((t) => t.dihapusPada !== null)
        .sort((a, b) => (b.dihapusPada ?? '').localeCompare(a.dihapusPada ?? '')),
    [projectedTasks]
  );

  const completedUserIdsByTask = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const comp of taskCompletions) {
      const list = map.get(comp.tugasId);
      if (list) {
        if (!list.includes(comp.userId)) list.push(comp.userId);
      } else {
        map.set(comp.tugasId, [comp.userId]);
      }
    }
    return map;
  }, [taskCompletions]);

  const getTaskCompletedUserIds = useCallback(
    (taskId: string): string[] => completedUserIdsByTask.get(taskId) ?? [],
    [completedUserIdsByTask]
  );

  const isBackupReminderDue = useMemo(
    () => isBackupStale(lastBackupAt),
    [lastBackupAt]
  );

  const getDisplayName = useCallback(
    (userId: string | null): string => {
      if (!userId) return 'Contoh';
      const found = profiles.find((p) => p.id === userId);
      if (found) return found.namaTampil;
      if (session && session.userId === userId) return session.namaTampil;
      return 'Anggota';
    },
    [profiles, session]
  );

  const value: AppContextValue = {
    mode: repo.mode,
    themePreference,
    isDark,
    setThemePreference,
    quickToggleTheme,
    session,
    authReady,
    pinGateMode,
    sessionExpiredMessage,
    activeTab,
    setActiveTab,
    profiles,
    currentProfile,
    semesters,
    activeSemester,
    courses,
    schedules,
    activeTasks,
    deletedTasks,
    taskCompletions,
    subtasks,
    dataLoading,
    dataError,
    lastBackupAt,
    isBackupReminderDue,
    toasts,
    dismissToast,
    pushToast,
    refreshData,
    login,
    registerLocalAccount,
    listLocalAccounts,
    logout,
    lockNow,
    forgotPinReset,
    completePinSetup,
    submitUnlockPin,
    triggerPinChangeFlow,
    changePassword,
    updateNotificationPrefs,
    createSemester,
    setActiveSemesterById,
    createCourse,
    updateCourse,
    deleteCourse,
    createTask,
    quickCreateTask,
    updateTask,
    toggleTaskDone,
    softDeleteTask,
    restoreDeletedTask,
    permanentlyDeleteTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    exportBackupJson,
    restoreBackupJson,
    savePushSub,
    removePushSub,
    getDisplayName,
    getTaskCompletedUserIds
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
