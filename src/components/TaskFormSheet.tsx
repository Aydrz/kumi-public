import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  REMINDER_OFFSETS,
  TASK_TYPES,
  type Course,
  type ReminderOffsetMinutes,
  type Task,
  type TaskInput,
  type TaskType
} from '../types/domain';
import { getCourseColorHex } from '../core/courseColors';
import {
  getAppTimezoneLabel,
  localInputToUtcIso,
  toAppDateParts,
  utcIsoToLocalInputs
} from '../core/appDate';
import { CloseIcon, PlusIcon } from './Icons';
import { KumiSelect } from './KumiSelect';
import { ModalSheet } from './ModalSheet';

interface TaskFormSheetProps {
  open: boolean;
  onClose: () => void;
  courses: Course[];
  isDark: boolean;
  initialTask?: Task | null;
  defaultCourseId?: string | null;
  defaultDateKey?: string | null;
  onSubmit: (input: TaskInput) => Promise<void>;
}

const REMINDER_LABELS: Record<ReminderOffsetMinutes, string> = {
  4320: '3 hari sebelum',
  1440: '1 hari sebelum'
};

export function TaskFormSheet({
  open,
  onClose,
  courses,
  isDark,
  initialTask,
  defaultCourseId,
  defaultDateKey,
  onSubmit
}: TaskFormSheetProps) {
  const [judul, setJudul] = useState('');
  const [mataKuliahId, setMataKuliahId] = useState<string>('');
  const [jenis, setJenis] = useState<TaskType>('Tugas');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadlineTime, setDeadlineTime] = useState('23:59');
  const [catatan, setCatatan] = useState('');
  const [links, setLinks] = useState<string[]>([]);
  const [linkDraft, setLinkDraft] = useState('');
  const [reminders, setReminders] = useState<ReminderOffsetMinutes[]>([4320, 1440]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const lastInitKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      lastInitKeyRef.current = null;
      return;
    }
    const initKey = `${initialTask?.id ?? 'new'}:${defaultCourseId ?? ''}:${defaultDateKey ?? ''}`;
    if (lastInitKeyRef.current === initKey) return;
    lastInitKeyRef.current = initKey;
    if (initialTask) {
      const localParts = utcIsoToLocalInputs(initialTask.deadline);
      setJudul(initialTask.judul);
      setMataKuliahId(initialTask.mataKuliahId ?? '');
      setJenis(initialTask.jenis);
      setDeadlineDate(localParts.date);
      setDeadlineTime(localParts.time);
      setCatatan(initialTask.catatan);
      setLinks(initialTask.links);
      setReminders(
        initialTask.pengingatMenit.filter(
          (m): m is ReminderOffsetMinutes => m === 4320 || m === 1440
        )
      );
    } else {
      const fallbackDate = defaultDateKey || toAppDateParts(new Date()).dateKey;
      setJudul('');
      setMataKuliahId(defaultCourseId ?? courses[0]?.id ?? '');
      setJenis('Tugas');
      setDeadlineDate(fallbackDate);
      setDeadlineTime('23:59');
      setCatatan('');
      setLinks([]);
      setReminders([4320, 1440]);
    }
    setLinkDraft('');
    setError('');
  }, [open, initialTask, defaultCourseId, defaultDateKey, courses]);

  function handleAddLink() {
    const clean = linkDraft.trim();
    if (!clean) return;
    const normalized = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
    setLinks((prev) => [...prev, normalized]);
    setLinkDraft('');
  }

  function handleToggleReminder(offset: ReminderOffsetMinutes) {
    setReminders((prev) =>
      prev.includes(offset) ? prev.filter((item) => item !== offset) : [...prev, offset]
    );
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (!judul.trim()) {
      setError('Judul tugas wajib diisi.');
      return;
    }
    if (!deadlineDate) {
      setError('Tanggal deadline wajib dipilih.');
      return;
    }

    const finalLinks = [...links];
    if (linkDraft.trim()) {
      const clean = linkDraft.trim();
      finalLinks.push(/^https?:\/\//i.test(clean) ? clean : `https://${clean}`);
    }

    setSaving(true);
    setError('');
    try {
      await onSubmit({
        mataKuliahId: mataKuliahId || null,
        judul: judul.trim(),
        jenis,
        catatan: catatan.trim(),
        deadline: localInputToUtcIso(deadlineDate, deadlineTime || '23:59'),
        prioritas: initialTask?.prioritas ?? 'Sedang',
        status: 'Belum Mulai',
        links: finalLinks,
        pengingatMenit: reminders
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tugas.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={initialTask ? 'Ubah Tugas' : 'Tambah Tugas'}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleFormSubmit} className="space-y-3 sm:space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-[10px] sm:rounded-[12px] border border-[var(--danger)] bg-[var(--danger-bg)] px-3.5 py-2 text-[0.8125rem] font-semibold text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="task-judul" className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">
            Judul tugas
          </label>
          <input
            id="task-judul"
            type="text"
            value={judul}
            onChange={(e) => setJudul(e.target.value)}
            placeholder="Contoh: Laporan Praktikum Jaringan"
            className="mt-1 sm:mt-1.5 h-10 sm:h-11 min-w-0 w-full rounded-[10px] sm:rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-[0.8125rem] sm:text-[0.84375rem] text-[var(--text-primary)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
          <div className="min-w-0">
            <label htmlFor="task-mk" className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">
              Mata kuliah
            </label>
            <KumiSelect
              id="task-mk"
              ariaLabel="Mata kuliah"
              value={mataKuliahId}
              onChange={setMataKuliahId}
              className="mt-1 sm:mt-1.5 w-full"
              options={[
                { value: '', label: 'Tanpa matkul' },
                ...courses.map((course) => ({
                  value: course.id,
                  label: course.nama,
                  dotColor: getCourseColorHex(course.warna, isDark)
                }))
              ]}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="task-jenis" className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">
              Jenis
            </label>
            <KumiSelect
              id="task-jenis"
              ariaLabel="Jenis tugas"
              value={jenis}
              onChange={(val) => setJenis(val as TaskType)}
              className="mt-1 sm:mt-1.5 w-full"
              options={TASK_TYPES.map((typeOption) => ({
                value: typeOption,
                label: typeOption
              }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
          <div className="min-w-0">
            <label htmlFor="task-date" className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">
              Tanggal ({getAppTimezoneLabel()})
            </label>
            <input
              id="task-date"
              type="date"
              value={deadlineDate}
              onChange={(e) => setDeadlineDate(e.target.value)}
              className="mt-1 sm:mt-1.5 h-10 sm:h-11 min-w-0 w-full rounded-[10px] sm:rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-[0.8125rem] sm:text-[0.84375rem] text-[var(--text-primary)]"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="task-time" className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">
              Jam ({getAppTimezoneLabel()})
            </label>
            <input
              id="task-time"
              type="time"
              value={deadlineTime}
              onChange={(e) => setDeadlineTime(e.target.value)}
              className="mt-1 sm:mt-1.5 h-10 sm:h-11 min-w-0 w-full rounded-[10px] sm:rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-[0.8125rem] sm:text-[0.84375rem] text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div>
          <span className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">
            Pengingat sebelum deadline
          </span>
          <div className="mt-1 sm:mt-1.5 grid grid-cols-2 gap-2.5 sm:gap-3.5">
            {REMINDER_OFFSETS.map((offset) => {
              const checked = reminders.includes(offset);
              return (
                <label
                  key={offset}
                  className={`flex h-10 sm:h-11 min-w-0 items-center gap-2 rounded-[10px] sm:rounded-[12px] border px-3 text-[0.8125rem] sm:text-[0.84375rem] cursor-pointer ${
                    checked
                      ? 'border-[var(--accent)] bg-[var(--bg-elevated)] font-semibold'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleReminder(offset)}
                    className="h-4 w-4 shrink-0"
                  />
                  <span className="truncate">{REMINDER_LABELS[offset]}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="task-catatan" className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">
            Catatan
          </label>
          <textarea
            id="task-catatan"
            rows={2}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Catatan tambahan atau aturan pengumpulan"
            className="mt-1 sm:mt-1.5 min-h-[56px] sm:min-h-[72px] w-full rounded-[10px] sm:rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 py-2 text-[0.8125rem] sm:text-[0.84375rem] text-[var(--text-primary)]"
          />
        </div>

        <div>
          <label htmlFor="task-link-draft" className="block truncate text-[0.75rem] sm:text-[0.8125rem] font-semibold">
            Link lampiran
          </label>
          <div className="mt-1 sm:mt-1.5 flex items-center gap-2.5">
            <input
              id="task-link-draft"
              type="url"
              value={linkDraft}
              onChange={(e) => setLinkDraft(e.target.value)}
              placeholder="https://classroom.google.com/..."
              className="h-10 sm:h-11 min-w-0 flex-1 rounded-[10px] sm:rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 text-[0.8125rem] sm:text-[0.84375rem] text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={handleAddLink}
              className="kumi-pressable inline-flex h-10 sm:h-11 shrink-0 items-center justify-center gap-1.5 rounded-[10px] sm:rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-elevated)] px-3.5 sm:px-4 text-[0.8125rem] sm:text-[0.84375rem] font-semibold cursor-pointer"
            >
              <PlusIcon size={16} />
              <span>Tambah</span>
            </button>
          </div>
          {links.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {links.map((url, idx) => (
                <li
                  key={`${url}-${idx}`}
                  className="flex h-9 sm:h-10 items-center justify-between gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-[0.8125rem]"
                >
                  <span className="truncate">{url}</span>
                  <button
                    type="button"
                    onClick={() => setLinks((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Hapus link"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <CloseIcon size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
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
            data-testid="save-task-btn"
            className="kumi-pressable inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center rounded-[10px] sm:rounded-full bg-[var(--cta-bg)] px-4 sm:px-6 text-[0.8125rem] sm:text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : initialTask ? 'Simpan perubahan' : 'Simpan tugas'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
