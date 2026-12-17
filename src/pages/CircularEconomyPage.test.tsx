import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { seedState } from '../api/mockClient';
import { computeEcosystemAutomation } from '../ecosystem/automationEngine';
import { CircularEconomyPage } from './CircularEconomyPage';
import { DiseaseIntelligencePage } from './DiseaseIntelligencePage';
import { AuthProvider } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

describe('5-Model Integrated Ecosystem: Circular Economy & Community Protection', () => {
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

  it('computes continuous automation metrics across all 5 modules from seed farm state', () => {
    const snap = computeEcosystemAutomation(seedState);
    expect(snap.module1Production.totalBirds).toBe(1060);
    expect(snap.module1Production.totalEggs).toBeGreaterThan(0);
    expect(snap.module2DiseaseAndCommunity.nearbyFarmsWithin10Km.length).toBeGreaterThanOrEqual(3);
    expect(snap.module3HerbalAndLanguage.approvedHerbsCount).toBeGreaterThanOrEqual(2);
    expect(snap.module4CreditCoin.trustScore).toBeGreaterThan(0);
    expect(snap.module5CircularEconomy.estimatedDailyManureKg).toBeGreaterThan(100);
    expect(snap.module5CircularEconomy.estimatedBiogasM3Day).toBeGreaterThan(5);
  });

  it('tracks manure recovery batches, publishes organic fertilizer lots, and records biogas assessments cleanly', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter initialEntries={['/circular-economy']}>
          <AuthProvider>
            <FarmProvider>
              <CircularEconomyPage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    expect(await screen.findByText(/Automated Poultry Waste-to-Wealth & Recovery/i)).toBeInTheDocument();
    expect(screen.getByText(/Engineering Estimate & Market Simulation Notice/i)).toBeInTheDocument();
    expect(screen.getByText(/Strict Biosecurity Exclusion — Dead or Diseased Birds/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimated vs\. Measured & Sold Waste Accountability/i)).toBeInTheDocument();

    // Log manure harvest
    fireEvent.click(screen.getByRole('button', { name: /Record Manure Collection Batch/i }));
    await waitFor(() => {
      expect(screen.getByText(/Recorded \d+ kg manure collection/i)).toBeInTheDocument();
    });

    // Switch to Fertilizer Marketplace, publish compost lot, and record buyer offtake
    fireEvent.click(screen.getByRole('tab', { name: /Fertilizer Marketplace/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Publish Organic Fertilizer Lot/i }));
    await waitFor(() => {
      expect(screen.getByText(/published to Circular Marketplace/i)).toBeInTheDocument();
    });

    const offtakeBtns = screen.getAllByRole('button', { name: /Notify Buyer & Record Offtake/i });
    fireEvent.click(offtakeBtns[0]!);
    await waitFor(() => {
      expect(screen.getByText(/Recorded Waste Offtake & Buyer Transactions:/i)).toBeInTheDocument();
      expect(screen.getByText(/diverted, UGX/i)).toBeInTheDocument();
    });

    // Switch to Biogas Opportunities & save digester sizing
    fireEvent.click(screen.getByRole('tab', { name: /Biogas Opportunities/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Save Biogas Opportunity Assessment/i }));
    await waitFor(() => {
      expect(screen.getByText(/Biogas sizing snapshot/i)).toBeInTheDocument();
    });
  }, 15000);

  it('scans nearby registered farms and issues non-diagnostic Suspected Community Protection alerts', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter initialEntries={['/disease-intelligence?tab=community']}>
          <AuthProvider>
            <FarmProvider>
              <DiseaseIntelligencePage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    expect(await screen.findByText(/Notify Nearby Registered Poultry Farms/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Send Community Protection Notification/i }));

    await waitFor(() => {
      expect(screen.getByText(/Community Protection advisory/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Suspected Risk \(Unverified\)/i).length).toBeGreaterThanOrEqual(2);
    });
  }, 15000);
});
