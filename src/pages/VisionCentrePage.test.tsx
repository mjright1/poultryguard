import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionObjectTracker } from '../api/sessionTracker';
import { VisionCentrePage } from './VisionCentrePage';
import { AuthProvider } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

describe('VisionCentrePage & SessionObjectTracker', () => {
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

  it('prevents duplicate counting across overlapping frames in Flock Vision IoU tracker', () => {
    const tracker = new SessionObjectTracker('flock_vision');

    // Frame 1: 2 birds detected
    const f1 = tracker.update([
      { label: 'bird', confidence: 0.91, x: 0.1, y: 0.2, width: 0.14, height: 0.18 },
      { label: 'bird', confidence: 0.88, x: 0.5, y: 0.3, width: 0.15, height: 0.19 },
    ]);
    // Frame 2: same 2 birds shift slightly
    const f2 = tracker.update([
      { label: 'bird', confidence: 0.93, x: 0.12, y: 0.21, width: 0.14, height: 0.18 },
      { label: 'bird', confidence: 0.87, x: 0.51, y: 0.31, width: 0.15, height: 0.19 },
    ]);
    // Frame 3: same 2 birds still tracked
    tracker.update([
      { label: 'bird', confidence: 0.9, x: 0.13, y: 0.22, width: 0.14, height: 0.18 },
      { label: 'bird', confidence: 0.89, x: 0.52, y: 0.31, width: 0.15, height: 0.19 },
    ]);

    expect(f1.map((b) => b.trackId)).toEqual(['#1', '#2']);
    expect(f2.map((b) => b.trackId)).toEqual(['#1', '#2']);
    expect(tracker.uniqueCounted).toBe(2);
    expect(tracker.duplicatesPrevented).toBe(4);
  });

  it('deduplicates Egg Vision detections crossing the ROI counting line', () => {
    const tracker = new SessionObjectTracker('egg_vision');
    const zone = { x: 0.1, y: 0.1, width: 0.8, height: 0.8, countingLineY: 0.5 };

    // Frame 1: egg inside zone above line
    tracker.update([{ label: 'egg_candidate', confidence: 0.9, x: 0.4, y: 0.35, width: 0.08, height: 0.08 }], zone, false);
    expect(tracker.uniqueCounted).toBe(0);

    // Frame 2: same egg crosses counting line
    tracker.update([{ label: 'egg_candidate', confidence: 0.92, x: 0.4, y: 0.49, width: 0.08, height: 0.08 }], zone, false);
    expect(tracker.uniqueCounted).toBe(1);

    // Frame 3: same egg stays past counting line — must NOT recount
    tracker.update([{ label: 'egg_candidate', confidence: 0.93, x: 0.4, y: 0.55, width: 0.08, height: 0.08 }], zone, false);
    expect(tracker.uniqueCounted).toBe(1);
    expect(tracker.duplicatesPrevented).toBe(1);
  });

  it('renders Flock Vision and Egg Vision workspaces, live telemetry rail, and honest CV status', async () => {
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
    expect(screen.getByText('Flock Counting System')).toBeInTheDocument();
    expect(screen.getByText('BIRDS COUNTED')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Python CV Service Offline/i)).toBeInTheDocument();
    });

    // Switch to separate Egg Vision workspace
    fireEvent.click(screen.getByRole('tab', { name: /Egg Vision/i }));
    await waitFor(() => {
      expect(screen.getByText('Egg Counting System')).toBeInTheDocument();
      expect(screen.getByText('EGGS COUNTED')).toBeInTheDocument();
      expect(screen.getByText(/Collection Zone & Counting Line/i)).toBeInTheDocument();
    });

    // Live camera prep mode submits an honest service-offline session cleanly
    fireEvent.click(screen.getByRole('button', { name: /Redraw ROI/i }));
    expect(screen.getByText(/LIVE ROI ZONE & COUNTING LINE CALIBRATION/i)).toBeInTheDocument();
  });
});
