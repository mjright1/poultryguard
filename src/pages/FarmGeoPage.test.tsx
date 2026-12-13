import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useEffect } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FarmGeoPage } from './FarmGeoPage';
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

describe('Geographical Intelligence & Disease Early Warning (FarmGeoPage)', () => {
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

  it('requires explicit GPS consent, runs disease proximity risk scan, publishes warning zone, and caches offline map snapshot', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <SwitchUserHelper userId="user-farmer-samuel" />
              <FarmGeoPage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    // Capturing GPS without consent shows explicit consent requirement error
    fireEvent.click(screen.getByRole('button', { name: /Capture GPS/i }));
    expect(
      await screen.findByText(/Enable Location-Sharing Consent first/i),
    ).toBeInTheDocument();

    // Run Disease Early Warning Proximity Scan
    fireEvent.click(screen.getByRole('button', { name: /Run Risk Scan/i }));
    expect(
      await screen.findByText(/MONITORED PROXIMITY|ELEVATED BUFFER/i),
    ).toBeInTheDocument();

    // Report new disease surveillance zone
    fireEvent.click(screen.getByRole('button', { name: /Report Disease Zone/i }));
    fireEvent.change(screen.getByLabelText(/Surveillance zone title/i), {
      target: { value: 'Mukono Newcastle Buffer' },
    });
    fireEvent.change(screen.getByLabelText(/Biosecurity advisory/i), {
      target: { value: 'Enforce boot dips and block live bird transporters.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Publish Early Warning Zone/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Disease early-warning zone "Mukono Newcastle Buffer"/i),
      ).toBeInTheDocument();
    });

    // Save offline GeoJSON map cache
    fireEvent.click(screen.getByRole('button', { name: /Save Offline Map/i }));
    await waitFor(() => {
      expect(memoryStorage.get('flockora-offline-geo-cache-v1')).toContain('Kawempe Farm');
    });

    // Verify Nearby Services distance calculations render cleanly
    expect(screen.getAllByText(/Kampala Vet Services/i).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole('img', { name: /Active Poultry Farms Mapped by District/i }),
    ).toBeInTheDocument();
  }, 20000);

  it('redacts private farm and house GPS coordinates for unauthorized roles such as Poultry Buyer', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <SwitchUserHelper userId="user-buyer-1" />
              <FarmGeoPage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Private Farm Location Shield Active/i)).toBeInTheDocument();
      expect(screen.getByText(/Farm GPS Coordinates Redacted/i)).toBeInTheDocument();
    });
  }, 15000);
});
