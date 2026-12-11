import { FluentProvider } from '@fluentui/react-components';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { LocalVoicePage } from './LocalVoicePage';
import { FarmProvider } from '../state/FarmProvider';
import { lightTheme } from '../theme';

const memoryStorage = new Map<string, string>();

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
});
