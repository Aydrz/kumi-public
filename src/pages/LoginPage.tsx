import { useEffect, useState, type FormEvent, type PointerEvent } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { EASE_OUT_EXPO, SPRING_GENTLE } from '../core/motion';
import { formatAppClock, formatAppHeroDate, getAppTimezoneLabel } from '../core/appDate';
import type { LocalAccountSummary } from '../data/repository';
import { useApp } from '../context/AppContext';
import { BrandLogo } from '../components/BrandLogo';
import { EyeIcon, EyeOffIcon, MoonIcon, SunIcon } from '../components/Icons';
import { PillBridgeButton } from '../components/PillBridgeButton';

export function LoginPage() {
  const {
    mode,
    isDark,
    quickToggleTheme,
    login,
    registerLocalAccount,
    listLocalAccounts,
    sessionExpiredMessage
  } = useApp();
  const shouldReduceMotion = useReducedMotion();

  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [localAccounts, setLocalAccounts] = useState<LocalAccountSummary[]>([]);
  const [accountsLoaded, setAccountsLoaded] = useState(mode !== 'demo');

  const [username, setUsername] = useState('');
  const [namaTampil, setNamaTampil] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (mode !== 'demo') return;
    let active = true;
    void listLocalAccounts().then((accounts) => {
      if (!active) return;
      setLocalAccounts(accounts);
      setAuthView(accounts.length === 0 ? 'register' : 'login');
      setAccountsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [mode, listLocalAccounts]);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const orbX = useSpring(rawX, SPRING_GENTLE);
  const orbY = useSpring(rawY, SPRING_GENTLE);

  function handlePointerMove(e: PointerEvent<HTMLElement>) {
    if (shouldReduceMotion || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    rawX.set(((e.clientX - rect.left) / rect.width - 0.5) * 20);
    rawY.set(((e.clientY - rect.top) / rect.height - 0.5) * 14);
  }

  function handlePointerLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  const heroDate = formatAppHeroDate(now);
  const clockText = formatAppClock(now);
  const tzLabel = getAppTimezoneLabel();
  const isRegisterView = mode === 'demo' && authView === 'register';

  function switchAuthView(next: 'login' | 'register') {
    setAuthView(next);
    setError('');
    setPassword('');
    setConfirmPassword('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!username.trim()) {
      setError('Isi username terlebih dahulu.');
      return;
    }

    if (isRegisterView && namaTampil.trim().length < 2) {
      setError('Nama tampil minimal 2 karakter.');
      return;
    }

    if (password.length < 10) {
      setError('Password minimal 10 karakter.');
      return;
    }

    if (isRegisterView && password !== confirmPassword) {
      setError('Konfirmasi password belum cocok.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      if (isRegisterView) {
        await registerLocalAccount({
          username,
          namaTampil,
          password
        });
      } else {
        await login(username, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : isRegisterView ? 'Gagal membuat akun.' : 'Gagal masuk.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] px-4 py-8 text-[var(--text-primary)] flex flex-col items-center justify-center">
      <div className="mb-4 flex w-full max-w-3xl items-center justify-between">
        <BrandLogo />
        <button
          type="button"
          onClick={quickToggleTheme}
          aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
          data-testid="login-theme-toggle"
          className="kumi-pressable inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
        >
          {isDark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
        </button>
      </div>

      <motion.main
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative w-full max-w-3xl overflow-hidden rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        {/* Warm orange orb straddling the split glass boundary with gentle spring parallax */}
        <motion.div
          aria-hidden="true"
          style={shouldReduceMotion ? undefined : { x: orbX, y: orbY }}
          className="pointer-events-none absolute top-14 right-4 h-24 w-24 rounded-full bg-[var(--orb-warm)] opacity-90 md:top-1/2 md:right-auto md:left-[45.2%] md:h-28 md:w-28 md:-translate-x-1/2 md:-translate-y-1/2"
        />

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-[0.95fr_1.15fr]">
          {/* Frosted split pane (Element 1 of 2 allowed) */}
          <section className="kumi-glass-pane flex flex-col justify-between border-b border-[var(--glass-border)] p-6 md:border-r md:border-b-0 md:p-8 md:pr-14">
            <div>
              <p className="text-[0.8125rem] font-normal text-[var(--text-muted)]">
                Kuliah Kami
              </p>
              <div className="mt-4">
                <div className="kumi-display text-[2.25rem] font-semibold text-[var(--text-primary)]">
                  {heroDate.dayShort}
                </div>
                <div className="kumi-display kumi-tabular text-[1.75rem] font-light text-[var(--text-muted)]">
                  {heroDate.dateNumber} {heroDate.monthShort}
                </div>
              </div>
            </div>

            <div className="mt-8 space-y-1.5">
              <div className="flex flex-wrap items-baseline gap-2 text-[0.8125rem]">
                <span
                  data-testid="login-live-clock"
                  className="kumi-display kumi-tabular text-[0.9375rem] font-semibold text-[var(--text-primary)]"
                >
                  {clockText}
                </span>
                <span className="font-semibold text-[var(--accent)]">{tzLabel}</span>
              </div>
              <p className="text-[0.75rem] text-[var(--text-muted)]">
                {mode === 'demo' ? 'Mode Demo Lokal (Browser)' : 'Mode Cloud (Supabase)'}
              </p>
            </div>
          </section>

          <section className="bg-[var(--bg-surface)] p-6 md:bg-transparent md:p-8 md:pl-20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="kumi-display text-[1.375rem] font-semibold text-[var(--text-primary)]">
                {isRegisterView ? 'Buat Akun Lokal' : 'Masuk'}
              </h1>

              {mode === 'demo' && accountsLoaded && localAccounts.length > 0 && (
                <div
                  role="group"
                  aria-label="Mode akses lokal"
                  className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => switchAuthView('login')}
                    aria-pressed={!isRegisterView}
                    data-testid="auth-tab-login"
                    className={`min-h-[34px] rounded-full px-3 text-[0.75rem] font-semibold cursor-pointer ${
                      !isRegisterView
                        ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => switchAuthView('register')}
                    aria-pressed={isRegisterView}
                    data-testid="auth-tab-register"
                    className={`min-h-[34px] rounded-full px-3 text-[0.75rem] font-semibold cursor-pointer ${
                      isRegisterView
                        ? 'bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Buat Akun
                  </button>
                </div>
              )}
            </div>

            {mode === 'demo' && (
              <p className="mt-2 text-[0.8125rem] text-[var(--text-muted)]">
                {isRegisterView
                  ? 'Data dan akun disimpan lokal di browser ini tanpa password bawaan. Buat kredensial sendiri.'
                  : localAccounts.length > 0
                    ? `Akun lokal di perangkat ini: ${localAccounts.map((a) => a.username).join(', ')}`
                    : 'Buat akun lokal terlebih dahulu untuk mulai menggunakan KuMi.'}
              </p>
            )}

            {sessionExpiredMessage && (
              <div
                role="alert"
                className="mt-4 rounded-[12px] border border-[var(--warning)] bg-[var(--warning-bg)] px-4 py-3 text-[0.8125rem] font-semibold text-[var(--warning)]"
              >
                {sessionExpiredMessage}
              </div>
            )}

            {error && (
              <div
                role="alert"
                data-testid="login-error"
                className="mt-4 rounded-[12px] border border-[var(--danger)] bg-[var(--danger-bg)] px-4 py-3 text-[0.8125rem] font-semibold text-[var(--danger)]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {isRegisterView && (
                <div>
                  <label htmlFor="register-display-name" className="block text-[0.8125rem] font-semibold">
                    Nama tampil
                  </label>
                  <input
                    id="register-display-name"
                    type="text"
                    autoComplete="name"
                    value={namaTampil}
                    onChange={(e) => setNamaTampil(e.target.value)}
                    placeholder="Contoh: Rina Putri"
                    data-testid="register-name-input"
                    className="mt-1.5 min-h-[46px] w-full rounded-[14px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[0.875rem] text-[var(--text-primary)]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="login-username" className="block text-[0.8125rem] font-semibold">
                  {mode === 'supabase' ? 'Username atau Email' : 'Username'}
                </label>
                <input
                  id="login-username"
                  type="text"
                  autoCapitalize="none"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={isRegisterView ? 'Contoh: rina (huruf kecil, min. 3 karakter)' : 'Masukkan username'}
                  data-testid="login-username-input"
                  className="mt-1.5 min-h-[46px] w-full rounded-[14px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[0.875rem] text-[var(--text-primary)]"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-[0.8125rem] font-semibold">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isRegisterView ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 10 karakter"
                    data-testid="login-password-input"
                    className="min-h-[46px] w-full rounded-[14px] border border-[var(--border-control)] bg-[var(--bg-canvas)] py-2.5 pr-12 pl-4 text-[0.875rem] text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] absolute top-1/2 right-1 -translate-y-1/2 cursor-pointer"
                  >
                    {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                  </button>
                </div>
              </div>

              {isRegisterView && (
                <div>
                  <label htmlFor="register-confirm-password" className="block text-[0.8125rem] font-semibold">
                    Ulangi password
                  </label>
                  <input
                    id="register-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ketik ulang password"
                    data-testid="register-confirm-password-input"
                    className="mt-1.5 min-h-[46px] w-full rounded-[14px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[0.875rem] text-[var(--text-primary)]"
                  />
                </div>
              )}

              <div className="flex items-center justify-end pt-3">
                <PillBridgeButton
                  type="submit"
                  label={
                    submitting
                      ? 'Memproses...'
                      : isRegisterView
                        ? 'Buat akun'
                        : 'Masuk'
                  }
                  disabled={submitting}
                  data-testid="login-submit-btn"
                />
              </div>
            </form>
          </section>
        </div>
      </motion.main>
    </div>
  );
}
