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

export const USERNAME_PATTERN = /^[a-z0-9._-]{3,24}$/;

export function normalizeUsernameInput(raw: string): string {
  const clean = raw.trim().toLowerCase();
  if (clean.includes('@')) {
    return clean.split('@')[0] ?? '';
  }
  return clean;
}

export function formatDefaultDisplayName(username: string): string {
  const parts = normalizeUsernameInput(username)
    .split(/[._-]+/)
    .filter(Boolean);
  if (parts.length === 0) return 'Anggota';
  return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}

export function getConfiguredAdminUsernames(): string[] {
  const raw = String(import.meta.env.VITE_ADMIN_USERNAMES ?? '').trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((item: string) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function usernameToInternalEmail(username: string): string {
  const clean = username.trim().toLowerCase();
  if (!clean) return '';
  if (clean.includes('@')) return clean;
  const domain = (import.meta.env.VITE_AUTH_EMAIL_DOMAIN?.trim() || 'kumi.local').replace(/^@+/, '');
  return `${clean}@${domain}`;
}

export interface CreateMemberInput {
  username: string;
  password: string;
  namaTampil?: string;
}

export interface UpdateMemberInput {
  userId: string;
  username: string;
  namaTampil: string;
  password?: string;
}

export function validateCreateMemberInput(input: CreateMemberInput): {
  username: string;
  namaTampil: string;
  password: string;
} {
  const cleanUsername = normalizeUsernameInput(input.username);
  if (!USERNAME_PATTERN.test(cleanUsername)) {
    throw new Error(
      'Username harus 3 sampai 24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).'
    );
  }
  if (input.password.length < 10) {
    throw new Error('Password minimal 10 karakter.');
  }
  const cleanDisplayName = (input.namaTampil ?? '').trim() || formatDefaultDisplayName(cleanUsername);
  if (cleanDisplayName.length < 2 || cleanDisplayName.length > 60) {
    throw new Error('Nama tampil harus antara 2 sampai 60 karakter.');
  }
  return {
    username: cleanUsername,
    namaTampil: cleanDisplayName,
    password: input.password
  };
}

export function validateUpdateMemberInput(input: UpdateMemberInput): {
  userId: string;
  username: string;
  namaTampil: string;
  password?: string;
} {
  const cleanId = input.userId.trim();
  if (!cleanId) {
    throw new Error('ID user wajib diisi.');
  }
  const cleanUsername = normalizeUsernameInput(input.username);
  if (!USERNAME_PATTERN.test(cleanUsername)) {
    throw new Error(
      'Username harus 3 sampai 24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).'
    );
  }
  const cleanDisplayName = input.namaTampil.trim();
  if (cleanDisplayName.length < 2 || cleanDisplayName.length > 60) {
    throw new Error('Nama tampil harus antara 2 sampai 60 karakter.');
  }
  const password = input.password && input.password.length > 0 ? input.password : undefined;
  if (password !== undefined && password.length < 10) {
    throw new Error('Password baru minimal 10 karakter.');
  }
  return {
    userId: cleanId,
    username: cleanUsername,
    namaTampil: cleanDisplayName,
    password
  };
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
  updateDisplayName(userId: string, namaTampil: string): Promise<UserProfile>;
  createMemberAccount(input: CreateMemberInput): Promise<UserProfile>;
  updateMemberAccount(input: UpdateMemberInput): Promise<UserProfile>;
  deleteMemberAccount(userId: string): Promise<void>;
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
