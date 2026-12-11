import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AppSession,
  BackupPayload,
  ClassSchedule,
  Course,
  CourseColorKey,
  CourseInput,
  ReminderOffsetMinutes,
  Semester,
  Subtask,
  Task,
  TaskCompletion,
  TaskInput,
  TaskPriority,
  TaskStatus,
  TaskType,
  UserProfile
} from '../types/domain';
import { createBackupPayload } from '../core/backupSchema';
import { LocalDemoAdapter } from './localDemoAdapter';
import {
  usernameToInternalEmail,
  validateCreateMemberInput,
  validateUpdateMemberInput,
  type CreateMemberInput,
  type KumiRepository,
  type SnapshotData,
  type UpdateMemberInput
} from './repository';

interface ProfileDbRow {
  id: string;
  username: string;
  nama_tampil: string;
  jam_ringkasan_pagi: string;
  pengingat_aktif: boolean;
  pengingat_jadwal_aktif: boolean;
}

interface SemesterDbRow {
  id: string;
  nama: string;
  mulai: string;
  selesai: string;
  aktif: boolean;
}

interface CourseDbRow {
  id: string;
  semester_id: string;
  nama: string;
  kode: string;
  dosen: string;
  warna: CourseColorKey;
}

interface ScheduleDbRow {
  id: string;
  mata_kuliah_id: string;
  hari: number;
  jam_mulai: string;
  jam_selesai: string;
}

interface TaskDbRow {
  id: string;
  mata_kuliah_id: string | null;
  judul: string;
  jenis: TaskType;
  catatan: string;
  deadline: string;
  prioritas: TaskPriority;
  status: TaskStatus;
  link: string[] | null;
  pengingat_menit: ReminderOffsetMinutes[] | null;
  dibuat_oleh: string | null;
  diubah_oleh: string | null;
  dibuat_pada: string;
  diubah_pada: string;
  dihapus_pada: string | null;
}

interface SubtaskDbRow {
  id: string;
  tugas_id: string;
  teks: string;
  selesai: boolean;
  urutan: number;
}

interface TaskCompletionDbRow {
  tugas_id: string;
  user_id: string;
  selesai_pada: string;
}

function mapProfile(row: ProfileDbRow): UserProfile {
  return {
    id: row.id,
    username: row.username,
    namaTampil: row.nama_tampil,
    jamRingkasanPagi: (row.jam_ringkasan_pagi ?? '07:00').slice(0, 5),
    pengingatAktif: row.pengingat_aktif,
    pengingatJadwalAktif: row.pengingat_jadwal_aktif
  };
}

function mapSemester(row: SemesterDbRow): Semester {
  return {
    id: row.id,
    nama: row.nama,
    mulai: row.mulai,
    selesai: row.selesai,
    aktif: row.aktif
  };
}

function mapCourse(row: CourseDbRow): Course {
  return {
    id: row.id,
    semesterId: row.semester_id,
    nama: row.nama,
    kode: row.kode,
    dosen: row.dosen,
    warna: row.warna
  };
}

function mapSchedule(row: ScheduleDbRow): ClassSchedule {
  return {
    id: row.id,
    mataKuliahId: row.mata_kuliah_id,
    hari: row.hari,
    jamMulai: row.jam_mulai.slice(0, 5),
    jamSelesai: row.jam_selesai.slice(0, 5)
  };
}

function mapTask(row: TaskDbRow): Task {
  return {
    id: row.id,
    mataKuliahId: row.mata_kuliah_id,
    judul: row.judul,
    jenis: row.jenis,
    catatan: row.catatan ?? '',
    deadline: row.deadline,
    prioritas: row.prioritas,
    status: row.status,
    links: Array.isArray(row.link) ? row.link : [],
    pengingatMenit: Array.isArray(row.pengingat_menit)
      ? row.pengingat_menit.filter((m): m is ReminderOffsetMinutes => m === 4320 || m === 1440)
      : [4320, 1440],
    dibuatOleh: row.dibuat_oleh,
    diubahOleh: row.diubah_oleh,
    dibuatPada: row.dibuat_pada,
    diubahPada: row.diubah_pada,
    dihapusPada: row.dihapus_pada
  };
}

