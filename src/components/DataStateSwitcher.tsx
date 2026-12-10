import { Button, Card, Text } from '@fluentui/react-components';
import { DatabaseRegular } from '@fluentui/react-icons';
import { writePreviewState, type PreviewDataState } from '../api/previewState';
import { usePreviewState } from '../hooks/usePreviewState';

const states: PreviewDataState[] = ['data', 'loading', 'empty', 'error'];

export function DataStateSwitcher() {
  const selected = usePreviewState();
  if (!import.meta.env.DEV) return null;
  return (
    <Card className="state-switcher" aria-label="Development data state">
      <div className="state-switcher__label"><DatabaseRegular /><Text weight="semibold">View state</Text></div>
      <div className="state-switcher__buttons">
        {states.map((state) => (
          <Button
            key={state}
            size="small"
            appearance={selected === state ? 'primary' : 'subtle'}
            aria-pressed={selected === state}
            onClick={() => {
              writePreviewState(state);
            }}
          >
            {state}
          </Button>
        ))}
      </div>
    </Card>
  );
}
