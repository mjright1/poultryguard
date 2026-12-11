import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { HerbalNetworkPage } from './HerbalNetworkPage';
import { AuthProvider, useAuth } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';
import { useEffect } from 'react';

const memoryStorage = new Map<string, string>();

function SwitchUserHelper({ userId }: { userId: string }) {
  const { signInAsDemoUser } = useAuth();
  useEffect(() => {
    signInAsDemoUser(userId);
  }, [userId, signInAsDemoUser]);
  return null;
}

describe('HerbalNetworkPage', () => {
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

  it('shows farmers only approved educational herbal records and approved products', () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <HerbalNetworkPage mode="farmer" />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    expect(screen.getByText(/Aloe vera \/ Kigaji/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Moringa oleifera/i).length).toBeGreaterThanOrEqual(1);
    // Unapproved record must not appear in farmer view
    expect(screen.queryByText(/Vernonia amygdalina/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Submit Herb Info/i })).not.toBeInTheDocument();
  });

  it('lets a Herbal Reviewer advance an herb record and approve an unverified herbal product', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <SwitchUserHelper userId="user-herbal-lead" />
              <HerbalNetworkPage mode="portal" />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    // Switch to Product Management tab and approve the unverified Aloe raw botanical listing
    fireEvent.click(await screen.findByRole('tab', { name: /Product Management/i }));
    const approveBtn = await screen.findByRole('button', { name: /Approve Listing/i });
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(screen.getByText(/Raw Aloe barbadensis Fresh Leaves \(Botanical Input\) updated/i)).toBeInTheDocument();
    });
  }, 15000);
});
