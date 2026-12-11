import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useEffect } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DeveloperPortalPage } from '../pages/DeveloperPortalPage';
import { PartnersPage } from '../pages/PartnersPage';
import { TraceabilityPage } from '../pages/TraceabilityPage';
import { AuthProvider, useAuth } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

function SwitchUserHelper({ userId }: { userId: string }) {
  const { signInAsDemoUser } = useAuth();
  useEffect(() => {
    signInAsDemoUser(userId);
  }, [userId, signInAsDemoUser]);
  return null;
}

describe('FLOCKORA Connect workflows', () => {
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

  it('allows registering a new institution in pending verification status', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <PartnersPage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Register Institution/i }));
    fireEvent.change(screen.getByLabelText(/Organization name/i), { target: { value: 'Busoga Agro SACCO' } });
    fireEvent.change(screen.getByLabelText(/Service description/i), { target: { value: 'Smallholder poultry loans' } });
    fireEvent.change(screen.getByLabelText(/Contact email/i), { target: { value: 'info@busogasacco.org' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit for Verification/i }));

    await waitFor(() => {
      expect(screen.getByText(/Busoga Agro SACCO registered in Pending verification status/i)).toBeInTheDocument();
    });
  });

  it('lets a farmer approve an incoming SACCO data request with time-limited consent', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <TraceabilityPage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    expect(screen.getByText(/Green Acre SACCO/i)).toBeInTheDocument();
    const approveBtns = screen.getAllByRole('button', { name: 'Approve' });
    fireEvent.click(approveBtns[0]!);

    fireEvent.click(await screen.findByRole('button', { name: /Approve Scoped Consent/i }));
    await waitFor(() => {
      expect(screen.getByText(/Approved Green Acre SACCO access for 30 day\(s\)/i)).toBeInTheDocument();
    });
  });

  it('lets a developer register an app with masked key prefix and no exposed secret', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <SwitchUserHelper userId="user-dev-1" />
              <DeveloperPortalPage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    fireEvent.change(await screen.findByPlaceholderText(/FeedMill ERP Connector/i), { target: { value: 'PoultryIoT Sync' } });
    fireEvent.change(screen.getByLabelText(/Integration purpose & description/i), { target: { value: 'Reads house climate logs' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Integration Request/i }));

    await waitFor(() => {
      expect(screen.getByText(/No secret credentials are generated or exposed in frontend code/i)).toBeInTheDocument();
    });
  });
});
