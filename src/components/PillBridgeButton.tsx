import { motion, type HTMLMotionProps } from 'framer-motion';
import { SPRING_SNAPPY } from '../core/motion';
import { ChevronRightIcon } from './Icons';

interface PillBridgeButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  label: string;
}

// Signature visual motif from uploaded reference: connected capsule pill + linked chevron disc.
export function PillBridgeButton({
  label,
  className = '',
  type = 'button',
  ...props
}: PillBridgeButtonProps) {
  return (
    <motion.button
      type={type}
      whileHover="hover"
      whileTap={{ scale: 0.96 }}
      transition={SPRING_SNAPPY}
      className={`group inline-flex min-h-[40px] sm:min-h-[44px] shrink-0 items-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      {...props}
    >
      <span className="inline-flex h-10 sm:h-11 items-center rounded-full bg-[var(--cta-bg)] px-4 sm:px-5 text-[0.8125rem] sm:text-[0.84375rem] font-semibold tracking-[-0.01em] text-[var(--cta-fg)] transition-colors duration-150">
        {label}
      </span>
      <motion.span
        variants={{ hover: { x: 4 } }}
        transition={SPRING_SNAPPY}
        className="-ml-1.5 inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border-2 border-[var(--bg-surface)] bg-[var(--cta-bg)] text-[var(--cta-fg)] group-hover:bg-[var(--accent)] group-hover:text-[var(--on-accent)] transition-colors duration-150"
        aria-hidden="true"
      >
        <ChevronRightIcon size={16} />
      </motion.span>
    </motion.button>
  );
}
