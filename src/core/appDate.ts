import type { ClassSchedule, Course, Semester, Task, TaskGroupKey } from '../types/domain';

const DEFAULT_TIMEZONE = 'Asia/Jakarta';
const DAY_MS = 24 * 60 * 60 * 1000;

export const HARI_NAMES_LONG = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu'
] as const;

export const HARI_NAMES_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;

export const BULAN_NAMES_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
] as const;

export const BULAN_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des'
] as const;

const WEEKDAY_EN_TO_ISO: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7
};

const KNOWN_TZ_LABELS: Record<string, string> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Pontianak': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT'
};

export interface AppDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
  weekday: number; // 1 = Senin .. 7 = Minggu
  dateKey: string; // YYYY-MM-DD
  timeKey: string; // HH:mm
}

export interface UpcomingClassSession {
  schedule: ClassSchedule;
  course: Course;
  dateKey: string;
  dateLabelShort: string;
  relativeLabel: string;
  isNextImmediate: boolean;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getAppTimezone(): string {
  const configured = import.meta.env.VITE_TIMEZONE?.trim();
  if (!configured) return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: configured }).format(new Date());
    return configured;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function getAppTimezoneLabel(timeZone: string = getAppTimezone()): string {
  const explicitLabel = import.meta.env.VITE_TIMEZONE_LABEL?.trim();
  if (explicitLabel && timeZone === getAppTimezone()) {
    return explicitLabel;
  }
  if (KNOWN_TZ_LABELS[timeZone]) {
    return KNOWN_TZ_LABELS[timeZone];
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short'
    }).formatToParts(new Date());
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? timeZone;
  } catch {
    return 'WIB';
  }
}

export function getDayName(hari: number): string {
  return HARI_NAMES_LONG[hari - 1] ?? 'Senin';
}

export function getDayNameShort(hari: number): string {
  return HARI_NAMES_SHORT[hari - 1] ?? 'Sen';
}

export function toAppDateParts(
  input: Date | string,
  timeZone: string = getAppTimezone()
): AppDateParts {
  const date = typeof input === 'string' ? new Date(input) : input;
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hourCycle: 'h23'
  });

  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const rawHour = Number(map.hour);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(map.minute);
  const second = Number(map.second);
  const weekday = WEEKDAY_EN_TO_ISO[map.weekday] ?? 1;

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekday,
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
    timeKey: `${pad2(hour)}:${pad2(minute)}`
  };
}

export function localInputToUtcIso(
  dateStr: string,
  timeStr: string = '23:59',
  timeZone: string = getAppTimezone()
): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  let utcCandidate = targetAsUtc;
  for (let pass = 0; pass < 2; pass += 1) {
    const rendered = toAppDateParts(new Date(utcCandidate), timeZone);
    const renderedAsUtc = Date.UTC(
      rendered.year,
      rendered.month - 1,
      rendered.day,
      rendered.hour,
      rendered.minute,
      0,
      0
    );
    const offsetMs = renderedAsUtc - utcCandidate;
    utcCandidate = targetAsUtc - offsetMs;
  }

  return new Date(utcCandidate).toISOString();
}

export function utcIsoToLocalInputs(
  iso: string,
  timeZone: string = getAppTimezone()
): { date: string; time: string } {
  const parts = toAppDateParts(iso, timeZone);
  return {
    date: parts.dateKey,
    time: parts.timeKey
  };
}

