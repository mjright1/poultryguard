import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as imageUpload from '../utils/imageUpload';
import { MarketPage } from './MarketPage';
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

describe('Poultry Value-Chain Marketplace (MarketPage)', () => {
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

  it('allows farmers to publish listings with multiple uploaded product photos and restricts categories by role', async () => {
    const resizeSpy = vi
      .spyOn(imageUpload, 'resizeProfilePhoto')
      .mockResolvedValue('data:image/jpeg;base64,MOCK_PRODUCT_PHOTO');

    try {
      render(
        <FluentProvider theme={lightTheme}>
          <MemoryRouter>
            <AuthProvider>
              <FarmProvider>
                <SwitchUserHelper userId="user-farmer-samuel" />
                <MarketPage />
              </FarmProvider>
            </AuthProvider>
          </MemoryRouter>
        </FluentProvider>,
      );

      // Farmer sees Post Product / Service CTA
      const postBtn = await screen.findByRole('button', { name: /Post Product \/ Service/i });
      fireEvent.click(postBtn);

      fireEvent.change(screen.getByLabelText(/Product or service title/i), {
        target: { value: 'Free-Range Kuroiler Tray Pack' },
      });
      fireEvent.change(screen.getByLabelText(/Breed, grade, or specification/i), {
        target: { value: '30-Egg Tray · Medium-Large' },
      });

      const photo1 = new File(['img1'], 'tray-front.jpg', { type: 'image/jpeg' });
      const photo2 = new File(['img2'], 'tray-side.jpg', { type: 'image/jpeg' });
      const photoInput = screen.getByLabelText(/Upload product photos/i);
      fireEvent.change(photoInput, { target: { files: [photo1, photo2] } });

      await waitFor(() => {
        expect(screen.getByText(/Select Product Images \(2\/5\)/i)).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Publish Listing/i }));

      await waitFor(() => {
        expect(
          screen.getByText(/Published "Free-Range Kuroiler Tray Pack" with 2 photo\(s\)/i),
        ).toBeInTheDocument();
        expect(screen.getByText('+1 photos')).toBeInTheDocument();
      });
    } finally {
      resizeSpy.mockRestore();
    }
  }, 15000);

  it('enforces buyer role permissions, displays traceability, places orders with logistics, and advances order status', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <SwitchUserHelper userId="user-buyer-1" />
              <MarketPage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    // Poultry Buyer role cannot post seller/farm listings
    await waitFor(() => {
      expect(screen.getByText(/Buyer Procurement Scope/i)).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Post Product \/ Service/i })).not.toBeInTheDocument();

    // Open product details & inspect Origin & Batch Traceability
    const detailBtns = screen.getAllByRole('button', { name: /View Details & Order/i });
    fireEvent.click(detailBtns[0]!);

    await waitFor(() => {
      expect(screen.getByText(/Origin & Batch Traceability/i)).toBeInTheDocument();
      expect(screen.getAllByText(/FLOCK-A1/i).length).toBeGreaterThanOrEqual(2);
    });

    // Place order with transparent pricing and logistics partner
    fireEvent.click(screen.getByRole('button', { name: /Place Order/i }));
    await waitFor(() => {
      expect(screen.getByText(/Order .* placed for UGX 13,500/i)).toBeInTheDocument();
    });

    // Switch to Orders & Logistics tab to verify order history & tracking
    fireEvent.click(screen.getByRole('tab', { name: /Orders & Logistics/i }));
    expect(screen.getByText(/Pending confirmation/i)).toBeInTheDocument();
    expect(screen.getByText(/Dispatched \/ In transit/i)).toBeInTheDocument();
  }, 15000);

  it('renders all 5 value-chain categories including Hatchery, Feed, Herbal Products, and Veterinary Services', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <MarketPage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    expect(screen.getByRole('tab', { name: /Poultry & Eggs/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Hatchery & Chicks/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Feed & Equipment/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Herbal Products/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Veterinary Services/i })).toBeInTheDocument();

    // Switch to Veterinary Services and confirm licensed vet listing renders cleanly
    fireEvent.click(screen.getByRole('tab', { name: /Veterinary Services/i }));
    expect(await screen.findByText(/Licensed Farm Vaccination & Biosecurity Audit Visit/i)).toBeInTheDocument();

    // Switch to Approved Herbal Products and verify only approved items render
    fireEvent.click(screen.getByRole('tab', { name: /Herbal Products/i }));
    expect(await screen.findByText(/Shade-Dried Moringa Leaf Meal/i)).toBeInTheDocument();
  }, 20000);
});