function mapSubtask(row: SubtaskDbRow): Subtask {
  return {
    id: row.id,
    tugasId: row.tugas_id,
    teks: row.teks,
    selesai: row.selesai,
    urutan: row.urutan
  };
}

function mapTaskCompletion(row: TaskCompletionDbRow): TaskCompletion {
  return {
    tugasId: row.tugas_id,
    userId: row.user_id,
    selesaiPada: row.selesai_pada
  };
}

function formatCompletionError(err: { code?: string; message?: string } | null): string {
  const msg = err?.message ?? '';
  if (
    err?.code === '42P01' ||
    err?.code === 'PGRST205' ||
    /tugas_selesai/i.test(msg)
  ) {
    return 'Tabel tugas_selesai belum ada di Supabase. Jalankan migrasi 202611210001_per_user_task_completion.sql di SQL Editor.';
  }
  return msg || 'Gagal memperbarui status selesai tugas.';
}

const CACHED_PROFILE_KEY = 'kumi_cached_profile_v1';

function readCachedProfile(userId: string): { userId: string; username: string; namaTampil: string } | null {
  try {
    const raw = localStorage.getItem(CACHED_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { userId?: string; username?: string; namaTampil?: string };
    if (parsed && parsed.userId === userId && parsed.username && parsed.namaTampil) {
      return {
        userId: parsed.userId,
        username: parsed.username,
        namaTampil: parsed.namaTampil
      };
    }
  } catch {
    // Ignore storage read failure.
  }
  return null;
}

function writeCachedProfile(profile: { userId: string; username: string; namaTampil: string } | null): void {
  try {
    if (!profile) {
      localStorage.removeItem(CACHED_PROFILE_KEY);
    } else {
      localStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(profile));
    }
  } catch {
    // Ignore storage write failure.
  }
}

export class SupabaseAdapter implements KumiRepository {
  readonly mode = 'supabase' as const;
  private readonly client: SupabaseClient;

