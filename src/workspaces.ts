import type { Market } from './models.ts';
import type { DemoState } from './service.ts';

export const businesses = ['home', 'wash', 'ev'] as const;
export type Business = (typeof businesses)[number];
export type Unit = Business | `unit-${string}`;
export function isUnit(id: string): id is Unit {
  return isBusiness(id) || /^unit-[a-z0-9-]+$/.test(id);
}
export interface Preferences {
  enabled: Unit[];
  primary: Unit;
}
export type Equipment = 'water' | 'ice' | 'wash' | 'coffee' | 'detergent' | 'ev' | 'powerMeter' | 'waterMeter';
export interface Inquiry {
  routing?: import('./sales-agent.ts').Routing;
  machines?: import('./setup-plan.ts').PlanLine[];
  id: string;
  type: 'order' | 'consult';
  product: Equipment | Business | import('./portfolio.ts').Template;
  quantity: number;
  note: string;
  day: string;
  closed: boolean;
}
export type BusinessState = {
  registers?: Partial<Record<Market, import('./portfolio.ts').Register>>;
  workspaces?: Partial<Record<Market, Preferences>>;
  inquiries?: Partial<Record<Market, Inquiry[]>>;
};

export function isBusiness(key: string): key is Business {
  return businesses.some((id) => id === key);
}
export function preferences(state: DemoState, market = state.market): Preferences {
  const saved = state.workspaces?.[market];
  const initial: Business[] = ['home'];
  if (!saved || !Array.isArray(saved.enabled)) return { primary: 'home', enabled: initial };
  const enabled = [...new Set(saved.enabled.filter(isUnit))];
  if (!enabled.length) return { primary: 'home', enabled: initial };
  return { enabled, primary: enabled.includes(saved.primary) ? saved.primary : enabled[0] };
}

export function configure(state: DemoState, id: Unit, action: 'activate' | 'primary' | 'disable'): DemoState {
  const { enabled, primary } = preferences(state);
  if (action === 'disable' && (id === primary || !enabled.includes(id))) return state;
  if (action === 'primary' && !enabled.includes(id)) return state;
  const next: Preferences = {
    enabled: action === 'disable' ? enabled.filter((item) => item !== id) : [...new Set([...enabled, id])],
    primary: action === 'primary' ? id : primary,
  };
  return { ...state, workspaces: { ...state.workspaces, [state.market]: next } };
}

const shared = ['language', 'preferences', 'security', 'scenario', 'help', 'terms', 'business-info'];
export function resolveRoute(path: string, prefs: Preferences) {
  const target = path || prefs.primary;
  const [root] = target.split(/[/?]/);
  // Retired bookmarks must never enter setup, even with legacy workspace preferences.
  if (root === 'property' || root === 'estate') return prefs.primary;
  if (root === 'store') {
    const parts = target.split('?')[0].split('/');
    return parts.includes('property') || ['opportunities', 'analysis'].includes(parts[1]) ? 'store' : target;
  }

  if (root === 'overview') return prefs.enabled.length > 1 || target.includes('/') ? target : prefs.primary;
  if (root.startsWith('unit-')) return isUnit(root) && prefs.enabled.includes(root) ? target : 'store/manage';
  if (isBusiness(root)) return prefs.enabled.includes(root) ? target : 'store/' + root;
  if (prefs.enabled.includes('home') || shared.includes(root)) return target;
  if (['profile','sales-agent','prepaid','wallet','payouts'].includes(root)) return prefs.primary + '/' + target;
  return prefs.primary;
}

export function scopedPath(destination: string, workspace: string) {
  if (destination.startsWith('/')) return destination.slice(1);
  const [root] = destination.split(/[/?]/);
  if (root === 'store' || root === 'overview') return destination;
  if (workspace === 'wash' || workspace === 'ev' || workspace.startsWith('unit-') || workspace === 'overview') {
    return destination === 'home' ? workspace : workspace + '/' + destination;
  }
  return destination;
}
