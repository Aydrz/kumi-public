import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../src/context/AppContext';
import { TaskDetailSheet } from '../src/components/TaskDetailSheet';

const TEST_PW_A = 'sandi-ui-rina-2026';
const TEST_PW_B = 'sandi-ui-dimas-2026';

function PerUserHarness({ targetTaskId }: { targetTaskId: string }) {
  const {
    session,
    pinGateMode,
    activeTasks,
    courses,
    login,
    registerLocalAccount,
    logout,
    completePinSetup,
    toggleTaskDone,
    createTask,
    updateTask,
    getDisplayName,
    getTaskCompletedUserIds
  } = useApp();

  const targetTask = activeTasks.find((t) => t.id === targetTaskId) ?? null;
  const completedNames = targetTask
    ? getTaskCompletedUserIds(targetTask.id).map((uid) => getDisplayName(uid))
    : [];

  return (
    <div>
      <div data-testid="harness-user">{session?.username ?? 'guest'}</div>
      <div data-testid="harness-pin-mode">{pinGateMode}</div>
      <div data-testid="harness-task-count">{activeTasks.length}</div>
      <div data-testid="harness-task-titles">{activeTasks.map((t) => t.judul).join('|')}</div>

      <button
        type="button"
        onClick={() =>
          void registerLocalAccount({
            username: 'rina',
            namaTampil: 'Rina Putri',
            password: TEST_PW_A
          })
        }
      >
        register-rina
      </button>
      <button
        type="button"
        onClick={() =>
          void registerLocalAccount({
            username: 'dimas',
            namaTampil: 'Dimas Pratama',
            password: TEST_PW_B
          })
        }
      >
        register-dimas
      </button>
      <button type="button" onClick={() => void login('rina', TEST_PW_A)}>
        login-rina
      </button>
      <button type="button" onClick={() => void completePinSetup('246810')}>
        setup-pin
      </button>
      <button type="button" onClick={() => void logout()}>
        logout
      </button>
      <button
        type="button"
        onClick={() =>
          void createTask({
            mataKuliahId: courses[0]?.id ?? null,
            judul: 'Tugas Kelompok Jaringan',
            jenis: 'Tugas',
            catatan: 'Catatan bersama',
            deadline: '2026-12-10T15:59:00.000Z',
            prioritas: 'Sedang',
            status: 'Belum Mulai',
            links: [],
            pengingatMenit: [4320, 1440]
          })
        }
      >
        create-shared-task
      </button>
      <button
        type="button"
        onClick={() => {
          if (targetTask) {
            void updateTask(targetTask.id, { judul: 'Presentasi Diagram Use Case Final' });
          }
        }}
      >
        edit-target-task
      </button>

      <TaskDetailSheet
        task={targetTask}
        course={courses.find((c) => c.id === targetTask?.mataKuliahId)}
        subtasks={[]}
        creatorName={getDisplayName(targetTask?.dibuatOleh ?? null)}
        editorName={getDisplayName(targetTask?.diubahOleh ?? null)}
        completedUserNames={completedNames}
        isDark={false}
        onClose={() => {}}
        onEdit={() => {}}
        onToggleDone={(t) => void toggleTaskDone(t)}
        onDelete={() => {}}
        onAddSubtask={async () => {}}
        onToggleSubtask={async () => {}}
        onDeleteSubtask={async () => {}}
      />
    </div>
  );
}

describe('Per-account task completion UI flow (AppProvider + TaskDetailSheet)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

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

  it('isolates task completion per account while keeping task creation and edits shared', async () => {
    render(
      <AppProvider>
        <PerUserHarness targetTaskId="task-2" />
      </AppProvider>
    );

    // Register local account Rina and set personal 6-digit PIN.
    fireEvent.click(screen.getByText('register-rina'));
    await waitFor(() => expect(screen.getByTestId('harness-user').textContent).toBe('rina'));
    await waitFor(() => expect(screen.getByTestId('harness-pin-mode').textContent).toBe('setup'));
    fireEvent.click(screen.getByText('setup-pin'));
    await waitFor(() => expect(screen.getByTestId('harness-pin-mode').textContent).toBe('none'));
    await waitFor(() => expect(screen.getByTestId('detail-my-status').textContent).toBe('Belum selesai'));
    expect(screen.getByTestId('detail-completed-by').textContent).toContain('Belum ada');

    // Rina marks task-2 selesai.
    fireEvent.click(screen.getByTestId('detail-toggle-done-btn'));
    await waitFor(() => expect(screen.getByTestId('detail-my-status').textContent).toBe('Selesai'));
    expect(screen.getByTestId('detail-completed-by').textContent).toContain('Rina Putri');

    // Switch to Dimas: task-2 must still be unfinished for Dimas, while showing Rina finished it.
    fireEvent.click(screen.getByText('logout'));
    await waitFor(() => expect(screen.getByTestId('harness-user').textContent).toBe('guest'));

    fireEvent.click(screen.getByText('register-dimas'));
    await waitFor(() => expect(screen.getByTestId('harness-user').textContent).toBe('dimas'));
    await waitFor(() => expect(screen.getByTestId('harness-pin-mode').textContent).toBe('setup'));
    fireEvent.click(screen.getByText('setup-pin'));
    await waitFor(() => expect(screen.getByTestId('harness-pin-mode').textContent).toBe('none'));
    await waitFor(() => expect(screen.getByTestId('detail-my-status').textContent).toBe('Belum selesai'));
    expect(screen.getByTestId('detail-completed-by').textContent).toContain('Rina Putri');

    // Dimas creates a shared task and edits target task title.
    fireEvent.click(screen.getByText('create-shared-task'));
    await waitFor(() =>
      expect(screen.getByTestId('harness-task-titles').textContent).toContain('Tugas Kelompok Jaringan')
    );
    fireEvent.click(screen.getByText('edit-target-task'));
    await waitFor(() =>
      expect(screen.getByTestId('harness-task-titles').textContent).toContain(
        'Presentasi Diagram Use Case Final'
      )
    );

    // Switch back to Rina: sees shared new task + edited title AND still sees task-2 as Selesai.
    fireEvent.click(screen.getByText('logout'));
    await waitFor(() => expect(screen.getByTestId('harness-user').textContent).toBe('guest'));

    fireEvent.click(screen.getByText('login-rina'));
    await waitFor(() => expect(screen.getByTestId('harness-user').textContent).toBe('rina'));
    await waitFor(() => expect(screen.getByTestId('harness-pin-mode').textContent).toBe('setup'));
    fireEvent.click(screen.getByText('setup-pin'));
    await waitFor(() => expect(screen.getByTestId('harness-pin-mode').textContent).toBe('none'));
    await waitFor(() => expect(screen.getByTestId('detail-my-status').textContent).toBe('Selesai'));
    expect(screen.getByTestId('harness-task-titles').textContent).toContain('Tugas Kelompok Jaringan');
    expect(screen.getByTestId('harness-task-titles').textContent).toContain(
      'Presentasi Diagram Use Case Final'
    );
  });
});
