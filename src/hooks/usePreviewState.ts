import { useEffect, useState } from 'react';
import { readPreviewState, type PreviewDataState } from '../api/previewState';

export function usePreviewState(): PreviewDataState {
  const [state, setState] = useState<PreviewDataState>(() => import.meta.env.DEV ? readPreviewState() : 'data');
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const update = (event: Event) => {
      if (event instanceof CustomEvent) {
        const detail: unknown = event.detail;
        if (detail === 'data' || detail === 'loading' || detail === 'empty' || detail === 'error') {
          setState(detail);
        }
      }
    };
    window.addEventListener('poultryguard-preview-state', update);
    return () => window.removeEventListener('poultryguard-preview-state', update);
  }, []);
  return state;
}
