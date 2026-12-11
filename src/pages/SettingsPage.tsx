import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { BackupPayload, ThemePreference, UserProfile } from '../types/domain';
import { getConfiguredAdminUsernames } from '../data/repository';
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
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MonitorIcon,
  MoonIcon,
  PlusIcon,
  RotateCcwIcon,
  SunIcon,
  TrashIcon,
  UploadIcon,
  UserIcon
} from '../components/Icons';
import { ModalSheet } from '../components/ModalSheet';

export function SettingsPage() {
  const {
    session,
    profiles,
    currentProfile,
    canManageUsers,
    themePreference,
    setThemePreference,
    lastBackupAt,
    deletedTasks,
    updateNotificationPrefs,
    updateDisplayName,
    createMemberAccount,
    updateMemberAccount,
    deleteMemberAccount,
    exportBackupJson,
    restoreBackupJson,
    restoreDeletedTask,
    permanentlyDeleteTask,
    changePassword,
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

  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [renameError, setRenameError] = useState('');
  const [renameBusy, setRenameBusy] = useState(false);

  const [addUserModalOpen, setAddUserModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<UserProfile | null>(null);
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserDisplayName, setNewUserDisplayName] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserConfirmPassword, setNewUserConfirmPassword] = useState('');
  const [showNewUserPassword, setShowNewUserPassword] = useState(false);
  const [addUserError, setAddUserError] = useState('');
  const [addUserBusy, setAddUserBusy] = useState(false);
  const [confirmDeleteMember, setConfirmDeleteMember] = useState<UserProfile | null>(null);
  const [deleteUserError, setDeleteUserError] = useState('');
  const [deleteUserBusy, setDeleteUserBusy] = useState(false);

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

  function openRenameModal() {
    setDisplayNameDraft(session?.namaTampil ?? '');
    setRenameError('');
    setRenameModalOpen(true);
  }

  async function handleRenameSubmit(e: FormEvent) {
    e.preventDefault();
    const clean = displayNameDraft.trim();
    if (clean.length < 2) {
      setRenameError('Nama tampil minimal 2 karakter.');
      return;
    }
    if (clean.length > 60) {
      setRenameError('Nama tampil maksimal 60 karakter.');
      return;
    }
    setRenameBusy(true);
    setRenameError('');
    try {
      await updateDisplayName(clean);
      setRenameModalOpen(false);
    } catch (err) {
      setRenameError(err instanceof Error ? err.message : 'Gagal mengganti nama akun.');
    } finally {
      setRenameBusy(false);
    }
  }

  const configuredAdmins = getConfiguredAdminUsernames();
  const isSingleConfiguredSelfAdmin =
    Boolean(editingMember) &&
    editingMember?.id === session?.userId &&
    configuredAdmins.length === 1;

  function openAddUserModal() {
    setEditingMember(null);
    setNewUserUsername('');
    setNewUserDisplayName('');
    setNewUserPassword('');
    setNewUserConfirmPassword('');
    setShowNewUserPassword(false);
    setAddUserError('');
    setAddUserModalOpen(true);
  }

  function openEditUserModal(member: UserProfile) {
    setEditingMember(member);
    setNewUserUsername(member.username);
    setNewUserDisplayName(member.namaTampil);
    setNewUserPassword('');
    setNewUserConfirmPassword('');
    setShowNewUserPassword(false);
    setAddUserError('');
    setAddUserModalOpen(true);
  }

  async function handleAddUserSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanUsername = newUserUsername.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,24}$/.test(cleanUsername)) {
      setAddUserError(
        'Username harus 3 sampai 24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).'
      );
      return;
    }

    if (editingMember) {
      const cleanDisplayName = newUserDisplayName.trim();
      if (cleanDisplayName.length < 2 || cleanDisplayName.length > 60) {
        setAddUserError('Nama tampil harus 2 sampai 60 karakter.');
        return;
      }
      if (newUserPassword.length > 0) {
        if (newUserPassword.length < 10) {
          setAddUserError('Password baru minimal 10 karakter.');
          return;
        }
        if (newUserPassword !== newUserConfirmPassword) {
          setAddUserError('Konfirmasi password belum cocok.');
          return;
        }
      }
      setAddUserBusy(true);
      setAddUserError('');
      try {
        await updateMemberAccount({
          userId: editingMember.id,
          username: cleanUsername,
          namaTampil: cleanDisplayName,
          password: newUserPassword || undefined
        });
        setAddUserModalOpen(false);
        setEditingMember(null);
      } catch (err) {
        setAddUserError(err instanceof Error ? err.message : 'Gagal memperbarui data user.');
      } finally {
        setAddUserBusy(false);
      }
      return;
    }

    if (newUserPassword.length < 10) {
      setAddUserError('Password minimal 10 karakter.');
      return;
    }
    if (newUserPassword !== newUserConfirmPassword) {
      setAddUserError('Konfirmasi password belum cocok.');
      return;
    }
    setAddUserBusy(true);
    setAddUserError('');
    try {
      await createMemberAccount({
        username: cleanUsername,
        namaTampil: newUserDisplayName.trim() || undefined,
        password: newUserPassword
      });
      setAddUserModalOpen(false);
    } catch (err) {
      setAddUserError(err instanceof Error ? err.message : 'Gagal menambahkan user baru.');
    } finally {
      setAddUserBusy(false);
    }
  }

  async function handleConfirmDeleteUser() {
    if (!confirmDeleteMember) return;
    setDeleteUserBusy(true);
    setDeleteUserError('');
    try {
      await deleteMemberAccount(confirmDeleteMember.id);
      setConfirmDeleteMember(null);
    } catch (err) {
      setDeleteUserError(err instanceof Error ? err.message : 'Gagal menghapus user.');
    } finally {
      setDeleteUserBusy(false);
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
          Tampilan, pengingat Web Push, cadangan data, pemulihan tugas, dan keamanan akun.
        </p>
      </div>

      {/* Account Overview */}
      <section className="rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.75rem] text-[var(--text-muted)]">Akun aktif</p>
            <h2
              data-testid="settings-active-account"
              className="kumi-display text-[1.125rem] font-semibold text-[var(--text-primary)] truncate"
            >
              {session?.namaTampil ?? '-'} ({session?.username ?? '-'})
            </h2>
          </div>

          <button
            type="button"
            onClick={openRenameModal}
            data-testid="settings-rename-btn"
            className="kumi-pressable inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-[0.8125rem] font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            <EditIcon size={16} />
            <span>Ubah nama</span>
          </button>
        </div>

        {canManageUsers && (
          <div className="border-t border-[var(--border-subtle)] pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <UserIcon size={17} />
                <h3 className="kumi-display text-[0.9375rem] font-semibold text-[var(--text-primary)]">
                  Kelola Anggota
                </h3>
                <span className="kumi-tabular text-[0.75rem] text-[var(--text-muted)]">
                  ({profiles.length} akun)
                </span>
              </div>

              <button
                type="button"
                onClick={openAddUserModal}
                data-testid="settings-add-user-btn"
                className="kumi-pressable inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--cta-bg)] px-5 py-2 text-[0.8125rem] font-semibold text-[var(--cta-fg)] cursor-pointer"
              >
                <PlusIcon size={16} />
                <span>Tambahkan User</span>
              </button>
            </div>

            {profiles.length > 0 && (
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {profiles.map((member) => {
                  const isSelf = member.id === session?.userId;
                  const canDeleteMember = !isSelf;
                  return (
                    <li
                      key={member.id}
                      data-testid={`member-item-${member.username}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-[0.84375rem] font-semibold text-[var(--text-primary)]">
                            {member.namaTampil}
                          </p>
                          {isSelf && (
                            <span className="shrink-0 rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[0.6875rem] font-semibold text-[var(--accent)]">
                              Kamu
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[0.75rem] text-[var(--text-muted)]">
                          @{member.username}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditUserModal(member)}
                          data-testid={`edit-user-${member.username}`}
                          aria-label={`Ubah ${member.namaTampil}`}
                          className="kumi-pressable min-h-[36px] cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-[0.75rem] font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
                        >
                          Ubah
                        </button>
                        {canDeleteMember && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteUserError('');
                              setConfirmDeleteMember(member);
                            }}
                            data-testid={`delete-user-${member.username}`}
                            aria-label={`Hapus ${member.namaTampil}`}
                            className="kumi-pressable min-h-[36px] cursor-pointer rounded-full border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3 py-1 text-[0.75rem] font-semibold text-[var(--danger)] transition hover:opacity-90"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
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
            onClick={() => setPasswordModalOpen(true)}
            data-testid="settings-change-password-btn"
            className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer"
          >
            Ganti password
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

      {/* Rename Active Account Modal */}
      <ModalSheet
        open={renameModalOpen}
        onClose={() => setRenameModalOpen(false)}
        title="Ubah Nama Akun"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          {renameError && (
            <div
              role="alert"
              data-testid="rename-error"
              className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-bg)] px-4 py-2.5 text-[0.8125rem] font-semibold text-[var(--danger)]"
            >
              {renameError}
            </div>
          )}

          <p className="text-[0.8125rem] text-[var(--text-muted)]">
            Username login tetap{' '}
            <span className="font-semibold text-[var(--text-primary)]">{session?.username ?? '-'}</span>.
            Perubahan ini memperbarui nama tampil di beranda, daftar tugas, dan detail selesai.
          </p>

          <div>
            <label htmlFor="rename-display-name" className="block text-[0.8125rem] font-semibold">
              Nama tampil
            </label>
            <input
              id="rename-display-name"
              type="text"
              maxLength={60}
              value={displayNameDraft}
              onChange={(e) => setDisplayNameDraft(e.target.value)}
              placeholder="Masukkan nama tampil"
              data-testid="rename-display-name-input"
              className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[0.84375rem] text-[var(--text-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRenameModalOpen(false)}
              className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={renameBusy}
              data-testid="rename-submit-btn"
              className="kumi-pressable min-h-[44px] rounded-full bg-[var(--cta-bg)] px-6 py-2 text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer disabled:opacity-60"
            >
              {renameBusy ? 'Menyimpan...' : 'Simpan nama'}
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* Admin Add / Edit User Modal */}
      {canManageUsers && (
        <ModalSheet
          open={addUserModalOpen}
          onClose={() => {
            if (!addUserBusy) {
              setAddUserModalOpen(false);
              setEditingMember(null);
            }
          }}
          title={editingMember ? 'Ubah User' : 'Tambahkan User'}
          maxWidthClass="max-w-md"
        >
          <form onSubmit={handleAddUserSubmit} className="space-y-4">
            {addUserError && (
              <div
                role="alert"
                data-testid="add-user-error"
                className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-bg)] px-4 py-2.5 text-[0.8125rem] font-semibold text-[var(--danger)]"
              >
                {addUserError}
              </div>
            )}

            <div>
              <label htmlFor="add-user-username" className="block text-[0.8125rem] font-semibold">
                Username
              </label>
              <input
                id="add-user-username"
                type="text"
                autoCapitalize="none"
                autoComplete="off"
                disabled={isSingleConfiguredSelfAdmin}
                value={newUserUsername}
                onChange={(e) => setNewUserUsername(e.target.value)}
                placeholder="Contoh: budi (huruf kecil, 3-24 karakter)"
                data-testid="add-user-username-input"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[0.84375rem] text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-60"
              />
              {isSingleConfiguredSelfAdmin && (
                <p className="mt-1.5 text-[0.75rem] text-[var(--text-muted)]">
                  Username satu-satunya admin pada VITE_ADMIN_USERNAMES tidak dapat diubah.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="add-user-display-name" className="block text-[0.8125rem] font-semibold">
                {editingMember ? 'Nama tampil' : 'Nama tampil (opsional)'}
              </label>
              <input
                id="add-user-display-name"
                type="text"
                maxLength={60}
                value={newUserDisplayName}
                onChange={(e) => setNewUserDisplayName(e.target.value)}
                placeholder={
                  editingMember
                    ? 'Masukkan nama tampil (2-60 karakter)'
                    : 'Kosongkan untuk otomatis dari username'
                }
                data-testid="add-user-name-input"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[0.84375rem] text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="add-user-password" className="block text-[0.8125rem] font-semibold">
                {editingMember ? 'Password baru (opsional)' : 'Password (minimal 10 karakter)'}
              </label>
              <div className="relative mt-1.5">
                <input
                  id="add-user-password"
                  type={showNewUserPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  placeholder={
                    editingMember ? 'Kosongkan jika password tidak diubah' : 'Minimal 10 karakter'
                  }
                  data-testid="add-user-password-input"
                  className="min-h-[44px] w-full rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] py-2 pr-12 pl-3.5 text-[0.84375rem] text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewUserPassword((prev) => !prev)}
                  aria-label={showNewUserPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] absolute top-1/2 right-1 -translate-y-1/2 cursor-pointer"
                >
                  {showNewUserPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="add-user-confirm-password" className="block text-[0.8125rem] font-semibold">
                {editingMember ? 'Ulangi password baru (jika diganti)' : 'Ulangi password'}
              </label>
              <input
                id="add-user-confirm-password"
                type={showNewUserPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={newUserConfirmPassword}
                onChange={(e) => setNewUserConfirmPassword(e.target.value)}
                placeholder={
                  editingMember ? 'Ketik ulang jika mengganti password' : 'Ketik ulang password'
                }
                data-testid="add-user-confirm-password-input"
                className="mt-1.5 min-h-[44px] w-full rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[0.84375rem] text-[var(--text-primary)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={addUserBusy}
                onClick={() => {
                  setAddUserModalOpen(false);
                  setEditingMember(null);
                }}
                className="kumi-pressable min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold cursor-pointer disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={addUserBusy}
                data-testid="add-user-submit-btn"
                className="kumi-pressable min-h-[44px] rounded-full bg-[var(--cta-bg)] px-6 py-2 text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer disabled:opacity-60"
              >
                {addUserBusy
                  ? 'Menyimpan...'
                  : editingMember
                    ? 'Simpan Perubahan'
                    : 'Tambahkan User'}
              </button>
            </div>
          </form>
        </ModalSheet>
      )}

      {/* Admin Delete User Confirmation Modal */}
      {canManageUsers && (
        <ModalSheet
          open={Boolean(confirmDeleteMember)}
          onClose={() => {
            if (!deleteUserBusy) {
              setConfirmDeleteMember(null);
              setDeleteUserError('');
            }
          }}
          title="Hapus User"
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4">
            {deleteUserError && (
              <div
                role="alert"
                data-testid="delete-user-error"
                className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-bg)] px-4 py-2.5 text-[0.8125rem] font-semibold text-[var(--danger)]"
              >
                {deleteUserError}
              </div>
            )}
            <p className="text-[0.875rem] leading-relaxed text-[var(--text-secondary)]">
              Yakin ingin menghapus akun{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {confirmDeleteMember?.namaTampil}
              </span>{' '}
              (<span className="font-mono text-[0.8125rem]">@{confirmDeleteMember?.username}</span>)?
              Riwayat tugas bersama tetap aman, sedangkan profil dan akses masuk akun ini akan
              dihapus permanen.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleteUserBusy}
                onClick={() => {
                  setConfirmDeleteMember(null);
                  setDeleteUserError('');
                }}
                className="kumi-pressable min-h-[44px] cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-[0.84375rem] font-semibold disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteUserBusy}
                onClick={() => void handleConfirmDeleteUser()}
                data-testid="confirm-delete-user-btn"
                className="kumi-pressable min-h-[44px] cursor-pointer rounded-full bg-[var(--danger)] px-6 py-2 text-[0.84375rem] font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                {deleteUserBusy ? 'Menghapus...' : 'Hapus User'}
              </button>
            </div>
          </div>
        </ModalSheet>
      )}
    </div>
  );
}
