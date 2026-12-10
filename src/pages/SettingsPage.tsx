import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { BackupPayload, ThemePreference } from '../types/domain';
import { parseAndValidateBackup } from '../core/backupSchema';
import { daysUntilPermanentDelete, formatAppDateTime, getAppTimezoneLabel } from '../core/appDate';
import {
  getActivePushEndpoint,
  isIosDevice,
  isPushSupported,
  isStandalonePwa,
  subscribeBrowserPush,
  triggerLocalTestNotification,
  unsubscribeBrowserPush
} from '../data/pushClient';
import { useApp } from '../context/AppContext';
import {
  BellIcon,
  DownloadIcon,
  LockIcon,
  MonitorIcon,
  MoonIcon,
  RotateCcwIcon,
  SunIcon,
  TrashIcon,
  UploadIcon
} from '../components/Icons';
import { ModalSheet } from '../components/ModalSheet';

export function SettingsPage() {
  const {
    session,
    currentProfile,
    themePreference,
    setThemePreference,
    lastBackupAt,
    deletedTasks,
    updateNotificationPrefs,
    exportBackupJson,
    restoreBackupJson,
    restoreDeletedTask,
    permanentlyDeleteTask,
    triggerPinChangeFlow,
    changePassword,
    lockNow,
    logout,
    savePushSub,
    removePushSub,
    pushToast
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pushEndpoint, setPushEndpoint] = useState<string | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [restoreError, setRestoreError] = useState('');
  const [confirmPermDeleteId, setConfirmPermDeleteId] = useState<string | null>(null);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    void getActivePushEndpoint().then(setPushEndpoint);
  }, []);

  async function handleEnableDevicePush() {
    setPushBusy(true);
    try {
      const sub = await subscribeBrowserPush();
      await savePushSub(sub);
      setPushEndpoint(sub.endpoint);
      pushToast({ message: 'Web Push aktif untuk perangkat ini.' });
    } catch (err) {
      pushToast({
        message: err instanceof Error ? err.message : 'Gagal mengaktifkan Web Push.'
      });
    } finally {
      setPushBusy(false);
    }
  }

  async function handleDisableDevicePush() {
    setPushBusy(true);
    try {
      const removed = await unsubscribeBrowserPush();
      if (removed) {
        await removePushSub(removed);
      }
      setPushEndpoint(null);
      pushToast({ message: 'Web Push perangkat ini dimatikan.' });
    } finally {
      setPushBusy(false);
    }
  }

  async function handleTestNotification() {
    const res = await triggerLocalTestNotification();
    pushToast({ message: res.message });
  }

  async function handleSelectBackupFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoreError('');
    try {
      const text = await file.text();
      const parsed = parseAndValidateBackup(text);
      if (!parsed.ok) {
        setRestoreError(parsed.error);
        return;
      }
      setPendingRestore(parsed.payload);
    } catch {
      setRestoreError('Gagal membaca file cadangan.');
    }
  }

  async function handleConfirmRestore() {
    if (!pendingRestore) return;
    try {
      await restoreBackupJson(pendingRestore);
      setPendingRestore(null);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'Gagal memulihkan data.');
      setPendingRestore(null);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword.length < 10) {
      setPasswordError('Password baru minimal 10 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password belum cocok.');
      return;
    }
    setPasswordError('');
    try {
      await changePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordModalOpen(false);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Gagal mengganti password.');
    }
  }

  const themeOptions: Array<{
    value: ThemePreference;
    label: string;
    icon: typeof SunIcon;
  }> = [
    { value: 'light', label: 'Terang', icon: SunIcon },
    { value: 'dark', label: 'Gelap', icon: MoonIcon },
    { value: 'system', label: 'Sistem', icon: MonitorIcon }
  ];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="kumi-display text-[1.375rem] font-semibold text-[var(--text-primary)]">
          Pengaturan
        </h1>
        <p className="text-[0.84375rem] text-[var(--text-muted)]">
          Tampilan, pengingat Web Push, cadangan data, pemulihan tugas, dan keamanan perangkat.
        </p>
      </div>

      {/* Account Overview */}
      <section className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div>
          <p className="text-[0.75rem] text-[var(--text-muted)]">Akun aktif</p>
          <h2 className="kumi-display text-[1.125rem] font-semibold text-[var(--text-primary)]">
            {session?.namaTampil ?? '-'} ({session?.username ?? '-'})
          </h2>
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="kumi-display text-[0.9375rem] font-semibold text-[var(--text-primary)]">
          Tampilan
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = themePreference === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setThemePreference(opt.value)}
                aria-pressed={active}
                data-testid={`theme-opt-${opt.value}`}
                className={`kumi-pressable flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] border px-3 text-[0.84375rem] font-semibold cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--cta-bg)] text-[var(--cta-fg)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                }`}
              >
                <Icon size={17} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Notifications */}
      <section className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BellIcon size={18} />
          <h2 className="kumi-display text-[0.9375rem] font-semibold text-[var(--text-primary)]">
            Pengingat (Web Push)
          </h2>
        </div>

        <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 cursor-pointer">
          <span className="text-[0.84375rem] font-semibold">Aktifkan pengingat untuk akun ini</span>
          <input
            type="checkbox"
            checked={currentProfile?.pengingatAktif ?? true}
            onChange={(e) =>
              void updateNotificationPrefs({ pengingatAktif: e.target.checked })
            }
            className="h-5 w-5"
          />
        </label>

        <label className="flex min-h-[44px] items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 cursor-pointer">
          <span className="text-[0.84375rem] font-semibold">
            Pengingat 30 menit sebelum kuliah
          </span>
          <input
            type="checkbox"
            checked={currentProfile?.pengingatJadwalAktif ?? true}
            onChange={(e) =>
              void updateNotificationPrefs({ pengingatJadwalAktif: e.target.checked })
            }
            className="h-5 w-5"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
          <label htmlFor="morning-summary-time" className="text-[0.84375rem] font-semibold">
            Jam ringkasan pagi ({getAppTimezoneLabel()})
          </label>
          <input
            id="morning-summary-time"
            type="time"
            value={currentProfile?.jamRingkasanPagi ?? '07:00'}
            onChange={(e) =>
              void updateNotificationPrefs({ jamRingkasanPagi: e.target.value })
            }
            className="min-h-[40px] rounded-[10px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 py-1 text-[0.84375rem] text-[var(--text-primary)]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {isPushSupported() && !pushEndpoint && (
            <button
              type="button"
              disabled={pushBusy}
              onClick={() => void handleEnableDevicePush()}
              className="kumi-pressable min-h-[44px] rounded-full bg-[var(--cta-bg)] px-5 py-2 text-[0.8125rem] font-semibold text-[var(--cta-fg)] cursor-pointer disabled:opacity-60"
            >
              Aktifkan push di perangkat ini
            </button>
          )}
          {pushEndpoint && (
            <button
              type="button"
              disabled={pushBusy}
              onClick={() => void handleDisableDevicePush()}
              className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.8125rem] font-semibold cursor-pointer"
            >
              Matikan push perangkat ini
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleTestNotification()}
            className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.8125rem] font-semibold cursor-pointer"
          >
            Uji notifikasi
          </button>
        </div>

        {(isIosDevice() || !isStandalonePwa()) && (
          <p className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-[0.8125rem] text-[var(--text-muted)]">
            Di iPhone atau iPad, pasang KuMi ke layar utama (Safari: ketuk Bagikan lalu pilih Tambah ke
            Layar Utama) agar notifikasi Web Push bisa tampil di latar belakang.
          </p>
        )}
      </section>

      {/* Backup & Restore */}
      <section className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="kumi-display text-[0.9375rem] font-semibold text-[var(--text-primary)]">
          Cadangan Data JSON
        </h2>
        <p className="text-[0.84375rem] text-[var(--text-muted)]">
          Cadangan terakhir:{' '}
          <span className="font-semibold text-[var(--text-primary)]">
            {lastBackupAt ? formatAppDateTime(lastBackupAt) : 'Belum pernah disimpan'}
          </span>
        </p>

        {restoreError && (
          <div
            role="alert"
            className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-bg)] px-4 py-2.5 text-[0.8125rem] font-semibold text-[var(--danger)]"
          >
            {restoreError}
          </div>
        )}

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => void exportBackupJson()}
            data-testid="settings-backup-btn"
            className="kumi-pressable inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--cta-bg)] px-5 py-2 text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer"
          >
            <DownloadIcon size={17} />
            <span>Simpan cadangan</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            data-testid="settings-restore-btn"
            className="kumi-pressable inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer"
          >
            <UploadIcon size={17} />
            <span>Pulihkan dari cadangan</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleSelectBackupFile(e)}
            className="hidden"
          />
        </div>
      </section>

      {/* Recently Deleted 30 Days */}
      <section className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="kumi-display text-[0.9375rem] font-semibold text-[var(--text-primary)]">
            Baru Dihapus (30 hari)
          </h2>
          <span className="kumi-tabular text-[0.8125rem] text-[var(--text-muted)]">
            {deletedTasks.length} tugas
          </span>
        </div>

        {deletedTasks.length === 0 ? (
          <p className="text-[0.84375rem] text-[var(--text-muted)]">
            Belum ada tugas yang dihapus.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {deletedTasks.map((task) => {
              const daysLeft = task.dihapusPada ? daysUntilPermanentDelete(task.dihapusPada) : 30;
              return (
                <li
                  key={task.id}
                  data-testid={`trash-item-${task.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[0.84375rem] font-semibold text-[var(--text-primary)]">
                      {task.judul}
                    </p>
                    <p className="kumi-tabular text-[0.75rem] text-[var(--text-muted)]">
                      Akan terhapus permanen dalam {daysLeft} hari
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void restoreDeletedTask(task.id)}
                      data-testid={`restore-trash-${task.id}`}
                      className="kumi-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-[0.75rem] font-semibold cursor-pointer"
                    >
                      <RotateCcwIcon size={15} />
                      <span>Pulihkan</span>
                    </button>

                    {confirmPermDeleteId === task.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          void permanentlyDeleteTask(task.id);
                          setConfirmPermDeleteId(null);
                        }}
                        className="kumi-pressable min-h-[40px] rounded-full bg-[var(--danger)] px-3.5 text-[0.75rem] font-semibold text-white cursor-pointer"
                      >
                        Konfirmasi hapus
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmPermDeleteId(task.id)}
                        aria-label={`Hapus permanen ${task.judul}`}
                        className="kumi-pressable inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--danger)] cursor-pointer"
                      >
                        <TrashIcon size={15} />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Security */}
      <section className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <LockIcon size={18} />
          <h2 className="kumi-display text-[0.9375rem] font-semibold text-[var(--text-primary)]">
            Keamanan
          </h2>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={triggerPinChangeFlow}
            data-testid="settings-change-pin-btn"
            className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer"
          >
            Ganti PIN perangkat
          </button>

          <button
            type="button"
            onClick={() => setPasswordModalOpen(true)}
            data-testid="settings-change-password-btn"
            className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer"
          >
            Ganti password
          </button>

          <button
            type="button"
            onClick={lockNow}
            data-testid="settings-lock-btn"
            className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer"
          >
            Kunci layar
          </button>

          <button
            type="button"
            onClick={() => void logout()}
            data-testid="settings-logout-btn"
            className="kumi-pressable min-h-[44px] rounded-full border border-[var(--danger)] bg-[var(--danger-bg)] px-5 py-2 text-[0.84375rem] font-semibold text-[var(--danger)] cursor-pointer"
          >
            Keluar
          </button>
        </div>
      </section>

      {/* Confirm Restore Modal */}
      <ModalSheet
        open={Boolean(pendingRestore)}
        onClose={() => setPendingRestore(null)}
        title="Pulihkan data dari cadangan?"
        maxWidthClass="max-w-md"
      >
        <p className="text-[0.84375rem] text-[var(--text-muted)]">
          File cadangan berisi {pendingRestore?.tasks.length ?? 0} tugas dan{' '}
          {pendingRestore?.courses.length ?? 0} mata kuliah. Sebelum menimpa, KuMi akan mengunduh
          cadangan pengaman data saat ini terlebih dahulu.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setPendingRestore(null)}
            className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => void handleConfirmRestore()}
            className="kumi-pressable min-h-[44px] rounded-full bg-[var(--cta-bg)] px-5 py-2 text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer"
          >
            Ya, pulihkan sekarang
          </button>
        </div>
      </ModalSheet>

      {/* Change Password Modal */}
      <ModalSheet
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Ganti Password"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          {passwordError && (
            <div
              role="alert"
              className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-bg)] px-4 py-2.5 text-[0.8125rem] font-semibold text-[var(--danger)]"
            >
              {passwordError}
            </div>
          )}

          <div>
            <label htmlFor="new-pw" className="block text-[0.8125rem] font-semibold">
              Password baru (minimal 10 karakter)
            </label>
            <input
              id="new-pw"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[0.84375rem] text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="confirm-pw" className="block text-[0.8125rem] font-semibold">
              Ulangi password baru
            </label>
            <input
              id="confirm-pw"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[0.84375rem] text-[var(--text-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPasswordModalOpen(false)}
              className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="kumi-pressable min-h-[44px] rounded-full bg-[var(--cta-bg)] px-6 py-2 text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer"
            >
              Simpan password
            </button>
          </div>
        </form>
      </ModalSheet>
    </div>
  );
}
