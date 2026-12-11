import type {
  AppSession,
  BackupPayload,
  ClassSchedule,
  Course,
  CourseInput,
  PushSubscriptionRecord,
  Semester,
  Subtask,
  Task,
  TaskCompletion,
  TaskInput,
  UserProfile
} from '../types/domain';
import { addDaysToDateKey, localInputToUtcIso, toAppDateParts } from '../core/appDate';
import { createBackupPayload } from '../core/backupSchema';
import {
  getConfiguredAdminUsernames,
  validateCreateMemberInput,
  validateUpdateMemberInput,
  type CreateMemberInput,
  type KumiRepository,
  type LocalAccountRegistrationInput,
  type LocalAccountSummary,
  type SnapshotData,
  type UpdateMemberInput
} from './repository';

const DEMO_DB_KEY = 'kumi_public_demo_db_v1';
const DEMO_SESSION_KEY = 'kumi_public_demo_session_v1';
const USERNAME_REGEX = /^[a-z0-9._-]{3,24}$/;

interface PasswordCredentialRecord {
  saltHex: string;
  hashHex: string;
}

interface DemoDbState {
  profiles: UserProfile[];
  credentials: Record<string, PasswordCredentialRecord>;
  semesters: Semester[];
  courses: Course[];
  schedules: ClassSchedule[];
  tasks: Task[];
  taskCompletions: TaskCompletion[];
  subtasks: Subtask[];
  pushSubscriptions: PushSubscriptionRecord[];
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const normalized = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hashLocalPassword(
  password: string,
  saltHex?: string
): Promise<PasswordCredentialRecord> {
  const saltBytes = saltHex
    ? hexToBytes(saltHex)
    : globalThis.crypto.getRandomValues(new Uint8Array(16));
  const encoder = new TextEncoder();
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derived = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    256
  );

  return {
    hashHex: bytesToHex(new Uint8Array(derived)),
    saltHex: bytesToHex(saltBytes)
  };
}

async function verifyLocalPassword(
  password: string,
  record: PasswordCredentialRecord
): Promise<boolean> {
  const candidate = await hashLocalPassword(password, record.saltHex);
  return timingSafeEqualHex(candidate.hashHex, record.hashHex);
}

