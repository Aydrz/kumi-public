import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../src/context/AppContext';
import { SettingsPage } from '../src/pages/SettingsPage';

const ADMIN_PW = 'sandi-rina-admin-2026';
const MEMBER_PW = 'sandi-dimas-member-2026';
const UPDATED_MEMBER_PW = 'sandi-dimas-baru-2026';
const SHARED_TASK_TITLE = 'Checklist Kolaborasi Dimas';

function PublicAccountSettingsHarness() {
  const { session, activeTasks, registerLocalAccount, login, logout, quickCreateTask } = useApp();
  const [loginError, setLoginError] = useState('');
  const sharedTask = activeTasks.find((task) => task.judul === SHARED_TASK_TITLE);

  async function tryLogin(username: string, password: string) {
    setLoginError('');
    try {
      await login(username, password);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Login gagal');
    }
  }

  return (
    <div>
      <div data-testid="harness-session">
        {session ? `${session.namaTampil} (${session.username})` : 'guest'}
      </div>
      <div data-testid="harness-login-error">{loginError}</div>
      <div data-testid="harness-shared-task">
        {sharedTask ? `${sharedTask.judul}|${sharedTask.dibuatOleh ?? 'null'}` : 'missing'}
      </div>
      <button
        type="button"
        onClick={() =>
          void registerLocalAccount({
            username: 'rina',
            namaTampil: 'Rina Putri',
            password: ADMIN_PW
          })
        }
      >
        register-rina
      </button>
      <button
        type="button"
        onClick={() =>
          void registerLocalAccount({
            username: 'admin_ku',
            namaTampil: 'Admin KuMi',
            password: ADMIN_PW
          })
        }
      >
        register-admin-ku
      </button>
      <button type="button" onClick={() => void tryLogin('rina', ADMIN_PW)}>
        login-rina
      </button>
      <button type="button" onClick={() => void tryLogin('dimas', MEMBER_PW)}>
        login-dimas
      </button>
      <button type="button" onClick={() => void tryLogin('dimas.baru', UPDATED_MEMBER_PW)}>
        login-dimas-updated
      </button>
      <button type="button" onClick={() => void quickCreateTask(SHARED_TASK_TITLE)}>
        create-shared-task
      </button>
      <button type="button" onClick={() => void logout()}>
        harness-logout
      </button>
      {session && <SettingsPage />}
    </div>
  );
}

