import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { seedState } from '../api/mockClient';
import { computeSmartProductionAnalytics } from '../production/smartProductionEngine';
import { SmartProductionPage } from './SmartProductionPage';
import { AuthProvider } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

describe('Page 1: Smart Poultry Production & Computer Vision', () => {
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

  it('computes bird population, egg forecast, movement index, climate advisories, and cross-page evidence', () => {
    const analytics = computeSmartProductionAnalytics(seedState);
    expect(analytics.totalBirds).toBe(1060);
    expect(analytics.sevenDayEggForecast).toBeGreaterThan(1000);
    expect(analytics.flockMovementIndexPercent).toBeGreaterThan(40);
    expect(analytics.forecastSeries).toHaveLength(7);
    expect(analytics.ecosystem.module5CircularEconomy.estimatedDailyManureKg).toBeGreaterThan(100);
  });

  it('supports CV mode toggle, IoT ventilation manual override, egg forecasting, and automated performance reports', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter initialEntries={['/smart-production']}>
          <AuthProvider>
            <FarmProvider>
              <SmartProductionPage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    expect(await screen.findByText(/Autonomous Poultry Observation, Counting & Climate Automation/i)).toBeInTheDocument();
    expect(screen.getByText(/Hardware, Camera & AI Honesty Boundary/i)).toBeInTheDocument();

    // Switch CV workspace to Egg Vision
    fireEvent.click(screen.getByRole('button', { name: /Egg Vision \(Line-Crossing Egg Count\)/i }));
    expect(screen.getByText(/Unique Counted:/i)).toBeInTheDocument();

    // Population & Movement tab
    fireEvent.click(screen.getByRole('tab', { name: /Bird Population & Movement/i }));
    expect(await screen.findByText(/Bird Population & Movement Dashboard/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add Flock to Production/i }));
    await waitFor(() => {
      expect(screen.getByText(/Disease, Credit Coin, and Circular Manure metrics refreshed automatically/i)).toBeInTheDocument();
    });

    // Egg Analytics & Forecast tab
    fireEvent.click(screen.getByRole('tab', { name: /Egg Analytics & Forecast/i }));
    expect(await screen.findByText(/Automated 7-Day Egg Forecast/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Log Egg Collection Batch/i }));
    await waitFor(() => {
      expect(screen.getByText(/7-day forecast & Credit Coin production evidence updated/i)).toBeInTheDocument();
    });

    // Environment & Ventilation Controls tab
    fireEvent.click(screen.getByRole('tab', { name: /Environment & Ventilation/i }));
    expect(await screen.findByText(/Huawei Cloud IoTDA & Safe Equipment Guardrails/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ventilation Fan:/i }));
    fireEvent.click(screen.getByRole('button', { name: /Apply & Sync House Controls/i }));
    await waitFor(() => {
      expect(screen.getByText(/Ventilation relay:/i)).toBeInTheDocument();
    });

    // Auto Reports & Cross-Page Ecosystem Evidence Sync tab
    fireEvent.click(screen.getByRole('tab', { name: /Auto Reports & Ecosystem Sync/i }));
    expect(await screen.findByText(/Cross-Module Authorized Production Evidence Stream/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Generate Automated Performance Report/i }));
    await waitFor(() => {
      expect(screen.getByText(/Export CSV/i)).toBeInTheDocument();
    });
  }, 20000);
});
