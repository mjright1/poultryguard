import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppShell } from '../components/AppShell';
import { AuthPage } from './AuthPage';
import { AuthProvider } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

describe('Sign In, Account Recovery & 8-Pillar Dropdown Navigation', () => {
  beforeEach(() => {
    memoryStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    });
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => memoryStorage.get(key) ?? null,
        setItem: (key: string, value: string) => memoryStorage.set(key, value),
        removeItem: (key: string) => memoryStorage.delete(key),
      },
    });
  });

  it('supports Sign Out, Account Recovery code generation + password reset, and Sign In with new password', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter initialEntries={['/auth']}>
          <AuthProvider>
            <FarmProvider>
              <Routes>
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/" element={<div>Farmer Dashboard Home</div>} />
              </Routes>
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    // Sign out first
    fireEvent.click(screen.getByRole('button', { name: /Sign out/i }));
    await waitFor(() => {
      expect(screen.getByText(/Welcome to FLOCKORA/i)).toBeInTheDocument();
    });

    // Switch to Recover Account tab
    fireEvent.click(screen.getByRole('tab', { name: /Recover Account/i }));
    fireEvent.change(screen.getByPlaceholderText('samuel@kawempefarm.demo'), {
      target: { value: 'samuel@kawempefarm.demo' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Recovery Code/i }));

    // Extract generated 6-digit recovery code
    const codeBanner = await screen.findByText(/Demo Recovery Code:/i);
    const codeMatch = codeBanner.textContent?.match(/\b(\d{6})\b/);
    expect(codeMatch).toBeTruthy();
    const recoveryCode = codeMatch![1]!;

    fireEvent.change(screen.getByPlaceholderText('Enter 6-digit code'), {
      target: { value: recoveryCode },
    });
    const passwordInputs = document.querySelectorAll('input[type="password"]');
    fireEvent.change(passwordInputs[0]!, { target: { value: 'NewSecurePass123' } });
    fireEvent.change(passwordInputs[1]!, { target: { value: 'NewSecurePass123' } });
    fireEvent.click(screen.getByRole('button', { name: /Reset Password/i }));

    await waitFor(() => {
      expect(screen.getByText(/Password updated/i)).toBeInTheDocument();
    });

    // Sign in with new password
    fireEvent.change(screen.getByPlaceholderText('Enter password'), {
      target: { value: 'NewSecurePass123' },
    });
    const signInButtons = screen.getAllByRole('button', { name: /^Sign In$/i });
    const submitSignIn = signInButtons.find((btn) => btn.getAttribute('type') === 'submit')!;
    fireEvent.click(submitSignIn);

    await waitFor(() => {
      expect(screen.getByText('Farmer Dashboard Home')).toBeInTheDocument();
    });
  });

  it('renders only the 5 integrated module dropdowns in AppShell sidebar for Farmer', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <FarmProvider>
            <AppShell>
              <div>Home Content</div>
            </AppShell>
          </FarmProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    const mod1 = screen.getByRole('button', { name: /1\. Smart Poultry Production & CV/i });
    const mod2 = screen.getByRole('button', { name: /2\. Disease Intelligence & Surveillance/i });
    const mod3 = screen.getByRole('button', { name: /3\. Multilingual Herbal Knowledge/i });
    const mod4 = screen.getByRole('button', { name: /4\. Financial Inclusion & Credit Coin/i });
    const mod5 = screen.getByRole('button', { name: /5\. Circular Economy & Waste-to-Wealth/i });

    expect(mod1).toHaveAttribute('aria-expanded', 'true');
    expect(mod2).toHaveAttribute('aria-expanded', 'false');
    expect(mod3).toHaveAttribute('aria-expanded', 'false');
    expect(mod4).toHaveAttribute('aria-expanded', 'false');
    expect(mod5).toHaveAttribute('aria-expanded', 'false');

    // Module 1 includes Flock Vision & Egg Vision directly
    expect(screen.getAllByText('Flock Vision').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Egg Vision').length).toBeGreaterThanOrEqual(1);

    // Expanding Module 5 reveals Manure Tracking, Fertilizer Marketplace & Biogas
    fireEvent.click(mod5);
    expect(mod5).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByText('Manure Tracking & Estimator').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Fertilizer Marketplace').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Biogas Opportunities').length).toBeGreaterThanOrEqual(1);
  });

  it('automatically lists all active country languages when country changes on Sign Up', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter initialEntries={['/auth']}>
          <AuthProvider>
            <FarmProvider>
              <Routes>
                <Route path="/auth" element={<AuthPage />} />
              </Routes>
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    expect(screen.getByText(/Active languages detected in Uganda \(7\):/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kiswahili' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Acholi (Luo)' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Upload profile photo/i)).toBeInTheDocument();
  });

  it('renders multi-image FLOCKORA ecosystem showcase in Chief Admin sidebar below Logout', () => {
    render(
      <MemoryRouter initialEntries={['/admin/roles']}>
        <AuthProvider>
          <FarmProvider>
            <AppShell>
              <div>Chief Admin Content</div>
            </AppShell>
          </FarmProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    const gallery = screen.getByLabelText('FLOCKORA System Ecosystem Showcase');
    expect(gallery).toHaveClass('sidebar-eco-gallery--admin');
    expect(screen.getByText('10 Modules')).toBeInTheDocument();
    expect(gallery.querySelectorAll('img').length).toBe(10);
    expect(screen.getAllByRole('button', { name: /LocalVoice AI/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('button', { name: /Herbal Network/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('button', { name: /Credit Coin \(FCC\)/i }).length).toBeGreaterThanOrEqual(1);
  });
});
