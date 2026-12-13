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

  it('allows registering a new institution in pending verification status with zero automatic farm access', async () => {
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

    // Newly registered organization appears first in table and blocks farm data by default
    const partnerViewBtns = screen.getAllByRole('button', { name: /Partner View/i });
    fireEvent.click(partnerViewBtns[0]!);
    await waitFor(() => {
      expect(screen.getByText(/Partner Portal View — Busoga Agro SACCO/i)).toBeInTheDocument();
      expect(screen.getByText(/Zero Private Farm Data Exposed/i)).toBeInTheDocument();
    });
  }, 25000);

  it('lets a farmer approve and revoke scoped consent directly in FLOCKORA Connect and gates Partner Dashboard visibility', async () => {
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

    // Search for Green Acre SACCO and verify Partner View is initially blocked (verified != consented)
    fireEvent.change(screen.getByLabelText(/Search institutional directory/i), {
      target: { value: 'Green Acre SACCO' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: /Partner View/i })[0]!);
    await waitFor(() => {
      expect(screen.getByText(/Partner Portal View — Green Acre SACCO/i)).toBeInTheDocument();
      expect(screen.getByText(/Zero Private Farm Data Exposed/i)).toBeInTheDocument();
    });

    // Switch to Consent & Data History tab and approve Green Acre SACCO
    fireEvent.click(screen.getByRole('button', { name: /Consent & Data History/i }));
    const approveButtons = await screen.findAllByRole('button', { name: /^Approve$/i });
    fireEvent.click(approveButtons[0]!);
    fireEvent.click(await screen.findByRole('button', { name: /Approve Scoped Consent/i }));

    await waitFor(() => {
      expect(screen.getByText(/Approved Green Acre SACCO scoped access/i)).toBeInTheDocument();
    });

    // Return to Institutional Directory and check Green Acre SACCO Partner View now exposes ONLY consented scope
    fireEvent.click(screen.getByRole('button', { name: /Institutional Directory/i }));
    await waitFor(() => {
      expect(screen.getByText(/Authorized Partner Scope/i)).toBeInTheDocument();
    });
  }, 25000);

  it('supports 5-state Verification Centre transitions for Super Admin and monitors API error logs', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <SwitchUserHelper userId="user-admin-1" />
              <PartnersPage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    // Open Verification & Proposals tab -> inspect all 5 verification lifecycle filters
    fireEvent.click(screen.getByRole('button', { name: /Verification & Proposals/i }));
    expect(await screen.findByRole('button', { name: /Registered \(/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pending \(/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Verified \(/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Connected \(/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Suspended \(/i })).toBeInTheDocument();

    // Filter to Pending and approve EastAfrica AgriTech Sensors & ERP -> Verified
    fireEvent.click(screen.getByRole('button', { name: /Pending \(/i }));
    const approveVerifiedBtn = await screen.findByRole('button', { name: /Approve Verified/i });
    fireEvent.click(approveVerifiedBtn);
    await waitFor(() => {
      expect(screen.getByText(/EastAfrica AgriTech Sensors & ERP updated to verified/i)).toBeInTheDocument();
    });

    // Switch to API & Integration Monitoring and filter Errors Only
    fireEvent.click(screen.getByRole('button', { name: /API & Integration Monitoring/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Errors Only/i }));
    expect(screen.getByText(/HTTP 403/i)).toBeInTheDocument();
  }, 40000);

  it('lets a farmer approve an incoming SACCO data request with time-limited consent in FarmTrust', async () => {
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
