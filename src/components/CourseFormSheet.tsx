import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  COURSE_COLOR_KEYS,
  type ClassSchedule,
  type Course,
  type CourseColorKey,
  type CourseInput
} from '../types/domain';
import { COURSE_COLORS } from '../core/courseColors';
import { HARI_NAMES_LONG } from '../core/appDate';
import { CheckIcon, PlusIcon, TrashIcon } from './Icons';
import { KumiSelect } from './KumiSelect';
import { ModalSheet } from './ModalSheet';

interface CourseFormSheetProps {
  open: boolean;
  onClose: () => void;
  semesterId: string;
  isDark: boolean;
  initialCourse?: Course | null;
  initialSchedules?: ClassSchedule[];
  onSubmit: (input: CourseInput) => Promise<void>;
}

interface ScheduleDraft {
  hari: number;
  jamMulai: string;
  jamSelesai: string;
}

const EMPTY_SCHEDULES: ClassSchedule[] = [];

export function CourseFormSheet({
  open,
  onClose,
  semesterId,
  isDark,
  initialCourse,
  initialSchedules = EMPTY_SCHEDULES,
  onSubmit
}: CourseFormSheetProps) {
  const [nama, setNama] = useState('');
  const [kode, setKode] = useState('');
  const [dosen, setDosen] = useState('');
  const [warna, setWarna] = useState<CourseColorKey>('terracotta');
  const [schedules, setSchedules] = useState<ScheduleDraft[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const lastInitKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      lastInitKeyRef.current = null;
      return;
    }
    const initKey = initialCourse?.id ?? 'new';
    if (lastInitKeyRef.current === initKey) return;
    lastInitKeyRef.current = initKey;
    if (initialCourse) {
      setNama(initialCourse.nama);
      setKode(initialCourse.kode);
      setDosen(initialCourse.dosen);
      setWarna(initialCourse.warna);
      setSchedules(
        initialSchedules.map((s) => ({
          hari: s.hari,
          jamMulai: s.jamMulai,
          jamSelesai: s.jamSelesai
        }))
      );
    } else {
      setNama('');
      setKode('');
      setDosen('');
      setWarna('terracotta');
      setSchedules([{ hari: 1, jamMulai: '08:00', jamSelesai: '09:40' }]);
    }
    setError('');
  }, [open, initialCourse, initialSchedules]);

  function addScheduleRow() {
    setSchedules((prev) => [...prev, { hari: 1, jamMulai: '10:00', jamSelesai: '11:40' }]);
  }

  function updateScheduleRow(index: number, patch: Partial<ScheduleDraft>) {
    setSchedules((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  }

  function removeScheduleRow(index: number) {
    setSchedules((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!nama.trim()) {
      setError('Nama mata kuliah wajib diisi.');
      return;
    }
    if (!semesterId) {
      setError('Buat atau pilih semester aktif terlebih dahulu.');
      return;
    }

    for (const row of schedules) {
      if (row.jamSelesai <= row.jamMulai) {
        setError('Jam selesai kuliah harus lebih besar dari jam mulai.');
        return;
      }
    }

    setSaving(true);
    setError('');
    try {
      await onSubmit({
        semesterId,
        nama: nama.trim(),
        kode: kode.trim(),
        dosen: dosen.trim(),
        warna,
        schedules
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan mata kuliah.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={initialCourse ? 'Ubah Mata Kuliah' : 'Tambah Mata Kuliah'}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-[10px] sm:rounded-[12px] border border-[var(--danger)] bg-[var(--danger-bg)] px-3.5 py-2 text-[0.8125rem] font-semibold text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="course-nama" className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">
            Nama mata kuliah
          </label>
          <input
            id="course-nama"
            type="text"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Contoh: Pemrograman Web"
            className="mt-1 sm:mt-1.5 h-10 sm:h-11 min-w-0 w-full rounded-[10px] sm:rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-[0.8125rem] sm:text-[0.84375rem] text-[var(--text-primary)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
          <div className="min-w-0">
            <label htmlFor="course-kode" className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">
              Kode / Kelas
            </label>
            <input
              id="course-kode"
              type="text"
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              placeholder="Contoh: IF-301 · Kelas A"
              className="mt-1 sm:mt-1.5 h-10 sm:h-11 min-w-0 w-full rounded-[10px] sm:rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-[0.8125rem] sm:text-[0.84375rem] text-[var(--text-primary)]"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="course-dosen" className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">
              Dosen
            </label>
            <input
              id="course-dosen"
              type="text"
              value={dosen}
              onChange={(e) => setDosen(e.target.value)}
              placeholder="Nama dosen"
              className="mt-1 sm:mt-1.5 h-10 sm:h-11 min-w-0 w-full rounded-[10px] sm:rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-[0.8125rem] sm:text-[0.84375rem] text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div>
          <span className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">Warna label</span>
          <div className="mt-1.5 grid grid-cols-4 gap-2 sm:grid-cols-8">
            {COURSE_COLOR_KEYS.map((key) => {
              const token = COURSE_COLORS[key];
              const hex = isDark ? token.darkHex : token.lightHex;
              const selected = warna === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setWarna(key)}
                  aria-label={`Pilih warna ${token.label}`}
                  aria-pressed={selected}
                  className={`kumi-pressable flex h-10 sm:h-11 items-center justify-center rounded-[10px] sm:rounded-[12px] border cursor-pointer ${
                    selected
                      ? 'border-[var(--text-primary)] ring-2 ring-[var(--accent)]'
                      : 'border-[var(--border-subtle)]'
                  }`}
                  style={{ backgroundColor: hex }}
                >
                  {selected && (
                    <CheckIcon size={17} strokeWidth={2.6} color={isDark ? '#111113' : '#FFFFFF'} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.75rem] sm:text-[0.8125rem] font-semibold">Jadwal kuliah</span>
            <button
              type="button"
              onClick={addScheduleRow}
              data-testid="add-schedule-row-btn"
              className="kumi-pressable inline-flex h-8 sm:h-9 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-[0.75rem] font-semibold cursor-pointer"
            >
              <PlusIcon size={14} />
              <span>Tambah sesi</span>
            </button>
          </div>

          <div className="mt-1.5 space-y-2">
            {schedules.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-1.5 sm:gap-2 rounded-[10px] sm:rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2"
              >
                <KumiSelect
                  size="compact"
                  surface="surface"
                  ariaLabel={`Hari sesi ${idx + 1}`}
                  value={String(row.hari)}
                  onChange={(val) => updateScheduleRow(idx, { hari: Number(val) })}
                  className="w-full"
                  options={HARI_NAMES_LONG.map((dayName, dayIdx) => ({
                    value: String(dayIdx + 1),
                    label: dayName
                  }))}
                />
                <input
                  type="time"
                  aria-label={`Jam mulai sesi ${idx + 1}`}
                  value={row.jamMulai}
                  onChange={(e) => updateScheduleRow(idx, { jamMulai: e.target.value })}
                  className="h-9 sm:h-10 min-w-0 rounded-[8px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-2 text-[0.75rem] sm:text-[0.8125rem] text-[var(--text-primary)]"
                />
                <input
                  type="time"
                  aria-label={`Jam selesai sesi ${idx + 1}`}
                  value={row.jamSelesai}
                  onChange={(e) => updateScheduleRow(idx, { jamSelesai: e.target.value })}
                  className="h-9 sm:h-10 min-w-0 rounded-[8px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-2 text-[0.75rem] sm:text-[0.8125rem] text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  onClick={() => removeScheduleRow(idx)}
                  aria-label={`Hapus sesi ${idx + 1}`}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                >
                  <TrashIcon size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1.5 sm:flex sm:items-center sm:justify-end sm:gap-3 sm:pt-2">
          <button
            type="button"
            onClick={onClose}
            className="kumi-pressable inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center rounded-[10px] sm:rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 sm:px-5 text-[0.8125rem] sm:text-[0.84375rem] font-semibold cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            data-testid="save-course-btn"
            className="kumi-pressable inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center rounded-[10px] sm:rounded-full bg-[var(--cta-bg)] px-4 sm:px-6 text-[0.8125rem] sm:text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : initialCourse ? 'Simpan perubahan' : 'Simpan mata kuliah'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
