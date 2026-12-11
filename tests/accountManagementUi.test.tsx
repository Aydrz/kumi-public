import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../src/context/AppContext';
import { SettingsPage } from '../src/pages/SettingsPage';

const ADMIN_PW = 'sandi-rina-admin-2026';
const MEMBER_PW = 'sandi-dimas-member-2026';

function PublicAccountSettingsHarness() {
  const { session, registerLocalAccount, login, logout } = useApp();

  return (
    <div>
      <div data-testid="harness-session">
        {session ? `${session.namaTampil} (${session.username})` : 'guest'}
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
      <button type="button" onClick={() => void login('dimas', MEMBER_PW)}>
        login-dimas
      </button>
      <button type="button" onClick={() => void logout()}>
        harness-logout
      </button>
      {session && <SettingsPage />}
    </div>
  );
}

describe('SettingsPage account rename and admin Add User flow (Public KuMi)', () => {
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

  it('lets active users rename and allows workspace admin to create new accounts', async () => {
    render(
      <AppProvider>
        <PublicAccountSettingsHarness />
      </AppProvider>
    );

    // 1. First registered account becomes local workspace admin -> sees Ubah nama AND Tambahkan User.
    fireEvent.click(screen.getByText('register-rina'));
    await waitFor(() =>
      expect(screen.getByTestId('settings-active-account').textContent).toBe('Rina Putri (rina)')
    );
    expect(screen.getByTestId('settings-rename-btn')).toBeTruthy();
    expect(screen.getByTestId('settings-add-user-btn')).toBeTruthy();

    // Rename active account.
    fireEvent.click(screen.getByTestId('settings-rename-btn'));
    fireEvent.change(screen.getByTestId('rename-display-name-input'), {
      target: { value: 'Rina Kusuma' }
    });
    fireEvent.click(screen.getByTestId('rename-submit-btn'));
    await waitFor(() =>
      expect(screen.getByTestId('settings-active-account').textContent).toBe('Rina Kusuma (rina)')
    );

    // Add second user "dimas" while staying signed in as rina.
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

    // 2. Login as newly created member "dimas": can rename, CANNOT see Tambahkan User.
    fireEvent.click(screen.getByText('harness-logout'));
    await waitFor(() => expect(screen.getByTestId('harness-session').textContent).toBe('guest'));

    fireEvent.click(screen.getByText('login-dimas'));
    await waitFor(() =>
      expect(screen.getByTestId('settings-active-account').textContent).toBe('Dimas (dimas)')
    );
    expect(screen.queryByTestId('settings-add-user-btn')).toBeNull();

    fireEvent.click(screen.getByTestId('settings-rename-btn'));
    fireEvent.change(screen.getByTestId('rename-display-name-input'), {
      target: { value: 'Dimas Pratama' }
    });
    fireEvent.click(screen.getByTestId('rename-submit-btn'));
    await waitFor(() =>
      expect(screen.getByTestId('settings-active-account').textContent).toBe(
        'Dimas Pratama (dimas)'
      )
    );
  });
});