function createInitialSeed(): DemoDbState {
  const now = new Date();
  const nowIso = now.toISOString();
  const todayKey = toAppDateParts(now).dateKey;

  const semesterId = 'sem-aktif-contoh';
  const semesters: Semester[] = [
    {
      id: semesterId,
      nama: 'Semester Aktif (Contoh)',
      mulai: addDaysToDateKey(todayKey, -30),
      selesai: addDaysToDateKey(todayKey, 120),
      aktif: true
    }
  ];

  const courses: Course[] = [
    {
      id: 'mk-pemweb',
      semesterId,
      nama: 'Pemrograman Web',
      kode: 'IF-301 · Kelas A',
      dosen: 'Dr. Rina Kusuma',
      warna: 'cobalt'
    },
    {
      id: 'mk-basdat',
      semesterId,
      nama: 'Basis Data Lanjut',
      kode: 'IF-302 · Kelas A',
      dosen: 'Budi Santoso, M.Kom.',
      warna: 'emerald'
    },
    {
      id: 'mk-jarkom',
      semesterId,
      nama: 'Jaringan Komputer',
      kode: 'IF-303 · Kelas A',
      dosen: 'Siti Rahma, M.T.',
      warna: 'amber'
    },
    {
      id: 'mk-rpl',
      semesterId,
      nama: 'Rekayasa Perangkat Lunak',
      kode: 'IF-304 · Kelas A',
      dosen: 'Andi Pratama, M.Kom.',
      warna: 'terracotta'
    }
  ];

  const schedules: ClassSchedule[] = [
    { id: 'sch-1', mataKuliahId: 'mk-pemweb', hari: 1, jamMulai: '08:00', jamSelesai: '09:40' },
    { id: 'sch-2', mataKuliahId: 'mk-basdat', hari: 2, jamMulai: '10:00', jamSelesai: '11:40' },
    { id: 'sch-3', mataKuliahId: 'mk-jarkom', hari: 4, jamMulai: '13:00', jamSelesai: '14:40' },
    { id: 'sch-4', mataKuliahId: 'mk-rpl', hari: 5, jamMulai: '08:30', jamSelesai: '10:10' }
  ];

  const tasks: Task[] = [
    {
      id: 'task-1',
      mataKuliahId: 'mk-pemweb',
      judul: 'Implementasi Halaman Responsif PWA',
      jenis: 'Proyek',
      catatan: 'Pastikan tampilan rapi di ponsel dan desktop serta sertakan tautan demo.',
      deadline: localInputToUtcIso(addDaysToDateKey(todayKey, 1), '23:59'),
      prioritas: 'Tinggi',
      status: 'Belum Mulai',
      links: ['https://example.com/panduan-proyek'],
      pengingatMenit: [4320, 1440],
      dibuatOleh: null,
      diubahOleh: null,
      dibuatPada: nowIso,
      diubahPada: nowIso,
      dihapusPada: null
    },
    {
      id: 'task-2',
      mataKuliahId: 'mk-rpl',
      judul: 'Presentasi Diagram Use Case',
      jenis: 'Presentasi',
      catatan: 'Siapkan maksimal 10 slide dan bagi urutan presentasi kelompok.',
      deadline: localInputToUtcIso(addDaysToDateKey(todayKey, 3), '17:00'),
      prioritas: 'Sedang',
      status: 'Belum Mulai',
      links: [],
      pengingatMenit: [4320, 1440],
      dibuatOleh: null,
      diubahOleh: null,
      dibuatPada: nowIso,
      diubahPada: nowIso,
      dihapusPada: null
    },
    {
      id: 'task-3',
      mataKuliahId: 'mk-basdat',
      judul: 'Latihan Normalisasi dan Indexing',
      jenis: 'Tugas',
      catatan: 'Kumpulkan berkas SQL beserta ringkasan hasil EXPLAIN ANALYZE.',
      deadline: localInputToUtcIso(addDaysToDateKey(todayKey, 6), '21:00'),
      prioritas: 'Sedang',
      status: 'Belum Mulai',
      links: [],
      pengingatMenit: [1440],
      dibuatOleh: null,
      diubahOleh: null,
      dibuatPada: nowIso,
      diubahPada: nowIso,
      dihapusPada: null
    },
    {
      id: 'task-4',
      mataKuliahId: 'mk-jarkom',
      judul: 'Laporan Praktikum Subnetting',
      jenis: 'Praktikum',
      catatan: 'Contoh tugas yang melewati tenggat waktu untuk melihat penanda Terlambat.',
      deadline: localInputToUtcIso(addDaysToDateKey(todayKey, -1), '18:00'),
      prioritas: 'Tinggi',
      status: 'Belum Mulai',
      links: [],
      pengingatMenit: [1440],
      dibuatOleh: null,
      diubahOleh: null,
      dibuatPada: nowIso,
      diubahPada: nowIso,
      dihapusPada: null
    }
  ];

  const subtasks: Subtask[] = [
    { id: 'sub-1', tugasId: 'task-1', teks: 'Susun struktur komponen utama', selesai: true, urutan: 0 },
    { id: 'sub-2', tugasId: 'task-1', teks: 'Uji tampilan mode terang dan gelap', selesai: false, urutan: 1 },
    { id: 'sub-3', tugasId: 'task-2', teks: 'Finalisasi diagram aktor dan alur utama', selesai: false, urutan: 0 }
  ];

  return {
    profiles: [],
    credentials: {},
    semesters,
    courses,
    schedules,
    tasks,
    taskCompletions: [],
    subtasks,
    pushSubscriptions: []
  };
}

