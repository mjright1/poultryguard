import { FluentProvider } from '@fluentui/react-components';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { pushQueueToBackend } from '../offline/syncEngine';
import { AuthProvider } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

describe('Anti-IDOR URL guard and honest Offline Sync engine', () => {
  beforeEach(() => {
    memoryStorage.clear();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => memoryStorage.get(key) ?? null,
        setItem: (key: string, value: string) => memoryStorage.set(key, value),
        removeItem: (key: string) => memoryStorage.delete(key),
      },
    });
  });

  it('blocks cross-farm URL snooping (?farmId=farm-other-99) with 403 Access Restricted', () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter initialEntries={['/flocks?farmId=farm-other-99']}>
          <AuthProvider>
            <FarmProvider>
              <Routes>
                <Route
                  path="/flocks"
                  element={
                    <ProtectedRoute resource="flock_records">
                      <div>Flock Secret Data</div>
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    expect(screen.getByText(/403 · Access Restricted/i)).toBeInTheDocument();
    expect(screen.queryByText('Flock Secret Data')).not.toBeInTheDocument();
  });

  it('never confirms server synchronization when backend API URL is unconfigured', async () => {
    const outcome = await pushQueueToBackend([
      {
        id: 'sync-1',
        record: 'EG-1',
        detail: 'Test',
        queuedAt: '10:00',
        status: 'Queued',
        conflict: null,
        resolution: null,
      },
    ]);
    expect(outcome.confirmedByServer).toBe(false);
    expect(outcome.appliedIds).toEqual([]);
    expect(outcome.message).toContain('No server sync claimed');
  });
});
