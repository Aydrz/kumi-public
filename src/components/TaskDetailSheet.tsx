import { useState } from 'react';
import type { Course, Subtask, Task } from '../types/domain';
import { getCourseColorHex } from '../core/courseColors';
import { formatAppDateTime, isTaskOverdue } from '../core/appDate';
import { CheckIcon, EditIcon, ExternalLinkIcon, TrashIcon } from './Icons';
import { ModalSheet } from './ModalSheet';

interface TaskDetailSheetProps {
  task: Task | null;
  course?: Course;
  subtasks: Subtask[];
  creatorName: string;
  editorName: string;
  completedUserNames: string[];
  isDark: boolean;
  onClose: () => void;
  onEdit: (task: Task) => void;
  onToggleDone: (task: Task) => void;
  onDelete: (task: Task) => void;
  onAddSubtask: (taskId: string, text: string) => Promise<void>;
  onToggleSubtask: (subtask: Subtask) => Promise<void>;
  onDeleteSubtask: (subtaskId: string) => Promise<void>;
}

export function TaskDetailSheet({
  task,
  course,
  creatorName,
  editorName,
  completedUserNames,
  isDark,
  onClose,
  onEdit,
  onToggleDone,
  onDelete
}: TaskDetailSheetProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!task) return null;

  const isDone = task.status === 'Selesai';
  const overdue = isTaskOverdue(task);

  return (
    <ModalSheet
      open={Boolean(task)}
      onClose={() => {
        setConfirmDelete(false);
        onClose();
      }}
      title="Detail Tugas"
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
            {course && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: getCourseColorHex(course.warna, isDark) }}
                />
                {course.nama}
              </span>
            )}
            <span className="text-[var(--text-muted)]">{task.jenis}</span>
            {overdue && (
              <span className="rounded-[6px] bg-[var(--danger-bg)] px-2 py-0.5 text-[0.75rem] font-semibold text-[var(--danger)]">
                Terlambat
              </span>
            )}
          </div>

          <h3 className="mt-2 kumi-display text-[1.25rem] font-semibold text-[var(--text-primary)]">
            {task.judul}
          </h3>
          <p className="mt-1 kumi-tabular text-[0.84375rem] text-[var(--text-muted)]">
            Deadline: {formatAppDateTime(task.deadline)}
          </p>
        </div>

        <div className="space-y-2.5 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-[0.8125rem] text-[var(--text-muted)]">
          <p>
            Dibuat oleh <span className="font-semibold text-[var(--text-primary)]">{creatorName}</span>
            {' · '}
            Diubah terakhir oleh{' '}
            <span className="font-semibold text-[var(--text-primary)]">{editorName}</span>
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5">
            <span className="inline-flex items-center gap-2">
              <span>Status kamu:</span>
              <span
                data-testid="detail-my-status"
                className={`rounded-[6px] px-2 py-0.5 text-[0.75rem] font-semibold ${
                  isDone
                    ? 'bg-[var(--success-bg)] text-[var(--success)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                {isDone ? 'Selesai' : 'Belum selesai'}
              </span>
            </span>
            <span data-testid="detail-completed-by">
              Sudah selesai:{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {completedUserNames.length > 0 ? completedUserNames.join(', ') : 'Belum ada'}
              </span>
            </span>
          </div>
        </div>

        {task.catatan && (
          <div>
            <h4 className="text-[0.8125rem] font-semibold text-[var(--text-muted)]">Catatan</h4>
            <p className="mt-1 whitespace-pre-wrap text-[0.84375rem] text-[var(--text-primary)]">
              {task.catatan}
            </p>
          </div>
        )}

        {task.links.length > 0 && (
          <div>
            <h4 className="text-[0.8125rem] font-semibold text-[var(--text-muted)]">Link lampiran</h4>
            <ul className="mt-1.5 space-y-1.5">
              {task.links.map((url, idx) => (
                <li key={`${url}-${idx}`}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-[0.8125rem] font-semibold text-[var(--accent)] hover:underline"
                  >
                    <ExternalLinkIcon size={15} />
                    <span className="break-all">{url}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {confirmDelete ? (
          <div className="rounded-[16px] border border-[var(--danger)] bg-[var(--danger-bg)] p-4">
            <p className="text-[0.84375rem] font-semibold text-[var(--danger)]">
              Tugas ini akan masuk ke Baru Dihapus selama 30 hari. Lanjut hapus?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onDelete(task);
                  setConfirmDelete(false);
                  onClose();
                }}
                data-testid="detail-confirm-delete"
                className="kumi-pressable min-h-[44px] rounded-full bg-[var(--danger)] px-5 py-2 text-[0.84375rem] font-semibold text-white cursor-pointer"
              >
                Ya, hapus tugas
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2 text-[0.84375rem] font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              data-testid="detail-delete-btn"
              className="kumi-pressable inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-[0.84375rem] font-semibold text-[var(--danger)] cursor-pointer"
            >
              <TrashIcon size={16} />
              <span>Hapus</span>
            </button>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onEdit(task)}
                data-testid="detail-edit-btn"
                className="kumi-pressable inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-[0.84375rem] font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                <EditIcon size={16} />
                <span>Ubah</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleDone(task)}
                data-testid="detail-toggle-done-btn"
                className="kumi-pressable inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--cta-bg)] px-5 py-2 text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer"
              >
                <CheckIcon size={16} />
                <span>{isDone ? 'Buka kembali' : 'Tandai selesai'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
