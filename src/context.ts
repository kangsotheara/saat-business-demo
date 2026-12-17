import { createContext, useContext } from 'react';
import type { OperationTime } from './operation-schedule';
import type { Lang, Order, Ticket } from './models';
import type { PreviewData } from './developer-preview';
import type { fleetSummary } from './fleet';
import type { DemoState } from './service';

export type ScreenNavigation = { replace?: boolean; controls?: Record<string, unknown> };

export interface AppContext {
  state: DemoState;
  logout: (recover?:boolean)=>void;
  lang: Lang;
  t: (key: string) => string;
  set: (updater: (state: DemoState) => DemoState) => void;
  data: PreviewData;
  all: PreviewData;
  area:import('./portfolio').Area;
  site:string;
  fleet: ReturnType<typeof fleetSummary>;
  sampleOrders: Order[];
  sampleTickets: readonly Ticket[];
  today: string;
  operationTime: OperationTime;
  toast: (message: string) => void;
  go: (route: string, options?: ScreenNavigation) => void;
}
export const Context = createContext<AppContext | null>(null);
export function useApp(): AppContext {
  const app = useContext(Context);
  if (!app) throw new Error('SAAT Business context missing');
  return app;
}