function readDb(): DemoDbState {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoDbState>;
      if (parsed && Array.isArray(parsed.tasks) && Array.isArray(parsed.courses)) {
        const profiles = Array.isArray(parsed.profiles) ? parsed.profiles : [];
        const credentials =
          parsed.credentials && typeof parsed.credentials === 'object' ? parsed.credentials : {};

        let taskCompletions = Array.isArray(parsed.taskCompletions) ? parsed.taskCompletions : null;
        let normalizedTasks = parsed.tasks;
        let mutated = false;

        if (!taskCompletions) {
          mutated = true;
          taskCompletions = [];
          normalizedTasks = parsed.tasks.map((t) => {
            if (t.status === 'Selesai') {
              const ownerId = t.diubahOleh ?? t.dibuatOleh ?? profiles[0]?.id ?? null;
              if (ownerId) {
                taskCompletions!.push({
                  tugasId: t.id,
                  userId: ownerId,
                  selesaiPada: t.diubahPada || new Date().toISOString()
                });
              }
              return { ...t, status: 'Belum Mulai' as const };
            }
            return t;
          });
        }

        const state: DemoDbState = {
          profiles,
          credentials,
          semesters: Array.isArray(parsed.semesters) ? parsed.semesters : [],
          courses: parsed.courses,
          schedules: Array.isArray(parsed.schedules) ? parsed.schedules : [],
          tasks: normalizedTasks,
          taskCompletions,
          subtasks: Array.isArray(parsed.subtasks) ? parsed.subtasks : [],
          pushSubscriptions: Array.isArray(parsed.pushSubscriptions) ? parsed.pushSubscriptions : []
        };

        if (mutated) {
          writeDb(state);
        }
        return state;
      }
    }
  } catch {
    // Re-seed below on corrupted storage.
  }

  const seeded = createInitialSeed();
  writeDb(seeded);
  return seeded;
}

function writeDb(state: DemoDbState): void {
  localStorage.setItem(DEMO_DB_KEY, JSON.stringify(state));
}

function normalizeUsername(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('@')) {
    return lower.split('@')[0] ?? '';
  }
  return lower;
}

export class LocalDemoAdapter implements KumiRepository {
  readonly mode = 'demo' as const;

