import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { recommendHerbsForCondition } from '../herbal/herbalAssistant';
import { SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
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

describe('HerbalNetworkPage & Multilingual Herbal AI Assistant', () => {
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

    fireEvent.click(await screen.findByRole('tab', { name: /Product Management/i }));
    const approveBtn = await screen.findByRole('button', { name: /Approve Listing/i });
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(screen.getByText(/Raw Aloe barbadensis Fresh Leaves \(Botanical Input\) updated/i)).toBeInTheDocument();
    });
  }, 15000);

  it('recommends only approved herbs in local language and flags urgent veterinary signs', () => {
    const resLg = recommendHerbsForCondition({
      query: 'Enkoko zirina okunywa amazzi ga kigaji n’okukendeera emmere, waliwo bloody droppings',
      language: 'lg',
      records: SEED_HERBAL_NETWORK.records,
    });

    expect(resLg.language).toBe('lg');
    expect(resLg.urgentVetWarning).toMatch(/omusawo w’ebisolo/i);
    expect(resLg.matches.some((m) => m.record.id === 'herb-aloe-vera')).toBe(true);
    expect(resLg.matches.some((m) => m.record.id === 'herb-unapproved-sample')).toBe(false);
    expect(resLg.matches[0]?.traditionalSummary).toMatch(/kigaji/i);
  });

  it('runs the Herbal AI Assistant workflow cleanly in UI and shows batch traceability', async () => {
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

    fireEvent.click(screen.getByRole('tab', { name: /Herbal AI Assistant/i }));
    fireEvent.change(
      screen.getByPlaceholderText(/Watery droppings and low appetite/i),
      { target: { value: 'Chicks have low appetite and watery droppings stress' } },
    );
    fireEvent.click(screen.getByRole('button', { name: /Recommend Approved Herbs/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/Traditional Reported Use/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/Scientific Evidence & Limitations/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText(/Vernonia amygdalina/i)).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Product Management/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /View Traceability/i })[0]!);

    await waitFor(() => {
      expect(screen.getAllByText(/MRG-2026-12A/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Processing Method:/i)).toBeInTheDocument();
    });
  });

  it('supports Page 3 searchable gallery, category/region filters, Page 2 disease links, offline pack & expert directory', async () => {
    window.localStorage.removeItem('flockora-herbal-offline-pack-v1');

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

    expect(screen.getByLabelText('Verified Herb Image Gallery')).toBeInTheDocument();
    expect(screen.getByText(/Connected Page 2 Disease Context & Offline Knowledge Pack/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Connected Herbal Suppliers, Research Institutions & Veterinary Reviewers/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Save Offline Knowledge Pack/i }));

    await waitFor(() => {
      expect(screen.getByText(/Saved Offline Herbal Reference Pack/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Update Offline Pack/i })).toBeInTheDocument();
      expect(window.localStorage.getItem('flockora-herbal-offline-pack-v1')).toBeTruthy();
    });

    const resultsList = screen.getByLabelText('Filtered herbal knowledge results');
    const searchInput = screen.getByPlaceholderText(/e\.g\. Kigaji, Azadirachta indica, Moringa, leaves\.\.\./i);
    fireEvent.change(searchInput, { target: { value: 'Azadirachta indica' } });

    await waitFor(() => {
      expect(within(resultsList).getAllByText(/Azadirachta indica/i).length).toBeGreaterThanOrEqual(1);
      expect(within(resultsList).queryByText(/Aloe barbadensis/i)).not.toBeInTheDocument();
    });

    fireEvent.change(searchInput, { target: { value: '' } });

    fireEvent.click(screen.getByLabelText('Filter herbs by category'));
    fireEvent.click(screen.getByRole('option', { name: /Biosecurity & Sanitation/i }));
    fireEvent.click(screen.getByLabelText('Filter herbs by availability region'));
    fireEvent.click(screen.getByRole('option', { name: /Fort Portal \(Kabarole\) & Western/i }));

    await waitFor(() => {
      expect(within(resultsList).getAllByText(/Azadirachta indica/i).length).toBeGreaterThanOrEqual(1);
      expect(within(resultsList).queryByText(/Aloe barbadensis/i)).not.toBeInTheDocument();
      expect(within(resultsList).queryByText(/Vernonia amygdalina/i)).not.toBeInTheDocument();
    });
  });
});
