import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { AdminPortalPage } from '../pages/AdminPortalPage';
import { AuthProvider, useAuth } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

function SwitchToAdmin({ onReady }: { onReady?: (canFn: ReturnType<typeof useAuth>['can']) => void }) {
  const { signInAsDemoUser, can } = useAuth();
  useEffect(() => {
    signInAsDemoUser('user-admin-1');
  }, [signInAsDemoUser]);
  useEffect(() => {
    onReady?.(can);
  }, [can, onReady]);
  return null;
}

describe('Linked 6-Component Governance Console (/admin/:section)', () => {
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

  it('supports Role Management templates, Permission Management live toggles, Farm & Org Scope, Audit Logs, and Data Permissions', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter initialEntries={['/admin/roles']}>
          <AuthProvider>
            <FarmProvider>
              <SwitchToAdmin />
              <Routes>
                <Route path="/admin" element={<ProtectedRoute resource="rbac_users_roles"><AdminPortalPage /></ProtectedRoute>} />
                <Route path="/admin/:section" element={<ProtectedRoute resource="rbac_users_roles"><AdminPortalPage /></ProtectedRoute>} />
              </Routes>
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    // 2. Role Management table renders built-in roles & creates custom role template
    expect(await screen.findByText(/ACTIVITY · ROLES & STAKEHOLDERS/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Create Role/i }));
    fireEvent.change(screen.getByPlaceholderText('e.g. Regional Coop Auditor'), {
      target: { value: 'Regional Quality Inspector' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Describe what farms/i), {
      target: { value: 'Audits egg grades across member cooperatives.' },
    });
    const submitCreateButtons = screen.getAllByRole('button', { name: /^Create Role$/i });
    fireEvent.click(submitCreateButtons[submitCreateButtons.length - 1]!);

    await waitFor(() => {
      expect(screen.getByText('Regional Quality Inspector')).toBeInTheDocument();
    });

    // 3. Permission Management toggle
    fireEvent.click(screen.getByRole('button', { name: /3\. Permission Management/i }));
    const deleteFlocksToggle = await screen.findByLabelText('Farmer delete flock_records');
    fireEvent.click(deleteFlocksToggle);
    await waitFor(() => {
      expect(screen.getByText(/Farmer: "delete" on flock_records/i)).toBeInTheDocument();
    });

    // 4. Farm & Org Access
    fireEvent.click(screen.getByRole('button', { name: /4\. Farm & Org Access/i }));
    const scopeButtons = await screen.findAllByRole('button', { name: /Edit Farm \/ Org Scope/i });
    fireEvent.click(scopeButtons[0]!);
    const saveScopeBtn = await screen.findByRole('button', { name: /Save Farm & Org Scope/i });
    const wakisoBoxes = await screen.findAllByLabelText('farm-wakiso-2');
    fireEvent.click(wakisoBoxes[0]!);
    fireEvent.click(saveScopeBtn);
    await waitFor(() => {
      expect(screen.getByText(/Farm and organization access boundaries updated/i)).toBeInTheDocument();
    });

    // 5. Audit Logs reflects permission + role actions
    fireEvent.click(screen.getByRole('button', { name: /5\. Audit Logs/i }));
    expect(await screen.findByText(/Role template created/i)).toBeInTheDocument();

    // 6. Data Permissions grants external organization access
    fireEvent.click(screen.getByRole('button', { name: /6\. Data Permissions/i }));
    const grantButtons = await screen.findAllByRole('button', { name: /Grant Access/i });
    fireEvent.click(grantButtons[0]!);
    await waitFor(() => {
      expect(screen.getByText(/Granted time-limited access/i)).toBeInTheDocument();
    });
  });
});
