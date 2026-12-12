/// <reference types="vite/client" />

declare global {
  interface Window {
    __SAAT_INLINE_ASSETS__?: Record<string, string>;
  }
}

export function asset(path: string): string {
  return window.__SAAT_INLINE_ASSETS__?.[path] ?? import.meta.env.BASE_URL + path.replace(/^\//, '');
}
