import { useRef, useState } from 'react';
import { motion, useReducedMotion, type PanInfo } from 'framer-motion';
import type { Course, Subtask, Task } from '../types/domain';
import { getCourseColorHex } from '../core/courseColors';
import { SPRING_BOUNCE, SPRING_SNAPPY } from '../core/motion';
import { formatAppDateTime, isTaskOverdue } from '../core/appDate';
import { ClockIcon, TrashIcon } from './Icons';

interface TaskCardProps {
  task: Task;
  course?: Course;
  subtasks: Subtask[];
  creatorName: string;
  isDark: boolean;
  onToggleDone: (task: Task) => void;
  onOpenDetail: (task: Task) => void;
  onRequestDelete: (task: Task) => void;
}

export function TaskCard({
  task,
  course,
  creatorName,
  isDark,
  onToggleDone,
  onOpenDetail,
  onRequestDelete
}: TaskCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const wasDraggedRef = useRef(false);
  const [swipeHint, setSwipeHint] = useState<'none' | 'done' | 'delete'>('none');

  const isDone = task.status === 'Selesai';
  const overdue = isTaskOverdue(task);
  const courseHex = course ? getCourseColorHex(course.warna, isDark) : undefined;

  function handleDrag(_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (Math.abs(info.offset.x) > 12) {
      wasDraggedRef.current = true;
    }
    if (info.offset.x > 48) {
      setSwipeHint('done');
    } else if (info.offset.x < -48) {
      setSwipeHint('delete');
    } else {
      setSwipeHint('none');
    }
  }

  function handleDragEnd(_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    setSwipeHint('none');
    if (info.offset.x > 76 || info.velocity.x > 450) {
      onToggleDone(task);
    } else if (info.offset.x < -76 || info.velocity.x < -450) {
      onRequestDelete(task);
    }
    window.setTimeout(() => {
      wasDraggedRef.current = false;
    }, 80);
  }

  return (
    <motion.div
      layout={shouldReduceMotion ? false : 'position'}
      transition={SPRING_SNAPPY}
      className="relative overflow-hidden rounded-[18px]"
    >
      {swipeHint !== 'none' && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 flex items-center justify-between px-5 text-[0.8125rem] font-semibold ${
            swipeHint === 'done'
              ? 'bg-[var(--success-bg)] text-[var(--success)]'
              : 'bg-[var(--danger-bg)] text-[var(--danger)]'
          }`}
        >
          <span>{swipeHint === 'done' ? (isDone ? 'Buka lagi' : 'Tandai selesai') : ''}</span>
          <span>{swipeHint === 'delete' ? 'Hapus tugas' : ''}</span>
        </div>
      )}

      <motion.article
        drag={shouldReduceMotion ? false : 'x'}
        dragConstraints={{ left: -96, right: 96 }}
        dragElastic={0.18}
        dragSnapToOrigin
        dragMomentum={false}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        className={`kumi-card-hover relative flex items-start gap-3 rounded-[18px] border p-4 ${
          overdue
            ? 'border-[var(--danger)]/45 bg-[var(--bg-surface)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
        data-testid={`task-card-${task.id}`}
      >
        <button
          type="button"
          onClick={() => onToggleDone(task)}
          aria-label={isDone ? `Buka lagi tugas ${task.judul}` : `Selesaikan tugas ${task.judul}`}
          aria-pressed={isDone}
          data-testid={`task-check-${task.id}`}
          className="kumi-pressable -mt-1 -ml-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full cursor-pointer"
        >
          <motion.span
            animate={isDone && !shouldReduceMotion ? { scale: [0.85, 1.14, 1] } : { scale: 1 }}
            transition={SPRING_BOUNCE}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors ${
              isDone
                ? 'border-[var(--success)] bg-[var(--success)] text-[var(--on-accent)]'
                : 'border-[var(--border-control)] bg-transparent text-transparent'
            }`}
          >
            <svg width={14} height={14} viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <motion.path
                d="M5 12.5l4.5 4.5L19 7.5"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={false}
                animate={{ pathLength: isDone ? 1 : 0, opacity: isDone ? 1 : 0 }}
                transition={{ duration: 0.2 }}
              />
            </svg>
          </motion.span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (wasDraggedRef.current) return;
            onOpenDetail(task);
          }}
          data-testid={`task-open-${task.id}`}
          className="min-w-0 flex-1 text-left cursor-pointer"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {course && (
              <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-semibold text-[var(--text-primary)]">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: courseHex }}
                />
                <span className="truncate max-w-[200px]">{course.nama}</span>
              </span>
            )}
            <span className="text-[0.75rem] text-[var(--text-muted)]">{task.jenis}</span>
            {overdue && (
              <span className="rounded-[6px] bg-[var(--danger-bg)] px-2 py-0.5 text-[0.75rem] font-semibold text-[var(--danger)]">
                Terlambat
              </span>
            )}
          </div>

          <p
            className={`mt-1 text-[0.875rem] font-semibold leading-snug ${
              isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
            }`}
          >
            {task.judul}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.75rem] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1 kumi-tabular">
              <ClockIcon size={14} />
              <span>{formatAppDateTime(task.deadline)}</span>
            </span>

            <span>Oleh {creatorName}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onRequestDelete(task)}
          aria-label={`Hapus tugas ${task.judul}`}
          data-testid={`task-delete-${task.id}`}
          className="kumi-pressable -mt-1 -mr-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger)] cursor-pointer"
        >
          <TrashIcon size={17} />
        </button>
      </motion.article>
    </motion.div>
  );
}
