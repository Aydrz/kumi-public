import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SPRING_SNAPPY } from '../core/motion';
import type { KumiTab, ThemePreference } from '../types/domain';
import { BrandLogo } from './BrandLogo';
import {
  BookIcon,
  CalendarIcon,
  ChecklistIcon,
  ClockIcon,
  HomeIcon,
  LockIcon,
  MoonIcon,
  SunIcon,
  UserIcon
} from './Icons';

interface AppShellProps {
  activeTab: KumiTab;
  onSelectTab: (tab: KumiTab) => void;
  userDisplayName: string;
  semesterName: string;
  themePreference: ThemePreference;
  isDark: boolean;
  onQuickToggleTheme: () => void;
  onLockNow: () => void;
  overdueCount: number;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: Exclude<KumiTab, 'pengaturan'>;
  label: string;
  icon: (active: boolean) => ReactNode;
}> = [
  { id: 'beranda', label: 'Beranda', icon: () => <HomeIcon size={20} /> },
  { id: 'tugas', label: 'Tugas', icon: () => <ChecklistIcon size={20} /> },
  { id: 'jadwal', label: 'Jadwal', icon: () => <ClockIcon size={20} /> },
  { id: 'kalender', label: 'Kalender', icon: () => <CalendarIcon size={20} /> },
  { id: 'kuliah', label: 'Kuliah', icon: () => <BookIcon size={20} /> }
];

const TAB_TITLES: Record<KumiTab, string> = {
  beranda: 'Beranda',
  tugas: 'Daftar Tugas',
  jadwal: 'Jadwal Kuliah',
  kalender: 'Kalender',
  kuliah: 'Mata Kuliah',
  pengaturan: 'Pengaturan'
};

export function AppShell({
  activeTab,
  onSelectTab,
  userDisplayName,
  semesterName,
  isDark,
  onQuickToggleTheme,
  onLockNow,
  overdueCount,
  children
}: AppShellProps) {
  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:grid lg:grid-cols-[248px_1fr]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-6 sticky top-0 h-dvh">
        <div className="space-y-8">
          <div className="px-2">
            <BrandLogo />
          </div>

          <nav aria-label="Menu utama" className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  data-testid={`nav-desktop-${item.id}`}
                  className={`kumi-pressable relative flex min-h-[44px] w-full items-center justify-between rounded-[14px] px-3.5 py-2.5 text-left text-[0.84375rem] font-semibold cursor-pointer ${
                    isActive
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="kumi-sidebar-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-[14px] bg-[var(--bg-elevated)]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-3">
                    {item.icon(isActive)}
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'tugas' && overdueCount > 0 && (
                    <span className="relative z-10 kumi-tabular rounded-full bg-[var(--danger-bg)] px-2 py-0.5 text-[0.75rem] font-semibold text-[var(--danger)]">
                      {overdueCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4 px-2">
          <div>
            <p className="text-[0.75rem] text-[var(--text-muted)]">Semester aktif</p>
            <p className="truncate text-[0.8125rem] font-semibold text-[var(--text-primary)]">
              {semesterName || 'Belum diatur'}
            </p>
          </div>
          <p className="text-[0.75rem] text-[var(--text-muted)]">
            Masuk sebagai <span className="font-semibold text-[var(--text-primary)]">{userDisplayName}</span>
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden">
                <BrandLogo compact />
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={activeTab}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  className="hidden lg:inline-block kumi-display text-[1.0625rem] font-semibold text-[var(--text-primary)] truncate"
                >
                  {TAB_TITLES[activeTab]}
                </motion.span>
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onQuickToggleTheme}
                aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
                title={isDark ? 'Mode terang' : 'Mode gelap'}
                data-testid="quick-theme-toggle"
                className="kumi-pressable inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer overflow-hidden"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={isDark ? 'sun' : 'moon'}
                    initial={{ opacity: 0, rotate: -45, scale: 0.8 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: 45, scale: 0.8 }}
                    transition={{ duration: 0.16 }}
                    className="inline-flex items-center justify-center"
                  >
                    {isDark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
                  </motion.span>
                </AnimatePresence>
              </button>

              <button
                type="button"
                onClick={onLockNow}
                aria-label="Kunci layar"
                title="Kunci layar"
                data-testid="quick-lock-btn"
                className="kumi-pressable inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
              >
                <LockIcon size={18} />
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('pengaturan')}
                aria-label="Buka pengaturan dan profil"
                aria-current={activeTab === 'pengaturan' ? 'page' : undefined}
                data-testid="profile-settings-btn"
                className={`kumi-pressable inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 text-[0.8125rem] font-semibold cursor-pointer ${
                  activeTab === 'pengaturan'
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                }`}
              >
                <UserIcon size={18} />
                <span className="hidden sm:inline">{userDisplayName}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-28 sm:px-6 sm:pt-6 lg:px-8 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Element 2 of 2 allowed frosted glass surfaces (R-10): Floating mobile bottom nav */}
      <nav
        aria-label="Navigasi bawah"
        className="kumi-glass-nav fixed right-3 bottom-3 left-3 z-40 rounded-[22px] border border-[var(--glass-border)] px-1.5 py-1.5 lg:hidden"
        style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
      >
        <div className="grid grid-cols-5 gap-0.5 sm:gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                data-testid={`nav-mobile-${item.id}`}
                className={`kumi-pressable relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[16px] px-1 py-1 text-[0.6875rem] sm:text-[0.75rem] font-semibold cursor-pointer ${
                  isActive ? 'text-[var(--cta-fg)]' : 'text-[var(--text-primary)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="kumi-mobile-nav-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-[16px] bg-[var(--cta-bg)]"
                  />
                )}
                <span className="relative z-10 inline-flex flex-col items-center justify-center gap-0.5 max-w-full">
                  {item.icon(isActive)}
                  <span className="truncate max-w-full">{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
