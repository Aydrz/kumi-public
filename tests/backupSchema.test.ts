import { describe, expect, it } from 'vitest';
import {
  createBackupPayload,
  isBackupStale,
  parseAndValidateBackup
} from '../src/core/backupSchema';

describe('backupSchema', () => {
  it('creates and validates KuMi backup JSON', () => {
    const payload = createBackupPayload({
      exportedAt: '2026-11-19T05:00:00.000Z',
      semesters: [
        {
          id: 'sem-1',
          nama: 'Semester Ganjil',
          mulai: '2026-09-01',
          selesai: '2027-01-31',
          aktif: true
        }
      ],
      courses: [
        {
          id: 'mk-1',
          semesterId: 'sem-1',
          nama: 'Basis Data',
          kode: 'IF-302 · Kelas A',
          dosen: 'Dr. Rina Kusuma',
          warna: 'cobalt'
        }
      ],
      schedules: [
        { id: 'sch-1', mataKuliahId: 'mk-1', hari: 4, jamMulai: '08:30', jamSelesai: '10:30' }
      ],
      tasks: [
        {
          id: 't-1',
          mataKuliahId: 'mk-1',
          judul: 'Latihan Indexing',
          jenis: 'Tugas',
          catatan: 'Catatan',
          deadline: '2026-11-20T15:59:00.000Z',
          prioritas: 'Sedang',
          status: 'Belum Mulai',
          links: [],
          pengingatMenit: [4320, 1440],
          dibuatOleh: 'user-member-1',
          diubahOleh: 'user-member-1',
          dibuatPada: '2026-11-19T05:00:00.000Z',
          diubahPada: '2026-11-19T05:00:00.000Z',
          dihapusPada: null
        }
      ],
      subtasks: [{ id: 's-1', tugasId: 't-1', teks: 'Langkah 1', selesai: false, urutan: 0 }],
      taskCompletions: [
        { tugasId: 't-1', userId: 'user-member-1', selesaiPada: '2026-11-19T06:00:00.000Z' }
      ]
    });

    const parsed = parseAndValidateBackup(JSON.stringify(payload));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.payload.tasks).toHaveLength(1);
      expect(parsed.payload.subtasks[0].teks).toBe('Langkah 1');
      expect(parsed.payload.taskCompletions).toHaveLength(1);
      expect(parsed.payload.taskCompletions?.[0].userId).toBe('user-member-1');
    }
  });

  it('accepts legacy v1 backups without taskCompletions and rejects malformed taskCompletions', () => {
    const legacyJson = JSON.stringify({
      app: 'KuMi',
      version: 1,
      exportedAt: '2026-11-19T05:00:00.000Z',
      semesters: [],
      courses: [],
      schedules: [],
      tasks: [],
      subtasks: []
    });
    const parsedLegacy = parseAndValidateBackup(legacyJson);
    expect(parsedLegacy.ok).toBe(true);
    if (parsedLegacy.ok) {
      expect(parsedLegacy.payload.taskCompletions).toEqual([]);
    }

    const malformedJson = JSON.stringify({
      app: 'KuMi',
      version: 1,
      semesters: [],
      courses: [],
      schedules: [],
      tasks: [],
      subtasks: [],
      taskCompletions: [{ tugasId: 't-1' }]
    });
    expect(parseAndValidateBackup(malformedJson).ok).toBe(false);
  });

  it('rejects invalid JSON or foreign payloads and detects > 30 day stale backups', () => {
    expect(parseAndValidateBackup('{not json').ok).toBe(false);
    expect(parseAndValidateBackup(JSON.stringify({ app: 'Other', version: 1 })).ok).toBe(false);
    expect(
      parseAndValidateBackup(
        JSON.stringify({
          app: 'KuMi',
          version: 1,
          semesters: [],
          courses: [],
          schedules: [],
          tasks: [{ id: 't', judul: 'x', jenis: 'InvalidType' }],
          subtasks: []
        })
      ).ok
    ).toBe(false);

    const now = new Date('2026-11-19T00:00:00.000Z');
    expect(isBackupStale(null, now)).toBe(true);
    expect(isBackupStale('2026-10-01T00:00:00.000Z', now)).toBe(true);
    expect(isBackupStale('2026-11-10T00:00:00.000Z', now)).toBe(false);
  });
});
