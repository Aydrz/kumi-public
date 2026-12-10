import { motion } from 'framer-motion';
import { SPRING_GENTLE } from '../core/motion';

interface BrandLogoProps {
  compact?: boolean;
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <motion.div
      whileHover="hover"
      className="inline-flex items-center gap-2.5 select-none"
    >
      <svg
        width={compact ? 32 : 36}
        height={compact ? 32 : 36}
        viewBox="0 0 512 512"
        className="shrink-0 rounded-[9px]"
        aria-hidden="true"
      >
        <rect x="16" y="16" width="480" height="480" rx="112" fill="#18181B" />
        <rect x="20" y="20" width="472" height="472" rx="108" fill="none" stroke="#2D2D33" strokeWidth="6" />
        <path
          d="M148 134 V378 M148 256 L292 134 M206 207 L304 378"
          fill="none"
          stroke="#FF7A33"
          strokeWidth="44"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <motion.g
          variants={{ hover: { rotate: 45 } }}
          transition={SPRING_GENTLE}
          style={{ originX: '362px', originY: '146px' }}
          stroke="#F4F4F5"
          strokeWidth="7"
          strokeLinecap="round"
        >
          <line x1="362" y1="112" x2="362" y2="180" />
          <line x1="328" y1="146" x2="396" y2="146" />
          <line x1="338" y1="122" x2="386" y2="170" />
          <line x1="338" y1="170" x2="386" y2="122" />
          <line x1="349" y1="115" x2="375" y2="177" />
          <line x1="375" y1="115" x2="349" y2="177" />
        </motion.g>
      </svg>
      <div className="leading-tight">
        <span className="kumi-display block text-[0.9375rem] font-semibold text-[var(--text-primary)]">
          KuMi
        </span>
        {!compact && (
          <span className="block text-[0.75rem] font-normal text-[var(--text-muted)]">
            Kuliah Kami
          </span>
        )}
      </div>
    </motion.div>
  );
}