export function formatAppClock(
  date: Date = new Date(),
  timeZone: string = getAppTimezone()
): string {
  const p = toAppDateParts(date, timeZone);
  return `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
}

export function formatAppHeroDate(
  date: Date = new Date(),
  timeZone: string = getAppTimezone()
): {
  dayShort: string;
  dateNumber: number;
  monthShort: string;
  year: number;
} {
  const p = toAppDateParts(date, timeZone);
  return {
    dayShort: HARI_NAMES_SHORT[p.weekday - 1],
    dateNumber: p.day,
    monthShort: BULAN_NAMES_SHORT[p.month - 1],
    year: p.year
  };
}

export function formatAppDateTime(
  iso: string,
  timeZone: string = getAppTimezone()
): string {
  const p = toAppDateParts(iso, timeZone);
  const label = getAppTimezoneLabel(timeZone);
  return `${p.day} ${BULAN_NAMES_SHORT[p.month - 1]} ${p.year} · ${p.timeKey} ${label}`;
}

export function formatAppTime(
  iso: string,
  timeZone: string = getAppTimezone()
): string {
  return toAppDateParts(iso, timeZone).timeKey;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

export function getWeekdayFromDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

export function formatDateKeyLong(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const weekday = getWeekdayFromDateKey(dateKey);
  return `${HARI_NAMES_LONG[weekday - 1]}, ${d} ${BULAN_NAMES_LONG[m - 1]} ${y}`;
}

export function formatDateKeyShort(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const weekday = getWeekdayFromDateKey(dateKey);
  return `${HARI_NAMES_SHORT[weekday - 1]}, ${d} ${BULAN_NAMES_SHORT[m - 1]} ${y}`;
}

export function getWeekBounds(dateKey: string): { startKey: string; endKey: string } {
  const weekday = getWeekdayFromDateKey(dateKey);
  const startKey = addDaysToDateKey(dateKey, -(weekday - 1));
  const endKey = addDaysToDateKey(startKey, 6);
  return { startKey, endKey };
}

export function isInCurrentWeek(
  iso: string,
  now: Date = new Date(),
  timeZone: string = getAppTimezone()
): boolean {
  const targetKey = toAppDateParts(iso, timeZone).dateKey;
  const todayKey = toAppDateParts(now, timeZone).dateKey;
  const { startKey, endKey } = getWeekBounds(todayKey);
  return targetKey >= startKey && targetKey <= endKey;
}

export function isTaskOverdue(
  task: Pick<Task, 'deadline' | 'status'>,
  now: Date = new Date()
): boolean {
  if (task.status === 'Selesai') return false;
  return new Date(task.deadline).getTime() < now.getTime();
}

export function isDueWithin48Hours(
  task: Pick<Task, 'deadline' | 'status'>,
  now: Date = new Date()
): boolean {
  if (task.status === 'Selesai') return false;
  const diff = new Date(task.deadline).getTime() - now.getTime();
  return diff >= 0 && diff <= 48 * 60 * 60 * 1000;
}

export function getTaskGroup(
  task: Pick<Task, 'deadline' | 'status'>,
  now: Date = new Date(),
  timeZone: string = getAppTimezone()
): TaskGroupKey {
  if (task.status === 'Selesai') return 'Selesai';
  if (isTaskOverdue(task, now)) return 'Terlambat';

  const todayKey = toAppDateParts(now, timeZone).dateKey;
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  const { endKey: weekEndKey } = getWeekBounds(todayKey);
  const deadlineKey = toAppDateParts(task.deadline, timeZone).dateKey;

  if (deadlineKey === todayKey) return 'Hari ini';
  if (deadlineKey === tomorrowKey) return 'Besok';
  if (deadlineKey <= weekEndKey) return 'Minggu ini';
  return 'Nanti';
}

export interface CalendarCell {
  dateKey: string;
  day: number;
  inCurrentMonth: boolean;
}

export function getMonthCalendarGrid(year: number, monthZero: number): CalendarCell[] {
  const firstDateKey = `${year}-${pad2(monthZero + 1)}-01`;
  const firstWeekday = getWeekdayFromDateKey(firstDateKey); // 1=Senin .. 7=Minggu
  const startKey = addDaysToDateKey(firstDateKey, -(firstWeekday - 1));
  const cells: CalendarCell[] = [];

  for (let i = 0; i < 42; i += 1) {
    const key = addDaysToDateKey(startKey, i);
    const [, m, d] = key.split('-').map(Number);
    cells.push({
      dateKey: key,
      day: d,
      inCurrentMonth: m - 1 === monthZero
    });
  }

  return cells;
}

export function getWeekCalendarDates(dateKey: string): CalendarCell[] {
  const { startKey } = getWeekBounds(dateKey);
  const [, focusMonth] = dateKey.split('-').map(Number);
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 7; i += 1) {
    const key = addDaysToDateKey(startKey, i);
    const [, m, d] = key.split('-').map(Number);
    cells.push({
      dateKey: key,
      day: d,
      inCurrentMonth: m === focusMonth
    });
  }
  return cells;
}

export function getMonthLabel(year: number, monthZero: number): string {
  return `${BULAN_NAMES_LONG[monthZero]} ${year}`;
}

export function daysUntilPermanentDelete(deletedIso: string, now: Date = new Date()): number {
  const deletedMs = new Date(deletedIso).getTime();
  const elapsedDays = Math.floor((now.getTime() - deletedMs) / DAY_MS);
  return Math.max(0, 30 - elapsedDays);
}

export function isCourseScheduledOnDateKey(
  scheduleHari: number,
  dateKey: string,
  semester?: Pick<Semester, 'mulai' | 'selesai'> | null
): boolean {
  if (getWeekdayFromDateKey(dateKey) !== scheduleHari) {
    return false;
  }
  if (semester?.mulai && dateKey < semester.mulai) {
    return false;
  }
  if (semester?.selesai && dateKey > semester.selesai) {
    return false;
  }
  return true;
}

export function getUpcomingClassSessions(
  schedules: ClassSchedule[],
  courses: Course[],
  activeSemester: Pick<Semester, 'id' | 'mulai' | 'selesai'> | null,
  now: Date = new Date(),
  timeZone: string = getAppTimezone()
): UpcomingClassSession[] {
  const activeCourses = courses.filter(
    (c) => !activeSemester || c.semesterId === activeSemester.id
  );
  const courseMap = new Map<string, Course>();
  for (const c of activeCourses) courseMap.set(c.id, c);

  const nowParts = toAppDateParts(now, timeZone);

  for (let offset = 0; offset < 14; offset += 1) {
    const dateKey = addDaysToDateKey(nowParts.dateKey, offset);
    const matching = schedules
      .filter((sched) => {
        if (!courseMap.has(sched.mataKuliahId)) return false;
        if (!isCourseScheduledOnDateKey(sched.hari, dateKey, activeSemester)) return false;
        if (offset === 0 && sched.jamSelesai <= nowParts.timeKey) return false;
        return true;
      })
      .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai));

    if (matching.length > 0) {
      const relativeLabel =
        offset === 0 ? 'Hari ini' : offset === 1 ? 'Besok' : `${offset} hari lagi`;
      const dateLabelShort = formatDateKeyShort(dateKey);

      return matching.map((schedule, index) => ({
        schedule,
        course: courseMap.get(schedule.mataKuliahId)!,
        dateKey,
        dateLabelShort,
        relativeLabel,
        isNextImmediate: index === 0
      }));
    }
  }

  return [];
}

export function getDefaultSemesterDateRange(
  now: Date = new Date(),
  timeZone: string = getAppTimezone()
): { mulai: string; selesai: string } {
  const todayKey = toAppDateParts(now, timeZone).dateKey;
  return {
    mulai: todayKey,
    selesai: addDaysToDateKey(todayKey, 150)
  };
}
