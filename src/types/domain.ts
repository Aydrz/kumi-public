export const TASK_TYPES = [
  'Tugas',
  'Kuis',
  'UTS',
  'UAS',
  'Proyek',
  'Makalah',
  'Presentasi',
  'Praktikum'
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const TASK_PRIORITIES = ['Tinggi', 'Sedang', 'Rendah'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ['Belum Mulai', 'Dikerjakan', 'Selesai'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_GROUP_KEYS = [
  'Terlambat',
  'Hari ini',
  'Besok',
  'Minggu ini',
  'Nanti',
  'Selesai'
] as const;

export type TaskGroupKey = (typeof TASK_GROUP_KEYS)[number];

export const REMINDER_OFFSETS = [4320, 1440] as const;
export type ReminderOffsetMinutes = (typeof REMINDER_OFFSETS)[number];

export const COURSE_COLOR_KEYS = [
  'terracotta',
  'cobalt',
  'emerald',
  'plum',
  'teal',
  'crimson',
  'amber',
  'slate'
] as const;

export type CourseColorKey = (typeof COURSE_COLOR_KEYS)[number];

export type ThemePreference = 'light' | 'dark' | 'system';

export type KumiTab = 'beranda' | 'tugas' | 'jadwal' | 'kalender' | 'kuliah' | 'pengaturan';

export interface UserProfile {
  id: string;
  username: string;
  namaTampil: string;
  jamRingkasanPagi: string;
  pengingatAktif: boolean;
  pengingatJadwalAktif: boolean;
}

export interface Semester {
  id: string;
  nama: string;
  mulai: string;
  selesai: string;
  aktif: boolean;
}

export interface Course {
  id: string;
  semesterId: string;
  nama: string;
  kode: string;
  dosen: string;
  warna: CourseColorKey;
}

export interface ClassSchedule {
  id: string;
  mataKuliahId: string;
  hari: number; // 1 = Senin .. 7 = Minggu
  jamMulai: string; // HH:mm
  jamSelesai: string; // HH:mm
}

export interface Task {
  id: string;
  mataKuliahId: string | null;
  judul: string;
  jenis: TaskType;
  catatan: string;
  deadline: string; // UTC ISO 8601
  prioritas: TaskPriority;
  status: TaskStatus;
  links: string[];
  pengingatMenit: ReminderOffsetMinutes[];
  dibuatOleh: string | null;
  diubahOleh: string | null;
  dibuatPada: string;
  diubahPada: string;
  dihapusPada: string | null;
}

export interface TaskCompletion {
  tugasId: string;
  userId: string;
  selesaiPada: string;
}

export interface Subtask {
  id: string;
  tugasId: string;
  teks: string;
  selesai: boolean;
  urutan: number;
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string;
  endpoint: string;
  kunci: {
    p256dh: string;
    auth: string;
  };
  perangkat: string;
}

export interface BackupPayload {
  version: 1;
  app: 'KuMi';
  exportedAt: string;
  semesters: Semester[];
  courses: Course[];
  schedules: ClassSchedule[];
  tasks: Task[];
  subtasks: Subtask[];
  taskCompletions?: TaskCompletion[];
}

export interface AppSession {
  userId: string;
  username: string;
  namaTampil: string;
  mode: 'demo' | 'supabase';
}

export interface TaskInput {
  mataKuliahId: string | null;
  judul: string;
  jenis: TaskType;
  catatan: string;
  deadline: string;
  prioritas: TaskPriority;
  status: TaskStatus;
  links: string[];
  pengingatMenit: ReminderOffsetMinutes[];
}

export interface CourseInput {
  semesterId: string;
  nama: string;
  kode: string;
  dosen: string;
  warna: CourseColorKey;
  schedules: Array<{
    hari: number;
    jamMulai: string;
    jamSelesai: string;
  }>;
}
