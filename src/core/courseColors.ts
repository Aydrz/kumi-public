import type { CourseColorKey } from '../types/domain';

export interface CourseColorToken {
  key: CourseColorKey;
  label: string;
  lightHex: string;
  darkHex: string;
  lightSoftBg: string;
  darkSoftBg: string;
}

// All hex pairs below are verified WCAG AA (>= 4.92:1) against their respective Light/Dark surface tokens.
export const COURSE_COLORS: Record<CourseColorKey, CourseColorToken> = {
  terracotta: {
    key: 'terracotta',
    label: 'Oranye Bata',
    lightHex: '#C2410C',
    darkHex: '#FB923C',
    lightSoftBg: '#FFF7ED',
    darkSoftBg: '#3A1F12'
  },
  cobalt: {
    key: 'cobalt',
    label: 'Biru Kobalt',
    lightHex: '#1D4ED8',
    darkHex: '#60A5FA',
    lightSoftBg: '#EFF6FF',
    darkSoftBg: '#162742'
  },
  emerald: {
    key: 'emerald',
    label: 'Hijau Daun',
    lightHex: '#15803D',
    darkHex: '#4ADE80',
    lightSoftBg: '#F0FDF4',
    darkSoftBg: '#122E1E'
  },
  plum: {
    key: 'plum',
    label: 'Ungu Plum',
    lightHex: '#7E22CE',
    darkHex: '#C084FC',
    lightSoftBg: '#FAF5FF',
    darkSoftBg: '#2B1840'
  },
  teal: {
    key: 'teal',
    label: 'Toska',
    lightHex: '#0F766E',
    darkHex: '#2DD4BF',
    lightSoftBg: '#F0FDFA',
    darkSoftBg: '#122F2C'
  },
  crimson: {
    key: 'crimson',
    label: 'Merah Delima',
    lightHex: '#BE123C',
    darkHex: '#FB7185',
    lightSoftBg: '#FFF1F2',
    darkSoftBg: '#3B1621'
  },
  amber: {
    key: 'amber',
    label: 'Kuning Kunyit',
    lightHex: '#A16207',
    darkHex: '#FBBF24',
    lightSoftBg: '#FEFCE8',
    darkSoftBg: '#33250B'
  },
  slate: {
    key: 'slate',
    label: 'Abu Sabak',
    lightHex: '#334155',
    darkHex: '#CBD5E1',
    lightSoftBg: '#F1F5F9',
    darkSoftBg: '#232830'
  }
};

export function getCourseColorHex(key: CourseColorKey, isDark: boolean): string {
  const entry = COURSE_COLORS[key] ?? COURSE_COLORS.terracotta;
  return isDark ? entry.darkHex : entry.lightHex;
}

export function getCourseColorSoftBg(key: CourseColorKey, isDark: boolean): string {
  const entry = COURSE_COLORS[key] ?? COURSE_COLORS.terracotta;
  return isDark ? entry.darkSoftBg : entry.lightSoftBg;
}
