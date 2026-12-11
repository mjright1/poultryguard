import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type PropsWithChildren } from 'react';
import { api } from '../api';
import type { FarmState, ThemePreference } from '../api/types';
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

  useEffect(() => {
    api.saveState(state);
    void persistQueueToIndexedDb(state.syncQueue);
    window.localStorage.setItem('app-theme', state.settings.theme);
  }, [state]);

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
