import { createContext, useContext, useEffect, useMemo, useReducer, useRef, type Dispatch, type PropsWithChildren } from 'react';
import { api } from '../api';
import { fetchCloudFarmEnvelope, getStoredCloudToken, pushCloudFarmEnvelope } from '../api/cloudAuthClient';
import type { FarmState, ThemePreference } from '../api/types';
import { useOptionalAuth } from './AuthProvider';
import { farmReducer, type FarmAction } from './farmReducer';
import { persistQueueToIndexedDb } from '../offline/syncEngine';

interface FarmContextValue {
  state: FarmState;
  dispatch: Dispatch<FarmAction>;
  setTheme: (theme: ThemePreference) => void;
}

const FarmContext = createContext<FarmContextValue | null>(null);

function loadInitialState(): FarmState {
  const state = api.loadState();
  const savedTheme = window.localStorage.getItem('app-theme');
  if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
    return { ...state, settings: { ...state.settings, theme: savedTheme } };
  }
  return state;
}

export function FarmProvider({ children }: PropsWithChildren) {
  const [state, dispatch] = useReducer(farmReducer, undefined, loadInitialState);
  const auth = useOptionalAuth();
  const hydratedRef = useRef<string | null>(null);
  const skipNextPushRef = useRef(false);

  useEffect(() => {
    api.saveState(state);
    void persistQueueToIndexedDb(state.syncQueue);
    window.localStorage.setItem('app-theme', state.settings.theme);
  }, [state]);

  // Pull shared cloud workspace state when signed in with a verified token
  useEffect(() => {
    const userId = auth?.actor?.userId ?? null;
    const token = getStoredCloudToken();
    if (!userId || !token || hydratedRef.current === `${userId}:${token.slice(0, 16)}`) return;
    hydratedRef.current = `${userId}:${token.slice(0, 16)}`;

    let cancelled = false;
    void fetchCloudFarmEnvelope(token).then((res) => {
      if (cancelled || !res.reachable || !res.data?.ok) return;
      const envelopeState = res.data.envelope?.state as Partial<FarmState> | undefined;
      if (envelopeState && typeof envelopeState === 'object') {
        skipNextPushRef.current = true;
        dispatch({ type: 'hydrate-cloud-state', snapshot: envelopeState });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [auth?.actor?.userId]);

  // Push authenticated workspace changes so records created on one gadget sync to others
  useEffect(() => {
    if (!auth?.actor?.userId || state.settings.offlineMode) return;
    const token = getStoredCloudToken();
    if (!token) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    const timer = setTimeout(() => {
      const { settings: _set, ...syncable } = state;
      void pushCloudFarmEnvelope(syncable, token);
    }, 900);
    return () => clearTimeout(timer);
  }, [state, auth?.actor?.userId]);

  const value = useMemo<FarmContextValue>(() => ({
    state,
    dispatch,
    setTheme: (theme) => dispatch({ type: 'update-settings', settings: { theme } }),
  }), [state]);

  return <FarmContext.Provider value={value}>{children}</FarmContext.Provider>;
}

export function useFarm(): FarmContextValue {
  const value = useContext(FarmContext);
  if (!value) throw new Error('useFarm must be used within FarmProvider');
  return value;
}