  async getSession(): Promise<AppSession | null> {
    try {
      const raw = localStorage.getItem(DEMO_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AppSession;
      if (!parsed || !parsed.userId || !parsed.username) return null;

      const db = readDb();
      const exists = db.profiles.some((p) => p.id === parsed.userId);
      if (!exists) {
        localStorage.removeItem(DEMO_SESSION_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  async listLocalAccounts(): Promise<LocalAccountSummary[]> {
    const db = readDb();
    return db.profiles.map((p) => ({
      id: p.id,
      username: p.username,
      namaTampil: p.namaTampil
    }));
  }

  async registerLocalAccount(input: LocalAccountRegistrationInput): Promise<AppSession> {
    const username = normalizeUsername(input.username);
    const namaTampil = input.namaTampil.trim();
    const password = input.password;

    if (!USERNAME_REGEX.test(username)) {
      throw new Error(
        'Username harus 3 sampai 24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).'
      );
    }
    if (namaTampil.length < 2) {
      throw new Error('Nama tampil minimal 2 karakter.');
    }
    if (password.length < 10) {
      throw new Error('Password minimal 10 karakter.');
    }

    const db = readDb();
    if (db.profiles.some((p) => p.username === username)) {
      throw new Error('Username sudah terdaftar di perangkat ini.');
    }

    const userId = makeId('user');
    const credential = await hashLocalPassword(password);
    const profile: UserProfile = {
      id: userId,
      username,
      namaTampil,
      jamRingkasanPagi: '07:00',
      pengingatAktif: true,
      pengingatJadwalAktif: true
    };

    db.profiles.push(profile);
    db.credentials[userId] = credential;
    writeDb(db);

    const session: AppSession = {
      userId: profile.id,
      username: profile.username,
      namaTampil: profile.namaTampil,
      mode: 'demo'
    };
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  async signInWithUsername(username: string, password: string): Promise<AppSession> {
    const clean = normalizeUsername(username);
    if (!clean) throw new Error('Isi username terlebih dahulu.');
    if (password.length < 10) throw new Error('Password minimal 10 karakter.');

    const db = readDb();
    const profile = db.profiles.find((p) => p.username === clean);
    const cred = profile ? db.credentials[profile.id] : undefined;
    if (!profile || !cred) {
      throw new Error('Username atau password salah.');
    }

    const valid = await verifyLocalPassword(password, cred);
    if (!valid) {
      throw new Error('Username atau password salah.');
    }

    const session: AppSession = {
      userId: profile.id,
      username: profile.username,
      namaTampil: profile.namaTampil,
      mode: 'demo'
    };
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  async signOut(): Promise<void> {
    localStorage.removeItem(DEMO_SESSION_KEY);
  }

  async changePassword(newPassword: string): Promise<void> {
    if (newPassword.length < 10) {
      throw new Error('Password baru minimal 10 karakter.');
    }
    const session = await this.getSession();
    if (!session) throw new Error('Sesi tidak ditemukan.');

    const db = readDb();
    db.credentials[session.userId] = await hashLocalPassword(newPassword);
    writeDb(db);
  }

  async fetchAll(): Promise<SnapshotData> {
    const db = readDb();
    const nowMs = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const purgedIds = new Set<string>();
    const keptTasks = db.tasks.filter((t) => {
      if (!t.dihapusPada) return true;
      const keep = nowMs - new Date(t.dihapusPada).getTime() < thirtyDaysMs;
      if (!keep) purgedIds.add(t.id);
      return keep;
    });

    if (purgedIds.size > 0) {
      db.tasks = keptTasks;
      db.taskCompletions = db.taskCompletions.filter((c) => !purgedIds.has(c.tugasId));
      db.subtasks = db.subtasks.filter((s) => !purgedIds.has(s.tugasId));
      writeDb(db);
    }

    return {
      profiles: db.profiles,
      semesters: db.semesters,
      courses: db.courses,
      schedules: db.schedules,
      tasks: db.tasks,
      taskCompletions: db.taskCompletions,
      subtasks: db.subtasks
    };
  }

  async updateProfileSettings(
    userId: string,
    patch: Partial<Pick<UserProfile, 'jamRingkasanPagi' | 'pengingatAktif' | 'pengingatJadwalAktif'>>
  ): Promise<UserProfile> {
    const db = readDb();
    const idx = db.profiles.findIndex((p) => p.id === userId);
    if (idx === -1) throw new Error('Profil tidak ditemukan.');
    db.profiles[idx] = { ...db.profiles[idx], ...patch };
    writeDb(db);
    return db.profiles[idx];
  }

  async updateDisplayName(userId: string, namaTampil: string): Promise<UserProfile> {
    const clean = namaTampil.trim();
    if (clean.length < 2) {
      throw new Error('Nama tampil minimal 2 karakter.');
    }
    if (clean.length > 60) {
      throw new Error('Nama tampil maksimal 60 karakter.');
    }

    const db = readDb();
    const idx = db.profiles.findIndex((p) => p.id === userId);
    if (idx === -1) throw new Error('Profil tidak ditemukan.');
    db.profiles[idx] = { ...db.profiles[idx], namaTampil: clean };
    writeDb(db);

    const activeSession = await this.getSession();
    if (activeSession && activeSession.userId === userId) {
      localStorage.setItem(
        DEMO_SESSION_KEY,
        JSON.stringify({ ...activeSession, namaTampil: clean })
      );
    }

    return db.profiles[idx];
  }

  private async assertLocalAdmin(): Promise<{ session: AppSession; db: DemoDbState }> {
    const activeSession = await this.getSession();
    const db = readDb();
    const configuredAdmins = getConfiguredAdminUsernames();
    const isAdmin = Boolean(
      activeSession &&
        (configuredAdmins.length > 0
          ? configuredAdmins.includes(activeSession.username.toLowerCase())
          : db.profiles[0]?.id === activeSession.userId)
    );
    if (!activeSession || !isAdmin) {
      throw new Error('Hanya akun admin yang dapat mengelola user.');
    }
    return { session: activeSession, db };
  }

  async createMemberAccount(input: CreateMemberInput): Promise<UserProfile> {
    const { db } = await this.assertLocalAdmin();
    const validated = validateCreateMemberInput(input);

    if (db.profiles.some((p) => p.username.toLowerCase() === validated.username)) {
      throw new Error('Username sudah terdaftar di perangkat ini.');
    }

    const userId = makeId('user');
    const credential = await hashLocalPassword(validated.password);
    const created: UserProfile = {
      id: userId,
      username: validated.username,
      namaTampil: validated.namaTampil,
      jamRingkasanPagi: '07:00',
      pengingatAktif: true,
      pengingatJadwalAktif: true
    };
    db.profiles.push(created);
    db.credentials[userId] = credential;
    writeDb(db);
    return created;
  }

  async updateMemberAccount(input: UpdateMemberInput): Promise<UserProfile> {
    const { session: activeSession, db } = await this.assertLocalAdmin();
    const validated = validateUpdateMemberInput(input);

    const idx = db.profiles.findIndex((p) => p.id === validated.userId);
    if (idx === -1) {
      throw new Error('User tidak ditemukan.');
    }

    const configuredAdmins = getConfiguredAdminUsernames();
    if (
      validated.userId === activeSession.userId &&
      configuredAdmins.length > 0 &&
      !configuredAdmins.includes(validated.username)
    ) {
      throw new Error('Username akun admin aktif tidak dapat diubah keluar dari daftar admin.');
    }

    const current = db.profiles[idx];
    if (
      validated.username !== current.username.toLowerCase() &&
      db.profiles.some(
        (p) => p.id !== validated.userId && p.username.toLowerCase() === validated.username
      )
    ) {
      throw new Error('Username sudah dipakai user lain.');
    }

    const updated: UserProfile = {
      ...current,
      username: validated.username,
      namaTampil: validated.namaTampil
    };
    db.profiles[idx] = updated;

    if (validated.password !== undefined) {
      db.credentials[validated.userId] = await hashLocalPassword(validated.password);
    }
    writeDb(db);

    if (activeSession.userId === updated.id) {
      localStorage.setItem(
        DEMO_SESSION_KEY,
        JSON.stringify({
          ...activeSession,
          username: updated.username,
          namaTampil: updated.namaTampil
        })
      );
    }

    return updated;
  }

  async deleteMemberAccount(userId: string): Promise<void> {
    const { session: activeSession, db } = await this.assertLocalAdmin();
    if (userId === activeSession.userId) {
      throw new Error('Tidak dapat menghapus akun yang sedang aktif.');
    }

    const exists = db.profiles.some((p) => p.id === userId);
    if (!exists) {
      throw new Error('User tidak ditemukan.');
    }

    db.profiles = db.profiles.filter((p) => p.id !== userId);
    delete db.credentials[userId];
    db.taskCompletions = db.taskCompletions.filter((c) => c.userId !== userId);
    db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.userId !== userId);
    db.tasks = db.tasks.map((t) => ({
      ...t,
      dibuatOleh: t.dibuatOleh === userId ? null : t.dibuatOleh,
      diubahOleh: t.diubahOleh === userId ? null : t.diubahOleh
    }));
    writeDb(db);
  }

  async createSemester(input: {
    nama: string;
    mulai: string;
    selesai: string;
    aktif: boolean;
  }): Promise<Semester> {
    const db = readDb();
    if (input.aktif) {
      db.semesters = db.semesters.map((s) => ({ ...s, aktif: false }));
    }
    const created: Semester = {
      id: makeId('sem'),
      nama: input.nama.trim(),
      mulai: input.mulai,
      selesai: input.selesai,
      aktif: input.aktif
    };
    db.semesters.unshift(created);
    writeDb(db);
    return created;
  }

  async setActiveSemester(semesterId: string): Promise<void> {
    const db = readDb();
    db.semesters = db.semesters.map((s) => ({ ...s, aktif: s.id === semesterId }));
    writeDb(db);
  }

  async createCourse(input: CourseInput): Promise<{ course: Course; schedules: ClassSchedule[] }> {
    const db = readDb();
    const course: Course = {
      id: makeId('mk'),
      semesterId: input.semesterId,
      nama: input.nama.trim(),
      kode: input.kode.trim(),
      dosen: input.dosen.trim(),
      warna: input.warna
    };
    const schedules: ClassSchedule[] = input.schedules.map((s) => ({
      id: makeId('sch'),
      mataKuliahId: course.id,
      hari: s.hari,
      jamMulai: s.jamMulai,
      jamSelesai: s.jamSelesai
    }));
    db.courses.push(course);
    db.schedules.push(...schedules);
    writeDb(db);
    return { course, schedules };
  }

  async updateCourse(
    courseId: string,
    input: CourseInput
  ): Promise<{ course: Course; schedules: ClassSchedule[] }> {
    const db = readDb();
    const idx = db.courses.findIndex((c) => c.id === courseId);
    if (idx === -1) throw new Error('Mata kuliah tidak ditemukan.');
    const course: Course = {
      id: courseId,
      semesterId: input.semesterId,
      nama: input.nama.trim(),
      kode: input.kode.trim(),
      dosen: input.dosen.trim(),
      warna: input.warna
    };
    db.courses[idx] = course;
    db.schedules = db.schedules.filter((s) => s.mataKuliahId !== courseId);
    const schedules: ClassSchedule[] = input.schedules.map((s) => ({
      id: makeId('sch'),
      mataKuliahId: courseId,
      hari: s.hari,
      jamMulai: s.jamMulai,
      jamSelesai: s.jamSelesai
    }));
    db.schedules.push(...schedules);
    writeDb(db);
    return { course, schedules };
  }

  async deleteCourse(courseId: string): Promise<void> {
    const db = readDb();
    db.courses = db.courses.filter((c) => c.id !== courseId);
    db.schedules = db.schedules.filter((s) => s.mataKuliahId !== courseId);
    db.tasks = db.tasks.map((t) => (t.mataKuliahId === courseId ? { ...t, mataKuliahId: null } : t));
    writeDb(db);
  }

  async createTask(input: TaskInput, actorUserId: string): Promise<Task> {
    const db = readDb();
    const nowIso = new Date().toISOString();
    const task: Task = {
      id: makeId('task'),
      mataKuliahId: input.mataKuliahId,
      judul: input.judul.trim(),
      jenis: input.jenis,
      catatan: input.catatan,
      deadline: input.deadline,
      prioritas: input.prioritas,
      status: 'Belum Mulai',
      links: input.links.filter((l) => l.trim().length > 0),
      pengingatMenit: input.pengingatMenit,
      dibuatOleh: actorUserId,
      diubahOleh: actorUserId,
      dibuatPada: nowIso,
      diubahPada: nowIso,
      dihapusPada: null
    };
    db.tasks.unshift(task);
    if (input.status === 'Selesai') {
      db.taskCompletions.push({ tugasId: task.id, userId: actorUserId, selesaiPada: nowIso });
    }
    writeDb(db);
    return task;
  }

  async updateTask(
    taskId: string,
    patch: Partial<TaskInput>,
    actorUserId: string
  ): Promise<Task> {
    const db = readDb();
    const idx = db.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) throw new Error('Tugas tidak ditemukan.');
    const current = db.tasks[idx];
    const updated: Task = {
      ...current,
      mataKuliahId: patch.mataKuliahId !== undefined ? patch.mataKuliahId : current.mataKuliahId,
      judul: patch.judul !== undefined ? patch.judul.trim() : current.judul,
      jenis: patch.jenis ?? current.jenis,
      catatan: patch.catatan ?? current.catatan,
      deadline: patch.deadline ?? current.deadline,
      prioritas: patch.prioritas ?? current.prioritas,
      status: current.status === 'Selesai' ? 'Belum Mulai' : current.status,
      links: patch.links !== undefined ? patch.links.filter((l) => l.trim().length > 0) : current.links,
      pengingatMenit: patch.pengingatMenit ?? current.pengingatMenit,
      diubahOleh: actorUserId,
      diubahPada: new Date().toISOString()
    };
    db.tasks[idx] = updated;
    writeDb(db);
    return updated;
  }

  async setTaskCompletion(
    taskId: string,
    userId: string,
    completed: boolean
  ): Promise<TaskCompletion | null> {
    const db = readDb();
    const taskExists = db.tasks.some((t) => t.id === taskId);
    if (!taskExists) throw new Error('Tugas tidak ditemukan.');

    db.taskCompletions = db.taskCompletions.filter(
      (c) => !(c.tugasId === taskId && c.userId === userId)
    );

    if (completed) {
      const record: TaskCompletion = {
        tugasId: taskId,
        userId,
        selesaiPada: new Date().toISOString()
      };
      db.taskCompletions.push(record);
      writeDb(db);
      return record;
    }

    writeDb(db);
    return null;
  }

  async softDeleteTask(taskId: string, actorUserId: string): Promise<Task> {
    const db = readDb();
    const idx = db.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) throw new Error('Tugas tidak ditemukan.');
    const nowIso = new Date().toISOString();
    db.tasks[idx] = {
      ...db.tasks[idx],
      dihapusPada: nowIso,
      diubahOleh: actorUserId,
      diubahPada: nowIso
    };
    writeDb(db);
    return db.tasks[idx];
  }

  async restoreTask(taskId: string, actorUserId: string): Promise<Task> {
    const db = readDb();
    const idx = db.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) throw new Error('Tugas tidak ditemukan.');
    db.tasks[idx] = {
      ...db.tasks[idx],
      dihapusPada: null,
      diubahOleh: actorUserId,
      diubahPada: new Date().toISOString()
    };
    writeDb(db);
    return db.tasks[idx];
  }

  async permanentlyDeleteTask(taskId: string): Promise<void> {
    const db = readDb();
    db.tasks = db.tasks.filter((t) => t.id !== taskId);
    db.taskCompletions = db.taskCompletions.filter((c) => c.tugasId !== taskId);
    db.subtasks = db.subtasks.filter((s) => s.tugasId !== taskId);
    writeDb(db);
  }

  async createSubtask(tugasId: string, teks: string, urutan: number): Promise<Subtask> {
    const db = readDb();
    const sub: Subtask = {
      id: makeId('sub'),
      tugasId,
      teks: teks.trim(),
      selesai: false,
      urutan
    };
    db.subtasks.push(sub);
    writeDb(db);
    return sub;
  }

  async toggleSubtask(subtaskId: string, selesai: boolean): Promise<Subtask> {
    const db = readDb();
    const idx = db.subtasks.findIndex((s) => s.id === subtaskId);
    if (idx === -1) throw new Error('Subtugas tidak ditemukan.');
    db.subtasks[idx] = { ...db.subtasks[idx], selesai };
    writeDb(db);
    return db.subtasks[idx];
  }

  async deleteSubtask(subtaskId: string): Promise<void> {
    const db = readDb();
    db.subtasks = db.subtasks.filter((s) => s.id !== subtaskId);
    writeDb(db);
  }

  async savePushSubscription(
    userId: string,
    subscription: { endpoint: string; p256dh: string; auth: string; perangkat: string }
  ): Promise<void> {
    const db = readDb();
    const existingIdx = db.pushSubscriptions.findIndex((p) => p.endpoint === subscription.endpoint);
    const record: PushSubscriptionRecord = {
      id: existingIdx >= 0 ? db.pushSubscriptions[existingIdx].id : makeId('push'),
      userId,
      endpoint: subscription.endpoint,
      kunci: { p256dh: subscription.p256dh, auth: subscription.auth },
      perangkat: subscription.perangkat
    };
    if (existingIdx >= 0) {
      db.pushSubscriptions[existingIdx] = record;
    } else {
      db.pushSubscriptions.push(record);
    }
    writeDb(db);
  }

  async removePushSubscription(userId: string, endpoint: string): Promise<void> {
    const db = readDb();
    db.pushSubscriptions = db.pushSubscriptions.filter(
      (p) => !(p.userId === userId && p.endpoint === endpoint)
    );
    writeDb(db);
  }

  async exportBackup(): Promise<BackupPayload> {
    const db = readDb();
    return createBackupPayload({
      semesters: db.semesters,
      courses: db.courses,
      schedules: db.schedules,
      tasks: db.tasks,
      subtasks: db.subtasks,
      taskCompletions: db.taskCompletions
    });
  }

  async restoreBackup(payload: BackupPayload, actorUserId: string): Promise<void> {
    const db = readDb();
    db.semesters = payload.semesters;
    db.courses = payload.courses;
    db.schedules = payload.schedules;
    db.tasks = payload.tasks.map((t) => ({
      ...t,
      status: t.status === 'Selesai' ? 'Belum Mulai' : t.status,
      diubahOleh: t.diubahOleh ?? actorUserId
    }));
    db.subtasks = payload.subtasks;

    const taskIds = new Set(payload.tasks.map((t) => t.id));
    if (Array.isArray(payload.taskCompletions) && payload.taskCompletions.length > 0) {
      db.taskCompletions = payload.taskCompletions.filter((c) => taskIds.has(c.tugasId));
    } else {
      db.taskCompletions = payload.tasks
        .filter((t) => t.status === 'Selesai')
        .map((t) => ({
          tugasId: t.id,
          userId: actorUserId,
          selesaiPada: t.diubahPada || new Date().toISOString()
        }));
    }
    writeDb(db);
  }
}