describe('SettingsPage account rename and admin CRUD flow (Public KuMi)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    vi.stubEnv('VITE_ADMIN_USERNAMES', '');

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn()
      }))
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it('lets active users rename and gives workspace admin full CRUD while preserving shared tasks', async () => {
    render(
      <AppProvider>
        <PublicAccountSettingsHarness />
      </AppProvider>
    );

    // 1. First registered account becomes local workspace admin -> sees Rename, Add User, Edit, Delete.
    fireEvent.click(screen.getByText('register-rina'));
    await waitFor(() =>
      expect(screen.getByTestId('settings-active-account').textContent).toBe('Rina Putri (rina)')
    );
    await waitFor(() => expect(screen.getByTestId('edit-user-rina')).toBeTruthy());
    expect(screen.getByTestId('settings-rename-btn')).toBeTruthy();
    expect(screen.getByTestId('settings-add-user-btn')).toBeTruthy();
    expect(screen.queryByTestId('delete-user-rina')).toBeNull();

    // Rename active account.
    fireEvent.click(screen.getByTestId('settings-rename-btn'));
    fireEvent.change(screen.getByTestId('rename-display-name-input'), {
      target: { value: 'Rina Kusuma' }
    });
    fireEvent.click(screen.getByTestId('rename-submit-btn'));
    await waitFor(() =>
      expect(screen.getByTestId('settings-active-account').textContent).toBe('Rina Kusuma (rina)')
    );

    // 2. CREATE: add second user "dimas" while staying signed in as rina.
    fireEvent.click(screen.getByTestId('settings-add-user-btn'));
    fireEvent.change(screen.getByTestId('add-user-username-input'), {
      target: { value: 'dimas' }
    });
    fireEvent.change(screen.getByTestId('add-user-password-input'), {
      target: { value: MEMBER_PW }
    });
    fireEvent.change(screen.getByTestId('add-user-confirm-password-input'), {
      target: { value: MEMBER_PW }
    });
    fireEvent.click(screen.getByTestId('add-user-submit-btn'));

    await waitFor(() => expect(screen.getByTestId('member-item-dimas')).toBeTruthy());

    // 3. UPDATE (non-self): edit username, display name, and optional password for "dimas".
    fireEvent.click(screen.getByTestId('edit-user-dimas'));
    fireEvent.change(screen.getByTestId('add-user-username-input'), {
      target: { value: 'dimas.baru' }
    });
    fireEvent.change(screen.getByTestId('add-user-name-input'), {
      target: { value: 'Dimas Baru' }
    });
    fireEvent.change(screen.getByTestId('add-user-password-input'), {
      target: { value: UPDATED_MEMBER_PW }
    });
    fireEvent.change(screen.getByTestId('add-user-confirm-password-input'), {
      target: { value: UPDATED_MEMBER_PW }
    });
    fireEvent.click(screen.getByTestId('add-user-submit-btn'));

    await waitFor(() => expect(screen.getByTestId('member-item-dimas.baru')).toBeTruthy());
    expect(screen.queryByTestId('member-item-dimas')).toBeNull();
    expect(screen.getByTestId('member-item-dimas.baru').textContent).toContain('Dimas Baru');

    // UPDATE (self): edit rina display name without changing password.
    fireEvent.click(screen.getByTestId('edit-user-rina'));
    fireEvent.change(screen.getByTestId('add-user-name-input'), {
      target: { value: 'Rina Workspace' }
    });
    fireEvent.click(screen.getByTestId('add-user-submit-btn'));
    await waitFor(() =>
      expect(screen.getByTestId('settings-active-account').textContent).toBe('Rina Workspace (rina)')
    );

    // 4. Login with updated credentials for dimas.baru: no admin controls, self-rename + shared task creation work.
    fireEvent.click(screen.getByText('harness-logout'));
    await waitFor(() => expect(screen.getByTestId('harness-session').textContent).toBe('guest'));

    fireEvent.click(screen.getByText('login-dimas-updated'));
    await waitFor(() =>
      expect(screen.getByTestId('settings-active-account').textContent).toBe(
        'Dimas Baru (dimas.baru)'
      )
    );
    expect(screen.queryByTestId('settings-add-user-btn')).toBeNull();
    expect(screen.queryByTestId('edit-user-rina')).toBeNull();
    expect(screen.queryByTestId('delete-user-rina')).toBeNull();

    fireEvent.click(screen.getByTestId('settings-rename-btn'));
    fireEvent.change(screen.getByTestId('rename-display-name-input'), {
      target: { value: 'Dimas Pratama' }
    });
    fireEvent.click(screen.getByTestId('rename-submit-btn'));
    await waitFor(() =>
      expect(screen.getByTestId('settings-active-account').textContent).toBe(
        'Dimas Pratama (dimas.baru)'
      )
    );

    fireEvent.click(screen.getByText('create-shared-task'));
    await waitFor(() =>
      expect(screen.getByTestId('harness-shared-task').textContent?.startsWith(`${SHARED_TASK_TITLE}|`)).toBe(
        true
      )
    );

    // 5. DELETE: re-login as rina, delete dimas.baru, verify shared task kept and deleted login rejected.
    fireEvent.click(screen.getByText('harness-logout'));
    await waitFor(() => expect(screen.getByTestId('harness-session').textContent).toBe('guest'));

    fireEvent.click(screen.getByText('login-rina'));
    await waitFor(() =>
      expect(screen.getByTestId('settings-active-account').textContent).toBe('Rina Workspace (rina)')
    );

    fireEvent.click(screen.getByTestId('delete-user-dimas.baru'));
    fireEvent.click(screen.getByTestId('confirm-delete-user-btn'));

    await waitFor(() => expect(screen.queryByTestId('member-item-dimas.baru')).toBeNull());
    expect(screen.getByTestId('harness-shared-task').textContent).toBe(`${SHARED_TASK_TITLE}|null`);

    fireEvent.click(screen.getByText('harness-logout'));
    await waitFor(() => expect(screen.getByTestId('harness-session').textContent).toBe('guest'));

    fireEvent.click(screen.getByText('login-dimas-updated'));
    await waitFor(() => expect(screen.getByTestId('harness-login-error').textContent).not.toBe(''));
    expect(screen.getByTestId('harness-session').textContent).toBe('guest');
  });

  it('locks self username when a single configured admin is set via VITE_ADMIN_USERNAMES', async () => {
    vi.stubEnv('VITE_ADMIN_USERNAMES', 'admin_ku');

    render(
      <AppProvider>
        <PublicAccountSettingsHarness />
      </AppProvider>
    );

    fireEvent.click(screen.getByText('register-admin-ku'));
    await waitFor(() =>
      expect(screen.getByTestId('settings-active-account').textContent).toBe('Admin KuMi (admin_ku)')
    );

    await waitFor(() => expect(screen.getByTestId('edit-user-admin_ku')).toBeTruthy());
    fireEvent.click(screen.getByTestId('edit-user-admin_ku'));
    const usernameInput = screen.getByTestId('add-user-username-input') as HTMLInputElement;
    expect(usernameInput.disabled).toBe(true);
    expect(screen.queryByTestId('delete-user-admin_ku')).toBeNull();
  });
});
