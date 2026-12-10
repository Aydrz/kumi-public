import type {
  BackupPayload,
  ClassSchedule,
  Course,
  Semester,
  Subtask,
  Task,
  TaskCompletion
} from '../types/domain';
import {
  COURSE_COLOR_KEYS,
  REMINDER_OFFSETS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES
} from '../types/domain';

const DAY_MS = 24 * 60 * 60 * 1000;
export const LAST_BACKUP_STORAGE_KEY = 'kumi_last_backup_at';

export function createBackupPayload(data: {
  semesters: Semester[];
  courses: Course[];
  schedules: ClassSchedule[];
  tasks: Task[];
  subtasks: Subtask[];
  taskCompletions?: TaskCompletion[];
  exportedAt?: string;
}): BackupPayload {
  return {
    version: 1,
    app: 'KuMi',
    exportedAt: data.exportedAt ?? new Date().toISOString(),
    semesters: data.semesters,
    courses: data.courses,
    schedules: data.schedules,
    tasks: data.tasks,
    subtasks: data.subtasks,
    taskCompletions: data.taskCompletions ?? []
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseAndValidateBackup(
  rawJson: string
): { ok: true; payload: BackupPayload } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'File cadangan bukan JSON yang valid.' };
  }

  if (!isObject(parsed)) {
    return { ok: false, error: 'Format cadangan tidak dikenali.' };
  }

  if (parsed.app !== 'KuMi' || parsed.version !== 1) {
    return { ok: false, error: 'File ini bukan cadangan KuMi versi 1.' };
  }

  const requiredArrays = ['semesters', 'courses', 'schedules', 'tasks', 'subtasks'] as const;
  for (const key of requiredArrays) {
    if (!Array.isArray(parsed[key])) {
      return { ok: false, error: `Bagian "${key}" pada cadangan tidak valid.` };
    }
  }

  const semesters = parsed.semesters as Semester[];
  const courses = parsed.courses as Course[];
  const schedules = parsed.schedules as ClassSchedule[];
  const tasks = parsed.tasks as Task[];
  const subtasks = parsed.subtasks as Subtask[];

  for (const sem of semesters) {
    if (!isObject(sem) || typeof sem.id !== 'string' || typeof sem.nama !== 'string') {
      return { ok: false, error: 'Data semester dalam cadangan rusak.' };
    }
  }

  const colorSet = new Set<string>(COURSE_COLOR_KEYS);
  for (const course of courses) {
    if (
      !isObject(course) ||
      typeof course.id !== 'string' ||
      typeof course.semesterId !== 'string' ||
      typeof course.nama !== 'string' ||
      !colorSet.has(String(course.warna))
    ) {
      return { ok: false, error: 'Data mata kuliah dalam cadangan tidak lengkap.' };
    }
  }

  for (const sched of schedules) {
    if (
      !isObject(sched) ||
      typeof sched.id !== 'string' ||
      typeof sched.mataKuliahId !== 'string' ||
      typeof sched.hari !== 'number' ||
      sched.hari < 1 ||
      sched.hari > 7
    ) {
      return { ok: false, error: 'Data jadwal kuliah dalam cadangan tidak valid.' };
    }
  }

  const typeSet = new Set<string>(TASK_TYPES);
  const prioritySet = new Set<string>(TASK_PRIORITIES);
  const statusSet = new Set<string>(TASK_STATUSES);
  const validOffsetSet = new Set<number>([...REMINDER_OFFSETS, 180, 60]);

  for (const task of tasks) {
    if (
      !isObject(task) ||
      typeof task.id !== 'string' ||
      typeof task.judul !== 'string' ||
      !typeSet.has(String(task.jenis)) ||
      !prioritySet.has(String(task.prioritas)) ||
      !statusSet.has(String(task.status)) ||
      typeof task.deadline !== 'string'
    ) {
      return { ok: false, error: 'Data tugas dalam cadangan tidak valid.' };
    }
    if (!Array.isArray(task.links) || !Array.isArray(task.pengingatMenit)) {
      return { ok: false, error: 'Lampiran atau pengingat tugas dalam cadangan rusak.' };
    }
    for (const offset of task.pengingatMenit) {
      if (!validOffsetSet.has(offset)) {
        return { ok: false, error: 'Nilai pengingat tugas dalam cadangan tidak dikenali.' };
      }
    }
  }

  for (const sub of subtasks) {
    if (
      !isObject(sub) ||
      typeof sub.id !== 'string' ||
      typeof sub.tugasId !== 'string' ||
      typeof sub.teks !== 'string' ||
      typeof sub.selesai !== 'boolean'
    ) {
      return { ok: false, error: 'Data subtugas dalam cadangan tidak valid.' };
    }
  }

  let taskCompletions: TaskCompletion[] = [];
  if (parsed.taskCompletions !== undefined) {
    if (!Array.isArray(parsed.taskCompletions)) {
      return { ok: false, error: 'Data status selesai per akun dalam cadangan tidak valid.' };
    }
    for (const comp of parsed.taskCompletions) {
      if (
        !isObject(comp) ||
        typeof comp.tugasId !== 'string' ||
        typeof comp.userId !== 'string' ||
        typeof comp.selesaiPada !== 'string'
      ) {
        return { ok: false, error: 'Entri status selesai per akun dalam cadangan rusak.' };
      }
    }
    taskCompletions = parsed.taskCompletions as TaskCompletion[];
  }

  return {
    ok: true,
    payload: {
      version: 1,
      app: 'KuMi',
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      semesters,
      courses,
      schedules,
      tasks,
      subtasks,
      taskCompletions
    }
  };
}

export function isBackupStale(
  lastBackupAt: string | null,
  now: Date = new Date(),
  maxAgeDays: number = 30
): boolean {
  if (!lastBackupAt) return true;
  const ts = new Date(lastBackupAt).getTime();
  if (!Number.isFinite(ts)) return true;
  return now.getTime() - ts > maxAgeDays * DAY_MS;
}

export function getLastBackupTimestamp(): string | null {
  return localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
}

export function saveLastBackupTimestamp(iso: string = new Date().toISOString()): void {
  localStorage.setItem(LAST_BACKUP_STORAGE_KEY, iso);
}

export function triggerJsonDownload(filename: string, data: unknown): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
