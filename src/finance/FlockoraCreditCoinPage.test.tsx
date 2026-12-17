import { FluentProvider } from '@fluentui/react-components';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { FlockoraCreditCoinPage } from '../pages/FlockoraCreditCoinPage';
import { AuthProvider, useAuth } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

function SwitchRole({ userId }: { userId: string }) {
  const { signInAsDemoUser } = useAuth();
  useEffect(() => {
    signInAsDemoUser(userId);
  }, [signInAsDemoUser, userId]);
  return null;
}

describe('Flockora Credit Coin (FCC) Independent Page & 4-Step Flow', () => {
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

  it('supports dropdown step switching, biological collateral minting, loan application, SACCO approval, FCC feed purchase, and automated sales repayment', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter initialEntries={['/credit-coin']}>
          <AuthProvider>
            <FarmProvider>
              <Routes>
                <Route path="/credit-coin" element={<FlockoraCreditCoinPage />} />
                <Route path="/auth" element={<div>Auth View</div>} />
              </Routes>
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    // Core visual components from the Flockora Credit Coin infographic render cleanly
    expect(screen.getByRole('heading', { name: /Flockora Credit Coin/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /My Credit Wallet/i })).toBeInTheDocument();
    expect(screen.getByText(/1 FCC = UGX 1 of Credit/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /For Farmers/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /For Financial Institutions/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /For Government/i })).toBeInTheDocument();
    expect(screen.getByText(/Zero Hunger/i)).toBeInTheDocument();

    // Dropdown navigates directly to Step 1 · Farm Data Analysis
    fireEvent.click(screen.getByRole('combobox', { name: /Flockora Credit Coin workflow section/i }));
    fireEvent.click(await screen.findByRole('option', { name: /Step 1 · Farm Data Analysis/i }));
    expect(await screen.findByRole('button', { name: /Mint Biological Collateral Certificate/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Mint Biological Collateral Certificate/i }));
    expect(await screen.findByText(/Step 1 Complete: Verified poultry asset credential/i)).toBeInTheDocument();

    // Advance to Step 2 and submit 500,000 FCC loan request
    fireEvent.click(screen.getByRole('button', { name: /^Request Loan$/i }));
    expect(await screen.findByRole('button', { name: /Submit FCC Loan Request/i })).toBeInTheDocument();
    const numInputs = document.querySelectorAll('input[type="number"]');
    fireEvent.change(numInputs[0]!, { target: { value: '500000' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit FCC Loan Request/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/Pending independent assessment/i).length).toBeGreaterThanOrEqual(1);
    });

    // Switch to SACCO Financial Institution Rep (unmounting Farmer view first to mirror another session)
    cleanup();
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter initialEntries={['/credit-coin?tab=request']}>
          <AuthProvider>
            <FarmProvider>
              <SwitchRole userId="user-finance-1" />
              <FlockoraCreditCoinPage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    const approveBtn = await screen.findByRole('button', { name: /Approve & Issue FCC/i });
    fireEvent.click(approveBtn);
    await waitFor(() => {
      expect(screen.getByText(/500,000 FCC is now live in the Credit Wallet/i)).toBeInTheDocument();
    });

    // Step 3: Spend 150,000 FCC on Feed Purchase -> Remaining Credit 350,000 FCC
    fireEvent.click(screen.getByRole('button', { name: /3\. Access Funds/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Pay with FCC Coin/i }));
    await waitFor(() => {
      expect(screen.getByText(/Spent 150,000 FCC/i)).toBeInTheDocument();
      expect(screen.getByText(/UGX 150,000/i)).toBeInTheDocument();
    });

    // Step 4: Automated Repayment of 150,000 FCC -> Cleared
    fireEvent.click(screen.getByRole('button', { name: /4\. Repayment/i }));
    const repayBtn = await screen.findByRole('button', { name: /Execute Repayment/i });
    fireEvent.click(repayBtn);
    await waitFor(() => {
      expect(screen.getAllByText(/Settled/i).length).toBeGreaterThanOrEqual(2);
      expect(screen.getByText('Cleared')).toBeInTheDocument();
    });
  });

  it('supports configurable valuation rules, emergency financing request, and missing-feed-safe asset monitoring reports', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter initialEntries={['/credit-coin?tab=analysis']}>
          <AuthProvider>
            <FarmProvider>
              <Routes>
                <Route path="/credit-coin" element={<FlockoraCreditCoinPage />} />
                <Route path="/auth" element={<div>Auth View</div>} />
              </Routes>
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    // Step 1: Verify Satellite Limitation Notice & Configurable Valuation Rules
    expect(await screen.findByText(/Satellite = Structure Only \(No Inside Bird Counting\)/i)).toBeInTheDocument();
    expect(screen.getByText(/traceable digital poultry asset credential/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Save Valuation Rules/i }));
    await waitFor(() => {
      expect(screen.getByText(/Valuation rules updated/i)).toBeInTheDocument();
    });

    // Step 2: Switch to Emergency Financing & submit an urgent disease outbreak request
    fireEvent.click(screen.getByRole('button', { name: /Continue to Step 2 · Request Loan/i }));
    const reqTypeCombo = await screen.findByRole('combobox', { name: /Financing request type/i });
    fireEvent.click(reqTypeCombo);
    fireEvent.click(await screen.findByRole('option', { name: /Emergency Financing \(Urgent Need\)/i }));

    expect(await screen.findByText(/Automated Emergency Assessment/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Submit Emergency Financing Request/i }));
    await waitFor(() => {
      expect(screen.getByText(/Financial institution assessment remains independent/i)).toBeInTheDocument();
    });

    // Step 5: Asset Monitoring & Missing Feed Truthfulness Check
    fireEvent.click(screen.getByRole('button', { name: /5\. Asset Monitoring/i }));
    expect(await screen.findByText(/Verification Truthfulness & Privacy Boundaries/i)).toBeInTheDocument();
    const missingFeedCheckbox = screen.getByRole('checkbox', { name: /Test missing camera \/ satellite feed handling/i });
    fireEvent.click(missingFeedCheckbox);
    fireEvent.click(screen.getByRole('button', { name: /Generate Scheduled Monitoring Report/i }));

    await waitFor(() => {
      expect(screen.getAllByText(/Needs Verification \(Missing Feed\)/i).length).toBeGreaterThanOrEqual(2);
      expect(screen.getAllByText(/NEVER treated as proof that poultry assets disappeared/i).length).toBeGreaterThanOrEqual(2);
    });

    // Connected Page 1 Production Evidence & Farmer-Controlled Lender Consent
    expect(screen.getByText(/Connected Page 1 Production Evidence/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open Page 1 Smart Production/i })).toBeInTheDocument();
    expect(screen.getByText(/Farmer-Controlled Lender Data Consent & Audit Trail/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Grant 14-Day Lender Consent/i }));
    await waitFor(() => {
      expect(screen.getByText(/Granted 14-day production evidence consent/i)).toBeInTheDocument();
    });

    const revokeBtns = screen.getAllByRole('button', { name: /Revoke Consent/i });
    fireEvent.click(revokeBtns[0]!);
    await waitFor(() => {
      expect(screen.getByText(/Revoked data access consent/i)).toBeInTheDocument();
      expect(screen.getByText(/Recent Financial & Consent Audit Log:/i)).toBeInTheDocument();
    });
  }, 30000);
});
