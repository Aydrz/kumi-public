import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../core/motion';
import { CheckIcon, ChevronDownIcon } from './Icons';

export interface KumiSelectOption {
  value: string;
  label: string;
  dotColor?: string;
  badge?: string;
}

interface KumiSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (value: string) => void;
  options: KumiSelectOption[];
  placeholder?: string;
  size?: 'default' | 'compact';
  surface?: 'canvas' | 'surface';
  className?: string;
  disabled?: boolean;
  'data-testid'?: string;
}

interface MenuCoords {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
  openUp: boolean;
}

export function KumiSelect({
  id,
  ariaLabel,
  value,
  onChange,
  options,
  placeholder,
  size = 'default',
  surface = 'canvas',
  className = '',
  disabled = false,
  'data-testid': dataTestId
}: KumiSelectProps) {
  const shouldReduceMotion = useReducedMotion();
  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  function computePosition() {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const width = Math.min(Math.max(rect.width, 176), window.innerWidth - 16);
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
    const maxHeight = Math.max(140, Math.min(264, openUp ? spaceAbove - 8 : spaceBelow - 8));

    setCoords(
      openUp
        ? {
            left,
            width,
            bottom: window.innerHeight - rect.top + 6,
            maxHeight,
            openUp: true
          }
        : {
            left,
            width,
            top: rect.bottom + 6,
            maxHeight,
            openUp: false
          }
    );
  }

  function openMenu() {
    if (disabled || options.length === 0) return;
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }

  useLayoutEffect(() => {
    if (!open) return;
    computePosition();
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const target = optionRefs.current[highlightedIndex];
    target?.scrollIntoView({ block: 'nearest' });
  }, [open, highlightedIndex]);

  useEffect(() => {
    if (!open) return;

    function handleResize() {
      computePosition();
    }

    function handlePointerDown(e: PointerEvent) {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    }

    function handleScroll(e: Event) {
      const target = e.target as Node | null;
      if (target && menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    }

    function handleOpenKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) => (options.length === 0 ? 0 : (prev + 1) % options.length));
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          options.length === 0 ? 0 : (prev - 1 + options.length) % options.length
        );
        return;
      }

      if (e.key === 'Home') {
        e.preventDefault();
        setHighlightedIndex(0);
        return;
      }

      if (e.key === 'End') {
        e.preventDefault();
        setHighlightedIndex(Math.max(0, options.length - 1));
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        const picked = options[highlightedIndex];
        if (picked) {
          onChange(picked.value);
        }
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }

      if (e.key === 'Tab') {
        setOpen(false);
      }
    }

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('keydown', handleOpenKeyDown, true);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('keydown', handleOpenKeyDown, true);
    };
  }, [open, options, highlightedIndex, onChange]);

  function handleTriggerKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>) {
    if (open) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openMenu();
    }
  }

  const heightClass = size === 'compact' ? 'h-9 sm:h-10' : 'h-10 sm:h-11';
  const surfaceClass = surface === 'surface' ? 'bg-[var(--bg-surface)]' : 'bg-[var(--bg-canvas)]';
  const borderClass = open
    ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/20'
    : 'border-[var(--border-control)] hover:bg-[var(--bg-elevated)]/65';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        data-testid={dataTestId}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`inline-flex ${heightClass} min-w-0 items-center justify-between gap-2 rounded-[10px] sm:rounded-[12px] border ${surfaceClass} ${borderClass} px-3 text-left text-[0.8125rem] sm:text-[0.84375rem] font-normal text-[var(--text-primary)] transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {selectedOption?.dotColor && (
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: selectedOption.dotColor }}
            />
          )}
          <span
            className={`truncate ${
              selectedOption ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
            }`}
          >
            {selectedOption?.label ?? placeholder ?? 'Pilih'}
          </span>
          {selectedOption?.badge && (
            <span
              className={`shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[0.75rem] font-semibold ${
                selectedOption.badge === 'Aktif'
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {selectedOption.badge}
            </span>
          )}
        </span>

        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={shouldReduceMotion ? { duration: 0.1 } : SPRING_SNAPPY}
          aria-hidden="true"
          className="shrink-0 text-[var(--text-muted)]"
        >
          <ChevronDownIcon size={16} />
        </motion.span>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={menuRef}
                role="listbox"
                id={listboxId}
                aria-label={ariaLabel}
                initial={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.96, y: coords.openUp ? 6 : -6 }
                }
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.96, y: coords.openUp ? 4 : -4 }
                }
                transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                style={{
                  position: 'fixed',
                  left: coords.left,
                  width: coords.width,
                  ...(coords.openUp ? { bottom: coords.bottom } : { top: coords.top }),
                  maxHeight: coords.maxHeight,
                  transformOrigin: coords.openUp ? 'bottom center' : 'top center'
                }}
                className="z-[70] overflow-y-auto rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-elevated)] ring-1 ring-[var(--glass-border)]"
              >
                {options.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <button
                      key={opt.value}
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                        triggerRef.current?.focus();
                      }}
                      className={`flex min-h-[38px] w-full items-center justify-between gap-2.5 rounded-[10px] px-3 py-2 text-left text-[0.8125rem] text-[var(--text-primary)] transition-colors duration-100 cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--bg-elevated)] font-semibold'
                          : isHighlighted
                            ? 'bg-[var(--bg-elevated)]/85 font-normal'
                            : 'font-normal hover:bg-[var(--bg-elevated)]/70'
                      }`}
                    >
                      <span className="flex min-w-0 flex-1 items-center gap-2.5">
                        {opt.dotColor && (
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: opt.dotColor }}
                          />
                        )}
                        <span className="truncate">{opt.label}</span>
                        {opt.badge && (
                          <span
                            className={`shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[0.75rem] font-semibold ${
                              opt.badge === 'Aktif'
                                ? 'text-[var(--accent)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </span>
                      {isSelected && (
                        <CheckIcon size={15} className="shrink-0 text-[var(--accent)]" />
                      )}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
