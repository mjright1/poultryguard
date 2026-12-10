import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FarmProvider } from '../state/FarmProvider';
import { AlertsPage, MarketPage } from './AdditionalPages';

const memoryStorage = new Map<string, string>();

function renderPage(page: React.ReactNode) {
  return render(<FarmProvider>{page}</FarmProvider>);
}

describe('expanded farm workflows', () => {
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

  it('lets a farmer acknowledge a seeded alert and persists the status', async () => {
    renderPage(<AlertsPage />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Acknowledge' })[0]!);

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('poultryguard-state') ?? '{}') as {
        extension?: { alerts?: { id: string; status: string }[] };
      };
      expect(saved.extension?.alerts?.find((alert) => alert.id === 'alert-1')?.status).toBe('Acknowledged');
    });
  });

  it('records a simulated buyer inquiry only in browser state', async () => {
    renderPage(<MarketPage />);

    fireEvent.click(screen.getAllByRole('button', { name: /Simulate inquiry/ })[0]!);

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('poultryguard-state') ?? '{}') as {
        extension?: { buyers?: { id: string; inquiries: number }[] };
      };
      expect(saved.extension?.buyers?.find((buyer) => buyer.id === 'buyer-nile')?.inquiries).toBe(1);
    });
  });
});
