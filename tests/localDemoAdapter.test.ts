import { beforeEach, describe, expect, it } from 'vitest';
import { LocalDemoAdapter } from '../src/data/localDemoAdapter';

const TEST_PW_A = 'sandi-uji-rina-2026';
const TEST_PW_B = 'sandi-uji-dimas-2026';
const TEST_PW_NEW = 'sandi-baru-pengujian-99';

describe('LocalDemoAdapter', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts with zero hardcoded accounts and authenticates user-registered accounts with PBKDF2', async () => {
    const repo = new LocalDemoAdapter();
    expect(await repo.listLocalAccounts()).toEqual([]);

    await expect(repo.signInWithUsername('rina', TEST_PW_A)).rejects.toThrow(/salah/i);
    await expect(
      repo.registerLocalAccount({ username: 'rina', namaTampil: 'Rina', password: 'short' })
    ).rejects.toThrow(/minimal 10/i);

    const rina = await repo.registerLocalAccount({
      username: 'Rina',
      namaTampil: 'Rina Putri',
      password: TEST_PW_A
    });
    expect(rina.username).toBe('rina');
    expect(rina.namaTampil).toBe('Rina Putri');

    await expect(
      repo.registerLocalAccount({
        username: 'rina',
        namaTampil: 'Duplikat',
        password: TEST_PW_B
      })
    ).rejects.toThrow(/sudah terdaftar/i);

    await repo.signOut();
    await expect(repo.signInWithUsername('rina', TEST_PW_B)).rejects.toThrow(/salah/i);

    const signedIn = await repo.signInWithUsername('rina', TEST_PW_A);
    expect(signedIn.userId).toBe(rina.userId);

    await repo.changePassword(TEST_PW_NEW);
    await repo.signOut();
    await expect(repo.signInWithUsername('rina', TEST_PW_A)).rejects.toThrow(/salah/i);
    const reSigned = await repo.signInWithUsername('rina', TEST_PW_NEW);
    expect(reSigned.userId).toBe(rina.userId);

    const snapshot = await repo.fetchAll();
    expect(snapshot.profiles).toHaveLength(1);
    expect(snapshot.courses.length).toBeGreaterThanOrEqual(4);
    expect(snapshot.tasks.length).toBeGreaterThanOrEqual(4);
  });

  it('supports task lifecycle, soft delete 30d restore, subtasks, courses, and backup/restore', async () => {
    const repo = new LocalDemoAdapter();
    const memberA = await repo.registerLocalAccount({
      username: 'rina',
      namaTampil: 'Rina Putri',
      password: TEST_PW_A
    });
    const memberB = await repo.registerLocalAccount({
      username: 'dimas',
      namaTampil: 'Dimas Pratama',
      password: TEST_PW_B
    });

    const initialSnap = await repo.fetchAll();
    const semesterId = initialSnap.semesters[0].id;

    const createdCourse = await repo.createCourse({
      semesterId,
      nama: 'Keamanan Informasi',
      kode: 'IF-405 · Kelas A',
      dosen: 'Dr. Hendra Wijaya',
      warna: 'plum',
      schedules: [
        { hari: 2, jamMulai: '08:00', jamSelesai: '09:40' },
        { hari: 5, jamMulai: '13:00', jamSelesai: '14:40' }
      ]
    });
    expect(createdCourse.schedules).toHaveLength(2);

    const createdTask = await repo.createTask(
      {
        mataKuliahId: createdCourse.course.id,
        judul: 'Audit Celah XSS',
        jenis: 'Proyek',
        catatan: 'Uji semua input form',
        deadline: '2026-11-28T15:59:00.000Z',
        prioritas: 'Tinggi',
        status: 'Belum Mulai',
        links: ['https://example.com/spec'],
        pengingatMenit: [4320, 1440]
      },
      memberA.userId
    );
    expect(createdTask.dibuatOleh).toBe(memberA.userId);

    const sub = await repo.createSubtask(createdTask.id, 'Cek sanitasi URL', 0);
    const toggledSub = await repo.toggleSubtask(sub.id, true);
    expect(toggledSub.selesai).toBe(true);

    const deleted = await repo.softDeleteTask(createdTask.id, memberA.userId);
    expect(deleted.dihapusPada).not.toBeNull();

    const restored = await repo.restoreTask(createdTask.id, memberB.userId);
    expect(restored.dihapusPada).toBeNull();
    expect(restored.diubahOleh).toBe(memberB.userId);

    const backup = await repo.exportBackup();
    await repo.permanentlyDeleteTask(createdTask.id);
    const afterPerm = await repo.fetchAll();
    expect(afterPerm.tasks.some((t) => t.id === createdTask.id)).toBe(false);

    await repo.restoreBackup(backup, memberA.userId);
    const afterRestore = await repo.fetchAll();
    expect(afterRestore.tasks.some((t) => t.id === createdTask.id)).toBe(true);
  });

  it('tracks task completion per account while keeping task list, edits, and schedules shared', async () => {
    const repo = new LocalDemoAdapter();
    const memberA = await repo.registerLocalAccount({
      username: 'rina',
      namaTampil: 'Rina Putri',
      password: TEST_PW_A
    });
    const memberB = await repo.registerLocalAccount({
      username: 'dimas',
      namaTampil: 'Dimas Pratama',
      password: TEST_PW_B
    });

    const sharedTask = await repo.createTask(
      {
        mataKuliahId: 'mk-rpl',
        judul: 'Makalah Desain Arsitektur',
        jenis: 'Makalah',
        catatan: 'Format PDF',
        deadline: '2026-12-01T15:59:00.000Z',
        prioritas: 'Sedang',
        status: 'Belum Mulai',
        links: [],
        pengingatMenit: [4320, 1440]
      },
      memberA.userId
    );

    const initialSnap = await repo.fetchAll();
    expect(initialSnap.tasks.some((t) => t.id === sharedTask.id)).toBe(true);
    expect(initialSnap.taskCompletions.some((c) => c.tugasId === sharedTask.id)).toBe(false);

    // Member A marks task complete -> ONLY Member A completes it; Member B still has it unfinished.
    await repo.setTaskCompletion(sharedTask.id, memberA.userId, true);
    let snap = await repo.fetchAll();
    expect(
      snap.taskCompletions.some((c) => c.tugasId === sharedTask.id && c.userId === memberA.userId)
    ).toBe(true);
    expect(
      snap.taskCompletions.some((c) => c.tugasId === sharedTask.id && c.userId === memberB.userId)
    ).toBe(false);
    expect(snap.tasks.find((t) => t.id === sharedTask.id)?.status).toBe('Belum Mulai');

    // Member B completes, Member A reopens -> Member B stays complete.
    await repo.setTaskCompletion(sharedTask.id, memberB.userId, true);
    await repo.setTaskCompletion(sharedTask.id, memberA.userId, false);
    snap = await repo.fetchAll();
    expect(
      snap.taskCompletions.some((c) => c.tugasId === sharedTask.id && c.userId === memberA.userId)
    ).toBe(false);
    expect(
      snap.taskCompletions.some((c) => c.tugasId === sharedTask.id && c.userId === memberB.userId)
    ).toBe(true);

    // Shared edit updates title without erasing Member B completion.
    await repo.updateTask(
      sharedTask.id,
      { judul: 'Makalah Desain Arsitektur Revisi', status: 'Belum Mulai' },
      memberA.userId
    );
    snap = await repo.fetchAll();
    expect(snap.tasks.find((t) => t.id === sharedTask.id)?.judul).toBe(
      'Makalah Desain Arsitektur Revisi'
    );
    expect(
      snap.taskCompletions.some((c) => c.tugasId === sharedTask.id && c.userId === memberB.userId)
    ).toBe(true);
    expect(
      snap.taskCompletions.some((c) => c.tugasId === sharedTask.id && c.userId === memberA.userId)
    ).toBe(false);

    // Backup/restore preserves per-account completions cleanly.
    const backup = await repo.exportBackup();
    expect(
      backup.taskCompletions?.some((c) => c.tugasId === sharedTask.id && c.userId === memberB.userId)
    ).toBe(true);

    await repo.permanentlyDeleteTask(sharedTask.id);
    snap = await repo.fetchAll();
    expect(snap.taskCompletions.some((c) => c.tugasId === sharedTask.id)).toBe(false);

    await repo.restoreBackup(backup, memberA.userId);
    snap = await repo.fetchAll();
    expect(
      snap.taskCompletions.some((c) => c.tugasId === sharedTask.id && c.userId === memberB.userId)
    ).toBe(true);
    expect(
      snap.taskCompletions.some((c) => c.tugasId === sharedTask.id && c.userId === memberA.userId)
    ).toBe(false);
  });

  it('migrates legacy demo localStorage status=Selesai into per-user taskCompletions', async () => {
    const repo = new LocalDemoAdapter();
    const memberA = await repo.registerLocalAccount({
      username: 'rina',
      namaTampil: 'Rina Putri',
      password: TEST_PW_A
    });
    const memberB = await repo.registerLocalAccount({
      username: 'dimas',
      namaTampil: 'Dimas Pratama',
      password: TEST_PW_B
    });

    await repo.fetchAll();
    const raw = JSON.parse(localStorage.getItem('kumi_public_demo_db_v1') || '{}') as Record<
      string,
      unknown
    >;
    delete raw.taskCompletions;
    const tasks = (raw.tasks as Array<Record<string, unknown>>) || [];
    tasks[0].status = 'Selesai';
    tasks[0].diubahOleh = memberB.userId;
    localStorage.setItem('kumi_public_demo_db_v1', JSON.stringify(raw));

    const migratedSnap = await repo.fetchAll();
    const migratedTaskId = String(tasks[0].id);
    expect(migratedSnap.tasks.find((t) => t.id === migratedTaskId)?.status).toBe('Belum Mulai');
    expect(
      migratedSnap.taskCompletions.some(
        (c) => c.tugasId === migratedTaskId && c.userId === memberB.userId
      )
    ).toBe(true);
    expect(
      migratedSnap.taskCompletions.some(
        (c) => c.tugasId === migratedTaskId && c.userId === memberA.userId
      )
    ).toBe(false);
  });
});
