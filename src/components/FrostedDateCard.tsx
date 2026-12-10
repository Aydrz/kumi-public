import { useEffect, useState, type PointerEvent } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { EASE_OUT_EXPO, SPRING_GENTLE } from '../core/motion';
import { formatAppClock, formatAppHeroDate, getAppTimezoneLabel } from '../core/appDate';
import { PillBridgeButton } from './PillBridgeButton';

interface FrostedDateCardProps {
  semesterName: string;
  unfinishedCount: number;
  overdueCount: number;
  onQuickCreate: () => void;
}

export function FrostedDateCard({
  semesterName,
  unfinishedCount,
  overdueCount,
  onQuickCreate
}: FrostedDateCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const orbX = useSpring(rawX, SPRING_GENTLE);
  const orbY = useSpring(rawY, SPRING_GENTLE);

  function handlePointerMove(e: PointerEvent<HTMLElement>) {
    if (shouldReduceMotion || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    rawX.set(normX * 22);
    rawY.set(normY * 16);
  }

  function handlePointerLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  const hero = formatAppHeroDate(now);
  const clockText = formatAppClock(now);
  const tzLabel = getAppTimezoneLabel();

  return (
    <motion.section
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label="Ringkasan hari ini"
      className="relative overflow-hidden rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
    >
      {/* Decorative warm orange orb straddling the split glass boundary with subtle spring parallax */}
      <motion.div
        aria-hidden="true"
        style={shouldReduceMotion ? undefined : { x: orbX, y: orbY }}
        className="pointer-events-none absolute top-14 right-4 h-24 w-24 rounded-full bg-[var(--orb-warm)] opacity-90 sm:top-1/2 sm:right-auto sm:left-[50.5%] sm:h-28 sm:w-28 sm:-translate-x-1/2 sm:-translate-y-1/2"
      />

      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-[1.02fr_1fr]">
        {/* Element 1 of 2 allowed frosted glass surfaces (R-10). */}
        <div className="kumi-glass-pane flex flex-col justify-between border-b border-[var(--glass-border)] p-6 sm:border-r sm:border-b-0 sm:p-7 sm:pr-16">
          <div>
            <p className="text-[0.75rem] font-normal text-[var(--text-muted)]">
              {semesterName || 'Belum ada semester aktif'}
            </p>
            <div className="mt-3">
              <div className="kumi-display text-[2.25rem] font-semibold text-[var(--text-primary)] sm:text-[2.625rem]">
                {hero.dayShort}
              </div>
              <div className="kumi-display kumi-tabular text-[1.75rem] font-light text-[var(--text-muted)] sm:text-[2.125rem]">
                {hero.dateNumber} {hero.monthShort}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-baseline gap-2.5 text-[0.8125rem]">
            <span
              data-testid="app-live-clock"
              className="kumi-display kumi-tabular text-[0.9375rem] font-semibold text-[var(--text-primary)]"
            >
              {clockText}
            </span>
            <span className="font-semibold text-[var(--accent)]">{tzLabel}</span>
          </div>
        </div>

        <div className="flex flex-col justify-between bg-[var(--bg-surface)] p-6 sm:bg-transparent sm:p-7 sm:pl-20">
          <div className="space-y-2">
            <h1 className="kumi-display text-[1.125rem] font-semibold text-[var(--text-primary)]">
              Tugas Sekarang
            </h1>
            <p className="text-[0.84375rem] text-[var(--text-muted)]">
              {unfinishedCount === 0
                ? 'Semua tugas sudah selesai.'
                : `${unfinishedCount} tugas belum selesai.`}
            </p>
            {overdueCount > 0 && (
              <p className="text-[0.84375rem] font-semibold text-[var(--danger)]">
                {overdueCount} tugas sudah melewati deadline.
              </p>
            )}
          </div>

          <div className="mt-6 flex items-center justify-end">
            <PillBridgeButton
              label="Tambah tugas"
              onClick={onQuickCreate}
              data-testid="hero-add-task-btn"
            />
          </div>
        </div>
      </div>
    </motion.section>
  );
}
