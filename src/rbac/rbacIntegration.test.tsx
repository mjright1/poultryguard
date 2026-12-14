import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { AdminPortalPage } from '../pages/AdminPortalPage';
import { AuthPage } from '../pages/AuthPage';
import { PortalWorkspacePage } from '../pages/PortalWorkspacePage';
import { AuthProvider } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

function renderAppRoute(initialPath: string) {
  return render(
    <FluentProvider theme={lightTheme}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AuthProvider>
          <FarmProvider>
            <Routes>
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/" element={<div>Farmer Workspace Home</div>} />
              <Route path="/admin" element={<ProtectedRoute resource="rbac_users_roles"><AdminPortalPage /></ProtectedRoute>} />
              <Route path="/portal/developer" element={<ProtectedRoute resource="developer_integrations"><PortalWorkspacePage portalId="developer" /></ProtectedRoute>} />
              <Route path="/portal/herbal" element={<ProtectedRoute resource="herbal_knowledge"><PortalWorkspacePage portalId="herbal_team" /></ProtectedRoute>} />
            </Routes>
          </FarmProvider>
        </AuthProvider>
      </MemoryRouter>
    </FluentProvider>,
  );
}

describe('RBAC route enforcement and portal workflows', () => {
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

  it('blocks a Farmer from accessing /admin directly by URL (403 Access Restricted)', () => {
    renderAppRoute('/admin');
    expect(screen.getByText(/403 · Access Restricted/i)).toBeInTheDocument();
  });

  it('blocks a Farmer from accessing /portal/developer directly by URL', () => {
    renderAppRoute('/portal/developer');
    expect(screen.getByText(/403 · Access Restricted/i)).toBeInTheDocument();
  });

  it('auto-activates self-registered Farmers without admin approval', async () => {
    renderAppRoute('/auth');

    fireEvent.change(screen.getByPlaceholderText('e.g. Sarah Namazzi'), { target: { value: 'Kato Farmer' } });
    fireEvent.change(screen.getByPlaceholderText('name@organization.org'), { target: { value: 'kato@farmer.ug' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Farmer Account/i }));

    // Farmer is activated and navigated straight into the Farmer workspace (no approval wait)
    await waitFor(() => {
      expect(screen.getByText('Farmer Workspace Home')).toBeInTheDocument();
    });
    const stored = JSON.parse(memoryStorage.get('flockora-rbac-v1') ?? '{}') as {
      currentUserId?: string;
      users?: Array<{ userId: string; email: string; status: string; approvedRoleIds: string[] }>;
    };
    const kato = stored.users?.find((u) => u.email === 'kato@farmer.ug');
    expect(kato?.status).toBe('active');
    expect(kato?.approvedRoleIds).toEqual(['farmer']);
    expect(stored.currentUserId).toBe(kato?.userId);
  });

  it('creates non-farmer entity registrations as pending_approval and allows Admin to approve them', async () => {
    renderAppRoute('/auth');

    // Select a non-farmer entity role (Veterinary Professional)
    fireEvent.click(screen.getByRole('combobox', { name: /Requested role/i }));
    fireEvent.click(await screen.findByRole('option', { name: /Veterinary Professional/i }));

    fireEvent.change(screen.getByPlaceholderText('e.g. Sarah Namazzi'), { target: { value: 'Dr. Grace Ouma' } });
    fireEvent.change(screen.getByPlaceholderText('name@organization.org'), { target: { value: 'ouma@vetclinic.org' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit registration for approval/i }));

    await waitFor(() => {
      expect(screen.getByText(/An Administrator must approve your role/i)).toBeInTheDocument();
    });

    // Pending account cannot enter its portal before approval
    const newApplicantCard = screen.getByText('Dr. Grace Ouma').closest('.record-row') as HTMLElement;
    fireEvent.click(within(newApplicantCard).getByRole('button', { name: 'Enter portal' }));
    await waitFor(() => {
      expect(screen.getByText(/requires Administrator activation/i)).toBeInTheDocument();
    });

    // Switch to Platform Super Admin demo account and open /admin
    const adminCard = screen.getByText('FLOCKORA Platform Admin').closest('.record-row') as HTMLElement;
    fireEvent.click(within(adminCard).getByRole('button', { name: 'Enter portal' }));

    await waitFor(() => {
      expect(screen.getByText(/Platform Administration & RBAC Console/i)).toBeInTheDocument();
    });

    expect(screen.getByText('Dr. Grace Ouma')).toBeInTheDocument();
    const approveButtons = screen.getAllByRole('button', { name: 'Approve' });
    expect(approveButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(approveButtons[0]!);

    await waitFor(() => {
      expect(screen.getByText(/Approved account with/i)).toBeInTheDocument();
    });
  });
});
