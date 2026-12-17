import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useEffect } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DiseaseIntelligencePage } from './DiseaseIntelligencePage';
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

describe('FLOCKORA Disease Intelligence Centre', () => {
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

  it('displays own-farm and consented regional surveillance, enforces suspected-until-vet-verified rule for farmers, and escalates support', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <SwitchUserHelper userId="user-farmer-samuel" />
              <DiseaseIntelligencePage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    expect(
      await screen.findByText(/FLOCKORA Disease Intelligence Centre/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Suspected Risk \(Unverified\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Lab Confirmed Outbreak/i).length).toBeGreaterThanOrEqual(1);

    // Farmer reports a suspected case -> enters strictly as Suspected Risk (Unverified), cannot self-verify
    fireEvent.click(screen.getAllByRole('button', { name: /Report Suspected Case/i })[0]!);
    fireEvent.change(screen.getByLabelText(/Case title \/ alert headline/i), {
      target: { value: 'House 3 Wet Litter & Lethargy' },
    });
    fireEvent.change(screen.getByLabelText(/Observed symptoms/i), {
      target: { value: 'Birds huddling near drinkers with watery droppings.' },
    });
    fireEvent.click(screen.getByText(/Submit Suspected Case/i));

    await waitFor(() => {
      expect(
        screen.getByText(/Submitted "House 3 Wet Litter & Lethargy" as Suspected Risk/i),
      ).toBeInTheDocument();
    });

    // Farmers cannot mark suspected reports as Vet Verified
    expect(screen.queryByRole('button', { name: /Verify Threat \(Vet\)/i })).not.toBeInTheDocument();

    // Farmer can request veterinary support cleanly
    fireEvent.click(screen.getByRole('button', { name: /Request Veterinary Support/i }));
    await waitFor(() => {
      expect(screen.getByText(/Veterinary escalation logged/i)).toBeInTheDocument();
    });
  }, 20000);

  it('allows qualified veterinary professionals to verify a suspected disease report', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <SwitchUserHelper userId="user-vet-sarah" />
              <DiseaseIntelligencePage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    // Select a regional suspected unverified report via Inspect Actions button
    const inspectBtns = await screen.findAllByRole('button', { name: /Inspect Actions/i });
    fireEvent.click(inspectBtns[0]!);

    const verifyBtn = await screen.findByRole('button', { name: /Verify Threat \(Vet\)/i });
    fireEvent.click(verifyBtn);

    await waitFor(() => {
      expect(screen.getByText(/status to Veterinary Verified/i)).toBeInTheDocument();
    });
  }, 15000);

  it('protects private own-farm health signals from unauthorized external roles such as Poultry Buyer', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <SwitchUserHelper userId="user-buyer-1" />
              <DiseaseIntelligencePage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    fireEvent.click(await screen.findByRole('tab', { name: /Own-Farm Signals & Sensors/i }));
    expect(
      await screen.findByText(/Own-farm clinical, Computer Vision, and sensor health signals are restricted/i),
    ).toBeInTheDocument();
  }, 15000);

  it('provides Local Herbal Solutions & Research Centre with Fort Portal filtering, research rigor guardrails, and FCC emergency escalation', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <SwitchUserHelper userId="user-farmer-samuel" />
              <DiseaseIntelligencePage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    // Configurable regional risk zone selector + Fort Portal sentinel check
    const radiusCombo = await screen.findByRole('combobox', { name: /Risk zone radius km/i });
    fireEvent.click(radiusCombo);
    fireEvent.click(await screen.findByRole('option', { name: /All Pilot Corridors \(Incl\. Fort Portal\)/i }));
    expect(await screen.findByText(/Gumboro \/ Newcastle Sentinel Watch \(Fort Portal Pilot Zone\)/i)).toBeInTheDocument();

    // Switch to Local Herbal Solutions & Research tab
    fireEvent.click(screen.getByRole('tab', { name: /Local Herbal Solutions & Research/i }));
    expect(await screen.findByText(/Scientific Rigor Guardrail/i)).toBeInTheDocument();

    // Unverified herbal record hidden unless research-required toggle is checked
    expect(screen.queryByText(/Vernonia amygdalina/i)).not.toBeInTheDocument();
    const pendingToggle = screen.getByRole('checkbox', { name: /Include entries requiring further research/i });
    fireEvent.click(pendingToggle);
    expect(await screen.findByText(/Vernonia amygdalina/i)).toBeInTheDocument();
    expect(screen.getByText(/Traditional Practice — Requires Further Research/i)).toBeInTheDocument();

    // Filter to Fort Portal & Western Uganda -> Neem / Azadirachta indica & Moringa remain visible
    const regionCombo = screen.getByRole('combobox', { name: /Filter herbal resources by region/i });
    fireEvent.click(regionCombo);
    fireEvent.click(await screen.findByRole('option', { name: /Fort Portal \(Kabarole\)/i }));
    expect(await screen.findByText(/Azadirachta indica/i)).toBeInTheDocument();

    // Own-farm photo symptom pre-screen check + connected Page 1 telemetry banner
    expect(screen.getByText(/Connected Page 1 Telemetry · Smart Poultry Production & Climate Signals/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Own-Farm Signals & Sensors/i }));
    const fileInput = await screen.findByLabelText(/Upload poultry symptom photo or video/i);
    const mockFile = new File(['mock-img'], 'chick-eye.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [mockFile] } });
    expect(await screen.findByText(/Attached "chick-eye\.jpg"/i)).toBeInTheDocument();

    // Disease History & Outbreak Reports tab + report generation
    fireEvent.click(screen.getByRole('tab', { name: /Disease History & Reports/i }));
    expect(await screen.findByText(/Newcastle Disease \(Suspected Indicator Profile\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Generate Outbreak Surveillance Report/i }));
    expect(await screen.findByRole('button', { name: /Export Outbreak CSV/i })).toBeInTheDocument();
  }, 20000);
});