  constructor(supabaseUrl: string, supabaseAnonKey: string) {
    this.client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    });
  }

  async getSession(): Promise<AppSession | null> {
    const { data: sessionData, error: sessionErr } = await this.client.auth.getSession();
    const user = sessionData?.session?.user;
    if (sessionErr || !user) {
      writeCachedProfile(null);
      return null;
    }

    const cached = readCachedProfile(user.id);
    if (cached) {
      return {
        userId: cached.userId,
        username: cached.username,
        namaTampil: cached.namaTampil,
        mode: 'supabase'
      };
    }

    const { data: profile, error: profileErr } = await this.client
      .from('profiles')
      .select('id, username, nama_tampil')
      .eq('id', user.id)
      .maybeSingle();

    if (profileErr || !profile) {
      return null;
    }

    const sessionProfile = {
      userId: profile.id as string,
      username: profile.username as string,
      namaTampil: profile.nama_tampil as string
    };
    writeCachedProfile(sessionProfile);

    return {
      ...sessionProfile,
      mode: 'supabase'
    };
  }

  async signInWithUsername(username: string, password: string): Promise<AppSession> {
    const clean = username.trim().toLowerCase();
    if (!clean) throw new Error('Isi username terlebih dahulu.');
    if (password.length < 10) throw new Error('Password minimal 10 karakter.');

    const email = usernameToInternalEmail(clean);
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      throw new Error('Username atau password salah.');
    }

    const { data: profile, error: profErr } = await this.client
      .from('profiles')
      .select('id, username, nama_tampil')
      .eq('id', data.user.id)
      .single();

    if (profErr || !profile) {
      await this.client.auth.signOut();
      throw new Error('Akun belum terdaftar di tabel profiles KuMi.');
    }

    const sessionProfile = {
      userId: profile.id as string,
      username: profile.username as string,
      namaTampil: profile.nama_tampil as string
    };
    writeCachedProfile(sessionProfile);

    return {
      ...sessionProfile,
      mode: 'supabase'
    };
  }

  async signOut(): Promise<void> {
    writeCachedProfile(null);
    await this.client.auth.signOut();
  }

  async changePassword(newPassword: string): Promise<void> {
    if (newPassword.length < 10) {
      throw new Error('Password baru minimal 10 karakter.');
    }
    const { error } = await this.client.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(error.message || 'Gagal mengganti password.');
    }
  }

  async fetchAll(): Promise<SnapshotData> {
    const [
      profilesRes,
      semestersRes,
      coursesRes,
      schedulesRes,
      tasksRes,
      completionsRes,
      subtasksRes
    ] = await Promise.all([
      this.client.from('profiles').select('*').order('username'),
      this.client.from('semester').select('*').order('mulai', { ascending: false }),
      this.client.from('mata_kuliah').select('*').order('nama'),
      this.client.from('jadwal_kuliah').select('*').order('hari').order('jam_mulai'),
      this.client.from('tugas').select('*').order('deadline', { ascending: true }),
      this.client.from('tugas_selesai').select('*'),
      this.client.from('subtugas').select('*').order('urutan', { ascending: true })
    ]);

    if (completionsRes.error) {
      throw new Error(formatCompletionError(completionsRes.error));
    }

    const firstError =
      profilesRes.error ||
      semestersRes.error ||
      coursesRes.error ||
      schedulesRes.error ||
      tasksRes.error ||
      subtasksRes.error;

    if (firstError) {
      throw new Error(firstError.message || 'Gagal memuat data dari server.');
    }

    return {
      profiles: ((profilesRes.data ?? []) as ProfileDbRow[]).map(mapProfile),
      semesters: ((semestersRes.data ?? []) as SemesterDbRow[]).map(mapSemester),
      courses: ((coursesRes.data ?? []) as CourseDbRow[]).map(mapCourse),
      schedules: ((schedulesRes.data ?? []) as ScheduleDbRow[]).map(mapSchedule),
      tasks: ((tasksRes.data ?? []) as TaskDbRow[]).map(mapTask),
      taskCompletions: ((completionsRes.data ?? []) as TaskCompletionDbRow[]).map(mapTaskCompletion),
      subtasks: ((subtasksRes.data ?? []) as SubtaskDbRow[]).map(mapSubtask)
    };
  }

  async updateProfileSettings(
    userId: string,
    patch: Partial<Pick<UserProfile, 'jamRingkasanPagi' | 'pengingatAktif' | 'pengingatJadwalAktif'>>
  ): Promise<UserProfile> {
    const payload: Record<string, unknown> = {};
    if (patch.jamRingkasanPagi !== undefined) payload.jam_ringkasan_pagi = patch.jamRingkasanPagi;
    if (patch.pengingatAktif !== undefined) payload.pengingat_aktif = patch.pengingatAktif;
    if (patch.pengingatJadwalAktif !== undefined) {
      payload.pengingat_jadwal_aktif = patch.pengingatJadwalAktif;
    }

    const { data, error } = await this.client
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Gagal memperbarui pengaturan.');
    return mapProfile(data as ProfileDbRow);
  }

  async updateDisplayName(userId: string, namaTampil: string): Promise<UserProfile> {
    const clean = namaTampil.trim();
    if (clean.length < 2) {
      throw new Error('Nama tampil minimal 2 karakter.');
    }
    if (clean.length > 60) {
      throw new Error('Nama tampil maksimal 60 karakter.');
    }

    const { data, error } = await this.client
      .from('profiles')
      .update({ nama_tampil: clean })
      .eq('id', userId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Gagal memperbarui nama akun.');
    const mapped = mapProfile(data as ProfileDbRow);
    writeCachedProfile({
      userId: mapped.id,
      username: mapped.username,
      namaTampil: mapped.namaTampil
    });
    return mapped;
  }

  private async invokeAdminUserFunction<TResponse>(
    body: Record<string, unknown>,
    fallbackError: string
  ): Promise<TResponse> {
    const { data, error } = await this.client.functions.invoke('admin-create-user', { body });
    if (error) {
      let message = error.message || fallbackError;
      const ctx = (error as { context?: { json?: () => Promise<{ error?: string }> } }).context;
      if (ctx && typeof ctx.json === 'function') {
        try {
          const parsed = await ctx.json();
          if (parsed?.error) message = parsed.error;
        } catch {
          // Keep default error message.
        }
      }
      throw new Error(message);
    }
    return data as TResponse;
  }

  async createMemberAccount(input: CreateMemberInput): Promise<UserProfile> {
    const validated = validateCreateMemberInput(input);
    const data = await this.invokeAdminUserFunction<{ profile?: ProfileDbRow }>(
      {
        action: 'create',
        username: validated.username,
        password: validated.password,
        namaTampil: validated.namaTampil
      },
      'Gagal menambahkan user baru.'
    );
    if (!data?.profile) {
      throw new Error('Respons server tidak menyertakan profil user baru.');
    }
    return mapProfile(data.profile);
  }

  async updateMemberAccount(input: UpdateMemberInput): Promise<UserProfile> {
    const validated = validateUpdateMemberInput(input);
    const data = await this.invokeAdminUserFunction<{ profile?: ProfileDbRow }>(
      {
        action: 'update',
        userId: validated.userId,
        username: validated.username,
        namaTampil: validated.namaTampil,
        password: validated.password
      },
      'Gagal memperbarui data user.'
    );
    if (!data?.profile) {
      throw new Error('Respons server tidak menyertakan profil user yang diperbarui.');
    }
    const mapped = mapProfile(data.profile);
    if (readCachedProfile(mapped.id)) {
      writeCachedProfile({
        userId: mapped.id,
        username: mapped.username,
        namaTampil: mapped.namaTampil
      });
    }
    return mapped;
  }

  async deleteMemberAccount(userId: string): Promise<void> {
    const cleanId = userId.trim();
    if (!cleanId) throw new Error('ID user wajib diisi.');
    await this.invokeAdminUserFunction<{ deletedUserId?: string }>(
      {
        action: 'delete',
        userId: cleanId
      },
      'Gagal menghapus user.'
    );
  }

  async createSemester(input: {
    nama: string;
    mulai: string;
    selesai: string;
    aktif: boolean;
  }): Promise<Semester> {
    if (input.aktif) {
      await this.client.from('semester').update({ aktif: false }).eq('aktif', true);
    }
    const { data, error } = await this.client
      .from('semester')
      .insert({
        nama: input.nama.trim(),
        mulai: input.mulai,
        selesai: input.selesai,
        aktif: input.aktif
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Gagal menambah semester.');
    return mapSemester(data as SemesterDbRow);
  }

  async setActiveSemester(semesterId: string): Promise<void> {
    await this.client.from('semester').update({ aktif: false }).neq('id', semesterId);
    const { error } = await this.client
      .from('semester')
      .update({ aktif: true })
      .eq('id', semesterId);
    if (error) throw new Error(error.message);
  }

  async createCourse(input: CourseInput): Promise<{ course: Course; schedules: ClassSchedule[] }> {
    const { data, error } = await this.client
      .from('mata_kuliah')
      .insert({
        semester_id: input.semesterId,
        nama: input.nama.trim(),
        kode: input.kode.trim(),
        dosen: input.dosen.trim(),
        warna: input.warna
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Gagal menambah mata kuliah.');
    const course = mapCourse(data as CourseDbRow);

    let schedules: ClassSchedule[] = [];
    if (input.schedules.length > 0) {
      const { data: schedRows, error: schedErr } = await this.client
        .from('jadwal_kuliah')
        .insert(
          input.schedules.map((s) => ({
            mata_kuliah_id: course.id,
            hari: s.hari,
            jam_mulai: s.jamMulai,
            jam_selesai: s.jamSelesai
          }))
        )
        .select('*');
      if (schedErr) throw new Error(schedErr.message);
      schedules = ((schedRows ?? []) as ScheduleDbRow[]).map(mapSchedule);
    }

    return { course, schedules };
  }

  async updateCourse(
    courseId: string,
    input: CourseInput
  ): Promise<{ course: Course; schedules: ClassSchedule[] }> {
    const { data, error } = await this.client
      .from('mata_kuliah')
      .update({
        semester_id: input.semesterId,
        nama: input.nama.trim(),
        kode: input.kode.trim(),
        dosen: input.dosen.trim(),
        warna: input.warna
      })
      .eq('id', courseId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Gagal mengubah mata kuliah.');

    await this.client.from('jadwal_kuliah').delete().eq('mata_kuliah_id', courseId);

    let schedules: ClassSchedule[] = [];
    if (input.schedules.length > 0) {
      const { data: schedRows, error: schedErr } = await this.client
        .from('jadwal_kuliah')
        .insert(
          input.schedules.map((s) => ({
            mata_kuliah_id: courseId,
            hari: s.hari,
            jam_mulai: s.jamMulai,
            jam_selesai: s.jamSelesai
          }))
        )
        .select('*');
      if (schedErr) throw new Error(schedErr.message);
      schedules = ((schedRows ?? []) as ScheduleDbRow[]).map(mapSchedule);
    }

    return { course: mapCourse(data as CourseDbRow), schedules };
  }

  async deleteCourse(courseId: string): Promise<void> {
    const { error } = await this.client.from('mata_kuliah').delete().eq('id', courseId);
    if (error) throw new Error(error.message);
  }

  async createTask(input: TaskInput, actorUserId: string): Promise<Task> {
    const { data, error } = await this.client
      .from('tugas')
      .insert({
        mata_kuliah_id: input.mataKuliahId,
        judul: input.judul.trim(),
        jenis: input.jenis,
        catatan: input.catatan,
        deadline: input.deadline,
        prioritas: input.prioritas,
        status: 'Belum Mulai',
        link: input.links.filter((l) => l.trim().length > 0),
        pengingat_menit: input.pengingatMenit,
        dibuat_oleh: actorUserId,
        diubah_oleh: actorUserId
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Gagal membuat tugas.');
    const created = mapTask(data as TaskDbRow);
    if (input.status === 'Selesai') {
      await this.setTaskCompletion(created.id, actorUserId, true);
    }
    return created;
  }

  async updateTask(
    taskId: string,
    patch: Partial<TaskInput>,
    actorUserId: string
  ): Promise<Task> {
    // Shared task edits never mutate global completion status; completion lives in tugas_selesai.
    const payload: Record<string, unknown> = { diubah_oleh: actorUserId };
    if (patch.mataKuliahId !== undefined) payload.mata_kuliah_id = patch.mataKuliahId;
    if (patch.judul !== undefined) payload.judul = patch.judul.trim();
    if (patch.jenis !== undefined) payload.jenis = patch.jenis;
    if (patch.catatan !== undefined) payload.catatan = patch.catatan;
    if (patch.deadline !== undefined) payload.deadline = patch.deadline;
    if (patch.prioritas !== undefined) payload.prioritas = patch.prioritas;
    if (patch.links !== undefined) payload.link = patch.links.filter((l) => l.trim().length > 0);
    if (patch.pengingatMenit !== undefined) payload.pengingat_menit = patch.pengingatMenit;

    const { data, error } = await this.client
      .from('tugas')
      .update(payload)
      .eq('id', taskId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Gagal memperbarui tugas.');
    return mapTask(data as TaskDbRow);
  }

  async setTaskCompletion(
    taskId: string,
    userId: string,
    completed: boolean
  ): Promise<TaskCompletion | null> {
    if (completed) {
      const { data, error } = await this.client
        .from('tugas_selesai')
        .upsert(
          {
            tugas_id: taskId,
            user_id: userId,
            selesai_pada: new Date().toISOString()
          },
          { onConflict: 'tugas_id,user_id' }
        )
        .select('*')
        .single();

      if (error || !data) throw new Error(formatCompletionError(error));
      return mapTaskCompletion(data as TaskCompletionDbRow);
    }

    const { error } = await this.client
      .from('tugas_selesai')
      .delete()
      .eq('tugas_id', taskId)
      .eq('user_id', userId);

    if (error) throw new Error(formatCompletionError(error));
    return null;
  }

  async softDeleteTask(taskId: string, actorUserId: string): Promise<Task> {
    const { data, error } = await this.client
      .from('tugas')
      .update({
        dihapus_pada: new Date().toISOString(),
        diubah_oleh: actorUserId
      })
      .eq('id', taskId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Gagal menghapus tugas.');
    return mapTask(data as TaskDbRow);
  }

  async restoreTask(taskId: string, actorUserId: string): Promise<Task> {
    const { data, error } = await this.client
      .from('tugas')
      .update({
        dihapus_pada: null,
        diubah_oleh: actorUserId
      })
      .eq('id', taskId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Gagal memulihkan tugas.');
    return mapTask(data as TaskDbRow);
  }

  async permanentlyDeleteTask(taskId: string): Promise<void> {
    const { error } = await this.client.from('tugas').delete().eq('id', taskId);
    if (error) throw new Error(error.message);
  }

  async createSubtask(tugasId: string, teks: string, urutan: number): Promise<Subtask> {
    const { data, error } = await this.client
      .from('subtugas')
      .insert({ tugas_id: tugasId, teks: teks.trim(), selesai: false, urutan })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Gagal menambah subtugas.');
    return mapSubtask(data as SubtaskDbRow);
  }

  async toggleSubtask(subtaskId: string, selesai: boolean): Promise<Subtask> {
    const { data, error } = await this.client
      .from('subtugas')
      .update({ selesai })
      .eq('id', subtaskId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Gagal mengubah subtugas.');
    return mapSubtask(data as SubtaskDbRow);
  }

  async deleteSubtask(subtaskId: string): Promise<void> {
    const { error } = await this.client.from('subtugas').delete().eq('id', subtaskId);
    if (error) throw new Error(error.message);
  }

  async savePushSubscription(
    userId: string,
    subscription: { endpoint: string; p256dh: string; auth: string; perangkat: string }
  ): Promise<void> {
    const { error } = await this.client.from('langganan_push').upsert(
      {
        user_id: userId,
        endpoint: subscription.endpoint,
        kunci: { p256dh: subscription.p256dh, auth: subscription.auth },
        perangkat: subscription.perangkat
      },
      { onConflict: 'endpoint' }
    );
    if (error) throw new Error(error.message);
  }

  async removePushSubscription(userId: string, endpoint: string): Promise<void> {
    const { error } = await this.client
      .from('langganan_push')
      .delete()
      .eq('user_id', userId)
      .eq('endpoint', endpoint);
    if (error) throw new Error(error.message);
  }

  async exportBackup(): Promise<BackupPayload> {
    const snapshot = await this.fetchAll();
    return createBackupPayload({
      semesters: snapshot.semesters,
      courses: snapshot.courses,
      schedules: snapshot.schedules,
      tasks: snapshot.tasks,
      subtasks: snapshot.subtasks,
      taskCompletions: snapshot.taskCompletions
    });
  }

  async restoreBackup(payload: BackupPayload, actorUserId: string): Promise<void> {
    // Delete child tables before parents to satisfy foreign keys cleanly.
    const nilUuid = '00000000-0000-0000-0000-000000000000';
    await this.client.from('tugas_selesai').delete().eq('user_id', actorUserId);
    await this.client.from('subtugas').delete().neq('id', nilUuid);
    await this.client.from('tugas').delete().neq('id', nilUuid);
    await this.client.from('jadwal_kuliah').delete().neq('id', nilUuid);
    await this.client.from('mata_kuliah').delete().neq('id', nilUuid);
    await this.client.from('semester').delete().neq('id', nilUuid);

    if (payload.semesters.length > 0) {
      const { error } = await this.client.from('semester').insert(payload.semesters);
      if (error) throw new Error(error.message);
    }

    if (payload.courses.length > 0) {
      const { error } = await this.client.from('mata_kuliah').insert(
        payload.courses.map((c) => ({
          id: c.id,
          semester_id: c.semesterId,
          nama: c.nama,
          kode: c.kode,
          dosen: c.dosen,
          warna: c.warna
        }))
      );
      if (error) throw new Error(error.message);
    }

    if (payload.schedules.length > 0) {
      const { error } = await this.client.from('jadwal_kuliah').insert(
        payload.schedules.map((s) => ({
          id: s.id,
          mata_kuliah_id: s.mataKuliahId,
          hari: s.hari,
          jam_mulai: s.jamMulai,
          jam_selesai: s.jamSelesai
        }))
      );
      if (error) throw new Error(error.message);
    }

    const restoredTaskIds = new Set<string>();
    if (payload.tasks.length > 0) {
      const { data: profiles } = await this.client.from('profiles').select('id');
      const validIds = new Set((profiles ?? []).map((p) => p.id as string));

      const { error } = await this.client.from('tugas').insert(
        payload.tasks.map((t) => {
          restoredTaskIds.add(t.id);
          return {
            id: t.id,
            mata_kuliah_id: t.mataKuliahId,
            judul: t.judul,
            jenis: t.jenis,
            catatan: t.catatan,
            deadline: t.deadline,
            prioritas: t.prioritas,
            status: 'Belum Mulai',
            link: t.links,
            pengingat_menit: t.pengingatMenit,
            dibuat_oleh: t.dibuatOleh && validIds.has(t.dibuatOleh) ? t.dibuatOleh : actorUserId,
            diubah_oleh: t.diubahOleh && validIds.has(t.diubahOleh) ? t.diubahOleh : actorUserId,
            dibuat_pada: t.dibuatPada,
            diubah_pada: t.diubahPada,
            dihapus_pada: t.dihapusPada
          };
        })
      );
      if (error) throw new Error(error.message);
    }

    if (payload.subtasks.length > 0) {
      const { error } = await this.client.from('subtugas').insert(
        payload.subtasks.map((s) => ({
          id: s.id,
          tugas_id: s.tugasId,
          teks: s.teks,
          selesai: s.selesai,
          urutan: s.urutan
        }))
      );
      if (error) throw new Error(error.message);
    }

    const ownCompletions =
      Array.isArray(payload.taskCompletions) && payload.taskCompletions.length > 0
        ? payload.taskCompletions
            .filter((c) => c.userId === actorUserId && restoredTaskIds.has(c.tugasId))
            .map((c) => ({
              tugas_id: c.tugasId,
              user_id: actorUserId,
              selesai_pada: c.selesaiPada
            }))
        : payload.tasks
            .filter((t) => t.status === 'Selesai' && restoredTaskIds.has(t.id))
            .map((t) => ({
              tugas_id: t.id,
              user_id: actorUserId,
              selesai_pada: t.diubahPada || new Date().toISOString()
            }));

    if (ownCompletions.length > 0) {
      const { error } = await this.client
        .from('tugas_selesai')
        .upsert(ownCompletions, { onConflict: 'tugas_id,user_id' });
      if (error) throw new Error(formatCompletionError(error));
    }
  }
}

export function createRepository(): KumiRepository {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

  if (url && anonKey) {
    return new SupabaseAdapter(url, anonKey);
  }
  return new LocalDemoAdapter();
}
