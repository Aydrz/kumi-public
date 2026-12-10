import type {
  AppSession,
  BackupPayload,
  ClassSchedule,
  Course,
  CourseInput,
  Semester,
  Subtask,
  Task,
  TaskCompletion,
  TaskInput,
  UserProfile
} from '../types/domain';

export function usernameToInternalEmail(username: string): string {
  const clean = username.trim().toLowerCase();
  if (!clean) return '';
  if (clean.includes('@')) return clean;
  const domain = (import.meta.env.VITE_AUTH_EMAIL_DOMAIN?.trim() || 'kumi.local').replace(/^@+/, '');
  return `${clean}@${domain}`;
}

export interface LocalAccountSummary {
  id: string;
  username: string;
  namaTampil: string;
}

export interface LocalAccountRegistrationInput {
  username: string;
  namaTampil: string;
  password: string;
}

export interface SnapshotData {
  profiles: UserProfile[];
  semesters: Semester[];
  courses: Course[];
  schedules: ClassSchedule[];
  tasks: Task[];
  taskCompletions: TaskCompletion[];
  subtasks: Subtask[];
}

export interface KumiRepository {
  readonly mode: 'demo' | 'supabase';
  getSession(): Promise<AppSession | null>;
  signInWithUsername(username: string, password: string): Promise<AppSession>;
  registerLocalAccount?(input: LocalAccountRegistrationInput): Promise<AppSession>;
  listLocalAccounts?(): Promise<LocalAccountSummary[]>;
  signOut(): Promise<void>;
  changePassword(newPassword: string): Promise<void>;
  fetchAll(): Promise<SnapshotData>;
  updateProfileSettings(
    userId: string,
    patch: Partial<Pick<UserProfile, 'jamRingkasanPagi' | 'pengingatAktif' | 'pengingatJadwalAktif'>>
  ): Promise<UserProfile>;
  createSemester(input: { nama: string; mulai: string; selesai: string; aktif: boolean }): Promise<Semester>;
  setActiveSemester(semesterId: string): Promise<void>;
  createCourse(input: CourseInput): Promise<{ course: Course; schedules: ClassSchedule[] }>;
  updateCourse(courseId: string, input: CourseInput): Promise<{ course: Course; schedules: ClassSchedule[] }>;
  deleteCourse(courseId: string): Promise<void>;
  createTask(input: TaskInput, actorUserId: string): Promise<Task>;
  updateTask(taskId: string, patch: Partial<TaskInput>, actorUserId: string): Promise<Task>;
  setTaskCompletion(
    taskId: string,
    userId: string,
    completed: boolean
  ): Promise<TaskCompletion | null>;
  softDeleteTask(taskId: string, actorUserId: string): Promise<Task>;
  restoreTask(taskId: string, actorUserId: string): Promise<Task>;
  permanentlyDeleteTask(taskId: string): Promise<void>;
  createSubtask(tugasId: string, teks: string, urutan: number): Promise<Subtask>;
  toggleSubtask(subtaskId: string, selesai: boolean): Promise<Subtask>;
  deleteSubtask(subtaskId: string): Promise<void>;
  savePushSubscription(
    userId: string,
    subscription: { endpoint: string; p256dh: string; auth: string; perangkat: string }
  ): Promise<void>;
  removePushSubscription(userId: string, endpoint: string): Promise<void>;
  exportBackup(): Promise<BackupPayload>;
  restoreBackup(payload: BackupPayload, actorUserId: string): Promise<void>;
}
