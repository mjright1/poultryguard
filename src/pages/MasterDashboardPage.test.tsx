import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider, useAuth } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';
import { MasterDashboardPage } from './MasterDashboardPage';
import { OverviewPage } from './OverviewPage';

const memoryStorage = new Map<string, string>();

function SessionBoot({ userId }: { userId?: string }) {
  const { signInAsDemoUser } = useAuth();
  useEffect(() => {
    if (userId) {
      signInAsDemoUser(userId);
    }
  }, [userId, signInAsDemoUser]);
  return null;
}

function renderMasterDashboard(userId?: string) {
  return render(
    <FluentProvider theme={lightTheme}>
      <MemoryRouter initialEntries={['/master-dashboard']}>
        <AuthProvider>
          <SessionBoot userId={userId} />
          <FarmProvider>
            <Routes>
              <Route path="/master-dashboard" element={<MasterDashboardPage />} />
            </Routes>
          </FarmProvider>
        </AuthProvider>
      </MemoryRouter>
    </FluentProvider>,
  );
}

describe('MasterDashboardPage RBAC and all 8 modules', () => {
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

  it('renders Farmer Own Farm Scope with all 8 dashboard sections and enabled farm quick actions', () => {
    renderMasterDashboard();

    expect(screen.getByText('FLOCKORA Master Dashboard')).toBeTruthy();
    expect(screen.getByText(/Farmer · Own Farm Scope/i)).toBeTruthy();

    const kpis = within(screen.getByLabelText('Overview Statistics'));
    expect(kpis.getByText('Authorized Farms')).toBeTruthy();
    expect(kpis.getByText('Poultry Houses')).toBeTruthy();
    expect(kpis.getByText('Active Birds')).toBeTruthy();
    expect(kpis.getByText('Eggs Collected')).toBeTruthy();

    expect(screen.getByText('Computer Vision')).toBeTruthy();
    expect(screen.getByText('LocalVoice')).toBeTruthy();
    expect(screen.getByText('Herbal Network')).toBeTruthy();
    expect(screen.getByText('FLOCKORA Connect')).toBeTruthy();
    expect(screen.getByText('Marketplace')).toBeTruthy();
    expect(screen.getByText('Flockora Credit Coin')).toBeTruthy();
    expect(screen.getByText('System Health')).toBeTruthy();
    expect(screen.getByText('Recent Activities')).toBeTruthy();

    const fccBtn = screen.getByRole('button', { name: /Flockora Credit Coin \(FCC\)/i }) as HTMLButtonElement;
    const registerBtn = screen.getByRole('button', { name: /Register a Farm/i }) as HTMLButtonElement;
    const addFlockBtn = screen.getByRole('button', { name: /Add a Flock/i }) as HTMLButtonElement;
    const recordEggsBtn = screen.getByRole('button', { name: /Record Eggs/i }) as HTMLButtonElement;
    const analyseBtn = screen.getByRole('button', { name: /Analyse a Video/i }) as HTMLButtonElement;

    expect(fccBtn.disabled).toBe(false);
    expect(registerBtn.disabled).toBe(false);
    expect(addFlockBtn.disabled).toBe(false);
    expect(recordEggsBtn.disabled).toBe(false);
    expect(analyseBtn.disabled).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: '1W' }));
    expect(screen.getByText(/Farm Performance \(1W\)/i)).toBeTruthy();
  });

  it('shows Platform-Wide Summaries and Approve Pending Users when signed in as Super Admin', async () => {
    renderMasterDashboard('user-admin-1');

    await waitFor(() => {
      expect(screen.getByText(/Platform Super Administrator · Platform Scope/i)).toBeTruthy();
    });
    const kpis = within(screen.getByLabelText('Overview Statistics'));
    expect(kpis.getByText('Platform Farms')).toBeTruthy();
    expect(kpis.getByText('Registered Users')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Approve Pending Users/i })).toBeTruthy();
  });

  it('restricts Veterinary Professional to authorized health data and blocks private egg ledger / farm creation', async () => {
    renderMasterDashboard('user-vet-sarah');

    await waitFor(() => {
      expect(screen.getByText(/Veterinary Professional · Authorized Clinical Scope/i)).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Veterinary Health Records/i })).toBeTruthy();

    const registerBtn = screen.getByRole('button', { name: /Register a Farm/i }) as HTMLButtonElement;
    const recordEggsBtn = screen.getByRole('button', { name: /Record Eggs/i }) as HTMLButtonElement;
    expect(registerBtn.disabled).toBe(true);
    expect(recordEggsBtn.disabled).toBe(true);
    expect(screen.getAllByText('Restricted').length).toBeGreaterThanOrEqual(1);
  });

  it('scopes Farm Manager to assigned farms and blocks farm ownership registration', async () => {
    renderMasterDashboard('user-manager-grace');

    await waitFor(() => {
      expect(screen.getByText(/Farm Manager · Assigned Farms/i)).toBeTruthy();
    });
    const registerBtn = screen.getByRole('button', { name: /Register a Farm/i }) as HTMLButtonElement;
    const addFlockBtn = screen.getByRole('button', { name: /Add a Flock/i }) as HTMLButtonElement;
    expect(registerBtn.disabled).toBe(true);
    expect(addFlockBtn.disabled).toBe(false);
  });

  it('displays Flockora Credit Coin buttons on Farmer Overview landing dashboard (/) and navigates to /credit-coin', () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter initialEntries={['/']}>
          <AuthProvider>
            <FarmProvider>
              <Routes>
                <Route path="/" element={<OverviewPage />} />
                <Route path="/credit-coin" element={<div>Credit Coin Route Target</div>} />
              </Routes>
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    const creditButtons = screen.getAllByRole('button', { name: /Flockora Credit Coin \(FCC\)/i });
    expect(creditButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(creditButtons[0]!);
    expect(screen.getByText('Credit Coin Route Target')).toBeTruthy();
  });
});
