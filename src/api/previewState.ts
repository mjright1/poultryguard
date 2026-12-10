export type PreviewDataState = 'data' | 'loading' | 'empty' | 'error';

const STORAGE_KEY = 'previewState';
const validStates: PreviewDataState[] = ['data', 'loading', 'empty', 'error'];

export function readPreviewState(): PreviewDataState {
  const queryValue = new URLSearchParams(window.location.search).get('previewState');
  const queryState = validStates.find((state) => state === queryValue);
  if (queryState) return queryState;
  const storedValue = window.localStorage.getItem(STORAGE_KEY);
  const savedState = validStates.find((state) => state === storedValue);
  if (savedState) return savedState;
  return 'data';
}

export function writePreviewState(state: PreviewDataState): void {
  window.localStorage.setItem(STORAGE_KEY, state);
  const url = new URL(window.location.href);
  url.searchParams.set('previewState', state);
  window.history.replaceState({}, '', url);
  window.dispatchEvent(new CustomEvent('poultryguard-preview-state', { detail: state }));
}
