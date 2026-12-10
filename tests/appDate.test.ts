import { describe, expect, it } from 'vitest';
import type { ClassSchedule, Course, Semester } from '../src/types/domain';
import {
  daysUntilPermanentDelete,
  formatAppClock,
  getAppTimezoneLabel,
  getMonthCalendarGrid,
  getTaskGroup,
  getUpcomingClassSessions,
  getWeekCalendarDates,
  isCourseScheduledOnDateKey,
  isDueWithin48Hours,
  isInCurrentWeek,
  isTaskOverdue,
  localInputToUtcIso,
  toAppDateParts,
  utcIsoToLocalInputs
} from '../src/core/appDate';

describe('appDate', () => {
  it('converts UTC ISO and configured IANA timezone date inputs round-trip cleanly', () => {
    // Asia/Jakarta (WIB, UTC+7)
    const wibIso = localInputToUtcIso('2026-11-19', '07:30', 'Asia/Jakarta');
    expect(wibIso).toBe('2026-11-19T00:30:00.000Z');
    expect(utcIsoToLocalInputs(wibIso, 'Asia/Jakarta')).toEqual({ date: '2026-11-19', time: '07:30' });
    expect(getAppTimezoneLabel('Asia/Jakarta')).toBe('WIB');

    // Asia/Makassar (WITA, UTC+8)
    const witaIso = localInputToUtcIso('2026-11-19', '07:30', 'Asia/Makassar');
    expect(witaIso).toBe('2026-11-18T23:30:00.000Z');
    expect(utcIsoToLocalInputs(witaIso, 'Asia/Makassar')).toEqual({ date: '2026-11-19', time: '07:30' });
    expect(getAppTimezoneLabel('Asia/Makassar')).toBe('WITA');
    expect(getAppTimezoneLabel('Asia/Jayapura')).toBe('WIT');

    const parts = toAppDateParts(witaIso, 'Asia/Makassar');
    expect(parts.weekday).toBe(4); // Kamis
    expect(parts.dateKey).toBe('2026-11-19');
    expect(formatAppClock(new Date('2026-11-18T23:30:05.000Z'), 'Asia/Makassar')).toBe('07:30:05');
  });

  it('computes overdue status and all 6 task buckets in the configured timezone', () => {
    const tz = 'Asia/Jakarta';
    // Thursday 2026-11-19 10:00 WIB -> 2026-11-19T03:00:00.000Z
    const now = new Date('2026-11-19T03:00:00.000Z');

    expect(
      isTaskOverdue({ deadline: localInputToUtcIso('2026-11-19', '09:00', tz), status: 'Dikerjakan' }, now)
    ).toBe(true);
    expect(
      isTaskOverdue({ deadline: localInputToUtcIso('2026-11-19', '09:00', tz), status: 'Selesai' }, now)
    ).toBe(false);

    expect(
      getTaskGroup({ deadline: localInputToUtcIso('2026-11-19', '09:00', tz), status: 'Belum Mulai' }, now, tz)
    ).toBe('Terlambat');
    expect(
      getTaskGroup({ deadline: localInputToUtcIso('2026-11-19', '23:59', tz), status: 'Belum Mulai' }, now, tz)
    ).toBe('Hari ini');
    expect(
      getTaskGroup({ deadline: localInputToUtcIso('2026-11-20', '12:00', tz), status: 'Belum Mulai' }, now, tz)
    ).toBe('Besok');
    expect(
      getTaskGroup({ deadline: localInputToUtcIso('2026-11-22', '12:00', tz), status: 'Dikerjakan' }, now, tz)
    ).toBe('Minggu ini');
    expect(
      getTaskGroup({ deadline: localInputToUtcIso('2026-11-25', '12:00', tz), status: 'Belum Mulai' }, now, tz)
    ).toBe('Nanti');
    expect(
      getTaskGroup({ deadline: localInputToUtcIso('2026-11-19', '09:00', tz), status: 'Selesai' }, now, tz)
    ).toBe('Selesai');
  });

  it('evaluates 48h window, current week bounds, calendar grids, and 30-day trash countdown', () => {
    const tz = 'Asia/Jakarta';
    const now = new Date('2026-11-19T03:00:00.000Z'); // Thu Nov 19 10:00 WIB

    expect(
      isDueWithin48Hours({ deadline: localInputToUtcIso('2026-11-21', '09:00', tz), status: 'Belum Mulai' }, now)
    ).toBe(true);
    expect(
      isDueWithin48Hours({ deadline: localInputToUtcIso('2026-11-22', '09:00', tz), status: 'Belum Mulai' }, now)
    ).toBe(false);

    expect(isInCurrentWeek(localInputToUtcIso('2026-11-16', '08:00', tz), now, tz)).toBe(true);
    expect(isInCurrentWeek(localInputToUtcIso('2026-11-22', '23:00', tz), now, tz)).toBe(true);
    expect(isInCurrentWeek(localInputToUtcIso('2026-11-23', '00:30', tz), now, tz)).toBe(false);

    const monthGrid = getMonthCalendarGrid(2026, 10); // Nov 2026
    expect(monthGrid).toHaveLength(42);
    const weekGrid = getWeekCalendarDates('2026-11-19');
    expect(weekGrid).toHaveLength(7);
    expect(weekGrid[0].dateKey).toBe('2026-11-16');
    expect(weekGrid[6].dateKey).toBe('2026-11-22');

    expect(daysUntilPermanentDelete('2026-11-09T03:00:00.000Z', now)).toBe(20);
  });

  it('resolves weekly class schedules within the active semester range and upcoming sessions', () => {
    const tz = 'Asia/Jakarta';
    const semester: Semester = {
      id: 'sem-1',
      nama: 'Semester Ganjil',
      mulai: '2026-09-01',
      selesai: '2026-12-20',
      aktif: true
    };

    // 2026-11-16 is Monday (1), 2026-11-19 is Thursday (4)
    expect(isCourseScheduledOnDateKey(1, '2026-11-16', semester)).toBe(true);
    expect(isCourseScheduledOnDateKey(2, '2026-11-16', semester)).toBe(false);
    // Outside semester bounds
    expect(isCourseScheduledOnDateKey(1, '2026-08-31', semester)).toBe(false);
    expect(isCourseScheduledOnDateKey(1, '2026-12-21', semester)).toBe(false);

    const courses: Course[] = [
      {
        id: 'mk-web',
        semesterId: 'sem-1',
        nama: 'Pemrograman Web',
        kode: 'IF-301',
        dosen: 'Dr. Rina Kusuma',
        warna: 'cobalt'
      },
      {
        id: 'mk-db',
        semesterId: 'sem-1',
        nama: 'Basis Data Lanjut',
        kode: 'IF-302',
        dosen: 'Budi Santoso, M.Kom.',
        warna: 'emerald'
      },
      {
        id: 'mk-net',
        semesterId: 'sem-1',
        nama: 'Jaringan Komputer',
        kode: 'IF-303',
        dosen: 'Siti Rahma, M.T.',
        warna: 'amber'
      }
    ];

    const schedules: ClassSchedule[] = [
      { id: 'sc-1', mataKuliahId: 'mk-web', hari: 1, jamMulai: '08:00', jamSelesai: '09:40' },
      { id: 'sc-2', mataKuliahId: 'mk-db', hari: 1, jamMulai: '10:00', jamSelesai: '11:40' },
      { id: 'sc-3', mataKuliahId: 'mk-net', hari: 4, jamMulai: '13:00', jamSelesai: '14:40' }
    ];

    // Sunday 2026-11-15 10:00 WIB -> nearest upcoming is Tomorrow (Monday 2026-11-16)
    const sundayMorning = new Date(localInputToUtcIso('2026-11-15', '10:00', tz));
    const fromSunday = getUpcomingClassSessions(schedules, courses, semester, sundayMorning, tz);
    expect(fromSunday).toHaveLength(2);
    expect(fromSunday[0].course.nama).toBe('Pemrograman Web');
    expect(fromSunday[0].dateKey).toBe('2026-11-16');
    expect(fromSunday[0].relativeLabel).toBe('Besok');
    expect(fromSunday[0].isNextImmediate).toBe(true);
    expect(fromSunday[1].course.nama).toBe('Basis Data Lanjut');
    expect(fromSunday[1].isNextImmediate).toBe(false);

    // Monday 2026-11-16 09:50 WIB -> first class ended, second class remains today
    const mondayMid = new Date(localInputToUtcIso('2026-11-16', '09:50', tz));
    const fromMonMid = getUpcomingClassSessions(schedules, courses, semester, mondayMid, tz);
    expect(fromMonMid).toHaveLength(1);
    expect(fromMonMid[0].course.nama).toBe('Basis Data Lanjut');
    expect(fromMonMid[0].relativeLabel).toBe('Hari ini');
    expect(fromMonMid[0].isNextImmediate).toBe(true);

    // Monday 2026-11-16 15:00 WIB -> rolls over to Thursday 2026-11-19
    const mondayAfternoon = new Date(localInputToUtcIso('2026-11-16', '15:00', tz));
    const fromMonAfter = getUpcomingClassSessions(schedules, courses, semester, mondayAfternoon, tz);
    expect(fromMonAfter).toHaveLength(1);
    expect(fromMonAfter[0].course.nama).toBe('Jaringan Komputer');
    expect(fromMonAfter[0].dateKey).toBe('2026-11-19');
    expect(fromMonAfter[0].relativeLabel).toBe('3 hari lagi');
    expect(fromMonAfter[0].isNextImmediate).toBe(true);
  });
});
