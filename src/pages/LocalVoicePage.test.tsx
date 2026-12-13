import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as browserVision from '../api/browserVision';
import { LocalVoicePage } from './LocalVoicePage';
import { AuthProvider, useAuth } from '../state/AuthProvider';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

function BuyerRoleHarness() {
  const { signInAsDemoUser } = useAuth();
  return (
    <button type="button" onClick={() => signInAsDemoUser('user-buyer-1')}>
      Switch to Buyer
    </button>
  );
}

function FarmerRoleHarness() {
  const { signInAsDemoUser } = useAuth();
  return (
    <button type="button" onClick={() => signInAsDemoUser('user-farmer-samuel')}>
      Switch to Farmer
    </button>
  );
}

describe('LocalVoicePage', () => {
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

  it('answers questions using grounded offline references with veterinary disclaimer and saves offline packs', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <FarmProvider>
          <LocalVoicePage />
        </FarmProvider>
      </FluentProvider>,
    );

    fireEvent.change(
      screen.getByPlaceholderText(/How should I manage brooder temperature/i),
      { target: { value: 'How do I check brooder heat and aloe kigaji?' } },
    );
    const submitButtons = screen.getAllByRole('button', { name: /Ask LocalVoice/i });
    const submitBtn = submitButtons.find((btn) => btn.getAttribute('type') === 'submit')!;
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Offline Grounded Retrieval/i)).toBeInTheDocument();
      expect(screen.getByText(/no fabricated AI response/i)).toBeInTheDocument();
      expect(screen.getByText(/Aloe vera \/ Kigaji/i)).toBeInTheDocument();
    });

    // Switch to Offline educational library and save an offline pack
    fireEvent.click(screen.getByRole('tab', { name: /Offline educational library/i }));
    const saveButtons = await screen.findAllByRole('button', { name: /Save for offline use/i });
    expect(saveButtons.length).toBeGreaterThan(0);
    fireEvent.click(saveButtons[0]!);

    await waitFor(() => {
      expect(screen.getAllByText('Saved offline').length).toBeGreaterThanOrEqual(2);
    });
  }, 15000);

  it('switches language tiles, persists conversation history, explains uploaded media, and escalates to Herbal Team', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <FarmProvider>
          <LocalVoicePage />
        </FarmProvider>
      </FluentProvider>,
    );

    // Switch to Luganda via prominent language tile
    const lugandaTile = screen.getByRole('button', { name: /Luganda/i });
    fireEvent.click(lugandaTile);

    await waitFor(() => {
      expect(lugandaTile).toHaveAttribute('aria-pressed', 'true');
    });

    // Toggle Text / Voice mode dock
    fireEvent.click(screen.getByRole('tab', { name: /^Voice$/i }));
    expect(screen.getByRole('button', { name: /Start Voice Dictation/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /^Text$/i }));

    // Attach a poultry video file for visual explanation
    const videoFile = new File(['mock-video-bytes'], 'coop-check.mp4', { type: 'video/mp4' });
    const visionSpy = vi.spyOn(browserVision, 'runBrowserVisionInference').mockResolvedValue({
      available: true,
      modelVersion: 'browser-tfjs-coco-ssd-v2',
      detectedCount: 14,
      uncertainDetections: 1,
      averageConfidence: 0.87,
      uniqueTrackedIdsCount: 14,
      duplicatePreventedCount: 2,
      processingMs: 42,
      sampleFrames: [],
      statusMessage: 'Inspecting uploaded flock frames locally.',
    });
    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = () => 'blob:mock-video';
    URL.revokeObjectURL = () => {};

    try {
      const fileInput = screen.getByLabelText(/Upload poultry photo or video/i);
      fireEvent.change(fileInput, { target: { files: [videoFile] } });

      await waitFor(() => {
        expect(screen.getByText(/coop-check\.mp4/i)).toBeInTheDocument();
      });

      const textarea = screen.getByLabelText(/Ask LocalVoice question/i);
      fireEvent.change(textarea, {
        target: { value: 'Enkoko zirina omusujja n’okukolola' },
      });

      const form = textarea.closest('form')!;
      fireEvent.submit(form);

      await waitFor(() => {
        expect(screen.getByText(/Attached video: coop-check\.mp4/i)).toBeInTheDocument();
        expect(screen.getByText(/erabye enkoko ~14/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Escalate to Herbal Team/i })).toBeInTheDocument();
      });

      // Verify conversation history persisted to localStorage
      const savedHistory = memoryStorage.get('flockora-localvoice-history-v1');
      expect(savedHistory).toBeTruthy();
      expect(savedHistory).toContain('coop-check.mp4');

      // Escalate question to Herbal Team
      fireEvent.click(screen.getByRole('button', { name: /Escalate to Herbal Team/i }));
      await waitFor(() => {
        expect(screen.getByText(/Escalated to Herbal Team/i)).toBeInTheDocument();
      });
    } finally {
      visionSpy.mockRestore();
      URL.createObjectURL = originalCreateObjectUrl;
      URL.revokeObjectURL = originalRevokeObjectUrl;
    }
  }, 15000);

  it('protects private farm records by hiding farm stats for non-farm roles while showing authorized context to farmers', async () => {
    render(
      <FluentProvider theme={lightTheme}>
        <AuthProvider>
          <FarmProvider>
            <FarmerRoleHarness />
            <BuyerRoleHarness />
            <LocalVoicePage />
          </FarmProvider>
        </AuthProvider>
      </FluentProvider>,
    );

    // Farmer role sees authorized farm context
    fireEvent.click(screen.getByRole('button', { name: /Switch to Farmer/i }));
    await waitFor(() => {
      expect(screen.getByText(/Authorized Farm Context:/i)).toBeInTheDocument();
    });

    // Buyer role does not have view:farm_records permission
    fireEvent.click(screen.getByRole('button', { name: /Switch to Buyer/i }));
    await waitFor(() => {
      expect(screen.getByText(/Farm Privacy Shield Active/i)).toBeInTheDocument();
      expect(screen.queryByText(/Authorized Farm Context:/i)).not.toBeInTheDocument();
    });
  }, 15000);
});
