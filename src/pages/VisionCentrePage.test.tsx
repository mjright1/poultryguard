import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VisionCentrePage } from './VisionCentrePage';
import { AuthProvider } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

describe('VisionCentrePage', () => {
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
    // Stub canvas getContext under jsdom
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      clearRect: vi.fn(),
      strokeRect: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      setLineDash: vi.fn(),
      fillText: vi.fn(),
      strokeStyle: '',
      fillStyle: '',
      lineWidth: 1,
      font: '',
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Service offline in test'));
  });

  it('renders Flock Vision and Egg Vision workspaces and reports offline CV service honestly', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <MemoryRouter>
          <AuthProvider>
            <FarmProvider>
              <VisionCentrePage />
            </FarmProvider>
          </AuthProvider>
        </MemoryRouter>
      </FluentProvider>,
    );

    expect(screen.getByText('Computer Vision Centre')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/Python CV Service Offline/i)).toBeInTheDocument();
    });

    // Switch to Egg Vision workspace
    fireEvent.click(screen.getByRole('tab', { name: /Egg Vision/i }));
    await waitFor(() => {
      expect(screen.getByText(/Collection Zone & Counting Line/i)).toBeInTheDocument();
    });
  });
});
