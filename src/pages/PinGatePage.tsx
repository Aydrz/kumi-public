import { useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { SPRING_BOUNCE, SPRING_SNAPPY } from '../core/motion';
import { validateNewPin } from '../core/pinSecurity';
import { useApp } from '../context/AppContext';
import { BrandLogo } from '../components/BrandLogo';
import { MoonIcon, SunIcon } from '../components/Icons';

export function PinGatePage() {
  const {
    session,
    pinGateMode,
    isDark,
    quickToggleTheme,
    completePinSetup,
    submitUnlockPin,
    forgotPinReset
  } = useApp();
  const shouldReduceMotion = useReducedMotion();

  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [firstPin, setFirstPin] = useState('');
  const [pinValue, setPinValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmForgot, setConfirmForgot] = useState(false);
  const [shakeCount, setShakeCount] = useState(0);

  useEffect(() => {
    setStep('enter');
    setFirstPin('');
    setPinValue('');
    setError('');
    setConfirmForgot(false);
  }, [pinGateMode]);

  const handleCompleteDigits = useCallback(
    async (fullPin: string) => {
      if (busy) return;
      if (pinGateMode === 'unlock') {
        setBusy(true);
        const result = await submitUnlockPin(fullPin);
        setBusy(false);
        if (!result.ok) {
          setError(result.error ?? 'PIN salah.');
          setPinValue('');
          setShakeCount((c) => c + 1);
        }
        return;
      }

      if (pinGateMode === 'setup') {
        if (step === 'enter') {
          const check = validateNewPin(fullPin);
          if (!check.valid) {
            setError(check.reason ?? 'PIN tidak memenuhi syarat.');
            setPinValue('');
            setShakeCount((c) => c + 1);
            return;
          }
          setFirstPin(fullPin);
          setPinValue('');
          setError('');
          setStep('confirm');
        } else {
          if (fullPin !== firstPin) {
            setError('Konfirmasi PIN tidak sama. Ulangi lagi.');
            setPinValue('');
            setFirstPin('');
            setStep('enter');
            setShakeCount((c) => c + 1);
            return;
          }
          setBusy(true);
          try {
            await completePinSetup(fullPin);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Gagal menyimpan PIN.');
            setPinValue('');
            setStep('enter');
          } finally {
            setBusy(false);
          }
        }
      }
    },
    [busy, pinGateMode, submitUnlockPin, step, firstPin, completePinSetup]
  );

  const appendDigit = useCallback(
    (digit: string) => {
      if (busy || pinValue.length >= 6) return;
      const next = `${pinValue}${digit}`;
      setPinValue(next);
      setError('');
      if (next.length === 6) {
        void handleCompleteDigits(next);
      }
    },
    [busy, pinValue, handleCompleteDigits]
  );

  const removeLastDigit = useCallback(() => {
    if (busy) return;
    setPinValue((prev) => prev.slice(0, -1));
  }, [busy]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (/^\d$/.test(e.key)) {
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        removeLastDigit();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [appendDigit, removeLastDigit]);

  const heading =
    pinGateMode === 'setup'
      ? step === 'enter'
        ? 'Buat PIN baru'
        : 'Ulangi PIN baru'
      : 'Masukkan PIN';

  const subtitle =
    pinGateMode === 'setup'
      ? step === 'enter'
        ? 'Pilih 6 angka yang tidak berulang atau berurutan. PIN disimpan terenkripsi hanya di perangkat ini.'
        : 'Ketik ulang 6 angka PIN yang barusan kamu pilih.'
      : `Layar terkunci untuk ${session?.namaTampil ?? 'akunmu'}.`;

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Kosongkan', '0', 'Hapus'];

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] px-4 py-8 text-[var(--text-primary)] flex flex-col items-center justify-center">
      <div className="mb-4 flex w-full max-w-md items-center justify-between">
        <BrandLogo />
        <button
          type="button"
          onClick={quickToggleTheme}
          aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
          className="kumi-pressable inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
        >
          {isDark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
        </button>
      </div>

      <main className="w-full max-w-md rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <div className="text-center">
          <h1 className="kumi-display text-[1.3125rem] font-semibold text-[var(--text-primary)]">
            {heading}
          </h1>
          <p className="mt-1.5 text-[0.84375rem] text-[var(--text-muted)]">{subtitle}</p>
        </div>

        {/* 6-dot PIN indicator */}
        <motion.div
          key={shakeCount}
          animate={
            shakeCount > 0 && !shouldReduceMotion
              ? { x: [0, -8, 8, -5, 5, 0] }
              : { x: 0 }
          }
          transition={{ duration: 0.28 }}
          className="my-6 flex items-center justify-center gap-3"
          aria-label={`Sudah diisi ${pinValue.length} dari 6 angka`}
        >
          {Array.from({ length: 6 }).map((_, idx) => {
            const filled = idx < pinValue.length;
            return (
              <motion.span
                key={idx}
                animate={
                  filled && !shouldReduceMotion
                    ? { scale: [0.75, 1.25, 1] }
                    : { scale: 1 }
                }
                transition={SPRING_BOUNCE}
                className={`h-4 w-4 rounded-full border-2 transition-colors ${
                  filled
                    ? 'border-[var(--accent)] bg-[var(--accent)]'
                    : 'border-[var(--border-control)] bg-transparent'
                }`}
              />
            );
          })}
        </motion.div>

        {error && (
          <div
            role="alert"
            data-testid="pin-error"
            className="mb-4 rounded-[12px] border border-[var(--danger)] bg-[var(--danger-bg)] px-4 py-2.5 text-center text-[0.8125rem] font-semibold text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {keys.map((label) => {
            if (label === 'Kosongkan') {
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setPinValue('')}
                  className="kumi-pressable min-h-[54px] rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[0.8125rem] font-semibold text-[var(--text-muted)] cursor-pointer"
                >
                  Ulang
                </button>
              );
            }
            if (label === 'Hapus') {
              return (
                <button
                  key={label}
                  type="button"
                  onClick={removeLastDigit}
                  data-testid="pin-backspace"
                  className="kumi-pressable min-h-[54px] rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[0.8125rem] font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  Hapus
                </button>
              );
            }
            return (
              <motion.button
                key={label}
                type="button"
                whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                transition={SPRING_SNAPPY}
                onClick={() => appendDigit(label)}
                data-testid={`pin-key-${label}`}
                className="kumi-tabular min-h-[54px] rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[1.0625rem] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                {label}
              </motion.button>
            );
          })}
        </div>

        {pinGateMode === 'unlock' && (
          <div className="mt-6 border-t border-[var(--border-subtle)] pt-4 text-center">
            {!confirmForgot ? (
              <button
                type="button"
                onClick={() => setConfirmForgot(true)}
                data-testid="forgot-pin-btn"
                className="min-h-[44px] px-4 text-[0.84375rem] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                Lupa PIN?
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-[0.8125rem] text-[var(--text-muted)]">
                  Kamu akan keluar dari sesi sekarang dan harus masuk ulang pakai password.
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void forgotPinReset()}
                    data-testid="confirm-forgot-pin-btn"
                    className="kumi-pressable min-h-[44px] rounded-full bg-[var(--cta-bg)] px-4 py-2 text-[0.8125rem] font-semibold text-[var(--cta-fg)] cursor-pointer"
                  >
                    Ya, masuk pakai password
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmForgot(false)}
                    className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-[0.8125rem] font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
