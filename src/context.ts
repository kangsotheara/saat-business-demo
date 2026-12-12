import { createContext, useContext } from 'react';
import type { OperationTime } from './operation-schedule';
import type { Lang, Ticket } from './models';
import type { PreviewData } from './developer-preview';
import type { DemoState } from './service';

export interface AppContext {
  state: DemoState;
  lang: Lang;
  t: (key: string) => string;
  set: (updater: (state: DemoState) => DemoState) => void;
  data: PreviewData;
  sampleTickets: readonly Ticket[];
  today: string;
  operationTime: OperationTime;
  toast: (message: string) => void;
  go: (route: string, options?: { replace?: boolean }) => void;
}
export const Context = createContext<AppContext | null>(null);
export function useApp(): AppContext {
  const app = useContext(Context);
  if (!app) throw new Error('SAAT Business context missing');
  return app;
}
