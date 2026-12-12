import { useLayoutEffect, useState, type SetStateAction } from 'react';

// Keep filters and pagination on this particular history entry. A new visit starts clean.
export function useScreenState<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => window.history.state?.controls?.[key] ?? initial);
  useLayoutEffect(() => {
    const { history } = window;
    history.replaceState({ ...history.state, controls: { ...history.state?.controls, [key]: value } }, '');
  }, [key, value]);
  return [value, (next: SetStateAction<T>) => set(next)] as const;
}
