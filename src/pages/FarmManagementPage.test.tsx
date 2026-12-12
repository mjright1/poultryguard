import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';
import { FarmManagementPage } from './FarmManagementPage';

const memoryStorage = new Map<string, string>();

function renderFarmManagement(initialPath = '/farms') {
  return render(
    <FluentProvider theme={lightTheme}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AuthProvider>
          <FarmProvider>
            <Routes>
              <Route path="/farms" element={<FarmManagementPage />} />
              <Route path="/farms/:section" element={<FarmManagementPage />} />
            </Routes>
          </FarmProvider>
        </AuthProvider>
      </MemoryRouter>
    </FluentProvider>,
  );
}

describe('FarmManagementPage', () => {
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

  it('renders the Overview quadrant cards, ration summary, and ecosystem quick links', () => {
    renderFarmManagement();

    expect(screen.getByText('Livability')).toBeTruthy();
    expect(screen.getByText('Size & Housing')).toBeTruthy();
    expect(screen.getByText('Monitoring')).toBeTruthy();
    expect(screen.getByText('Performance')).toBeTruthy();
    expect(screen.getByText('Starter Mash')).toBeTruthy();
    expect(screen.getByText('Layer Mash')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Flock Vision/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Egg Vision/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /LocalVoice/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Herbal Network/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /FLOCKORA Connect/i })).toBeTruthy();
  });

  it('registers a new farm and activates it in central state', async () => {
    renderFarmManagement('/farms/registration');

    fireEvent.change(screen.getByPlaceholderText('e.g. Mukono Layers Estate'), {
      target: { value: 'Mukono Layers Estate' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. Mukono District, Central'), {
      target: { value: 'Mukono District, Central' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save & Activate Farm/i }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('poultryguard-state') ?? '{}') as {
        extension?: { activeFarmId?: string; registeredFarms?: { name: string }[] };
      };
      expect(saved.extension?.registeredFarms?.some((f) => f.name === 'Mukono Layers Estate')).toBe(true);
      expect(saved.extension?.activeFarmId).toBeTruthy();
    });
  });

  it('adds a poultry house, stocks a flock, and archives a completed flock cycle to Farm History', async () => {
    renderFarmManagement('/farms/houses');

    fireEvent.change(screen.getByPlaceholderText('e.g. House 4'), {
      target: { value: 'House 4' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Poultry House/i }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('poultryguard-state') ?? '{}') as {
        extension?: { houses?: { name: string }[] };
      };
      expect(saved.extension?.houses?.some((h) => h.name === 'House 4')).toBe(true);
    });

    fireEvent.click(screen.getByRole('button', { name: /3\. Flock Management/i }));
    fireEvent.change(screen.getByPlaceholderText('e.g. ISA Brown or Kuroiler'), {
      target: { value: 'ISA Brown' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. 500'), {
      target: { value: '500' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Flock/i }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('poultryguard-state') ?? '{}') as {
        flocks?: { breed: string; birds: number }[];
      };
      expect(saved.flocks?.some((f) => f.breed === 'ISA Brown' && f.birds === 500)).toBe(true);
    });

    const completeButtons = screen.getAllByRole('button', { name: /Complete Cycle/i });
    fireEvent.click(completeButtons[0]!);

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('poultryguard-state') ?? '{}') as {
        extension?: { flockHistory?: { outcomeNote: string }[] };
      };
      expect((saved.extension?.flockHistory?.length ?? 0)).toBeGreaterThanOrEqual(3);
    });
  });

  it('logs daily farm records, updates house monitoring, and assigns farm staff', async () => {
    renderFarmManagement('/farms/records');

    fireEvent.change(
      screen.getByPlaceholderText('Note droppings, respiratory sounds, appetite, or litter dryness...'),
      { target: { value: 'Birds active, drinkers flushed, clean droppings.' } },
    );
    fireEvent.click(screen.getByRole('button', { name: /Save Daily Record/i }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('poultryguard-state') ?? '{}') as {
        extension?: { dailyFarmRecords?: { healthObservation: string }[] };
      };
      expect(
        saved.extension?.dailyFarmRecords?.some((r) =>
          r.healthObservation.includes('Birds active, drinkers flushed'),
        ),
      ).toBe(true);
    });

    fireEvent.click(screen.getByRole('button', { name: /5\. Monitoring/i }));
    fireEvent.click(screen.getByRole('button', { name: /Update House Monitoring/i }));

    await waitFor(() => {
      expect(screen.getByText(/Updated environmental & water monitoring/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /6\. Staff/i }));
    fireEvent.change(screen.getByPlaceholderText('e.g. Moses Kato'), {
      target: { value: 'Moses Kato' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Assign to Farm/i }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('poultryguard-state') ?? '{}') as {
        extension?: { users?: { name: string }[] };
      };
      expect(saved.extension?.users?.some((u) => u.name.includes('Moses Kato'))).toBe(true);
    });
  });
});
