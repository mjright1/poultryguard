import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FarmProvider } from '../state/FarmProvider';
import { AlertsPage, MarketPage, SensorsPage } from './AdditionalPages';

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

  it('registers planned camera hardware without claiming a live connection', async () => {
    renderPage(<SensorsPage />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Device name' }), { target: { value: 'House 2 flock camera' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Device type' }), { target: { value: 'Computer vision camera' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Install area' }), { target: { value: 'House 2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add planned device' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('poultryguard-state') ?? '{}') as {
        extension?: { sensors?: { name: string; house: string; integrationStatus: string; capabilities: string[] }[] };
      };
      const camera = saved.extension?.sensors?.find((device) => device.name === 'House 2 flock camera');
      expect(camera).toMatchObject({
        house: 'House 2',
        integrationStatus: 'Planned',
        capabilities: ['bird counting', 'flock observation'],
      });
    });
  });
});
