import type { Kind, ServiceUpdate, Ticket } from './models.ts';

const commonCategories = ['routine', 'connectivity', 'mechanical', 'servicePayment', 'otherIssue'];
const productCategories: Record<Kind, string[]> = {
  water: ['filterIssue', 'serviceNoWater', 'serviceLeak'],
  ice: ['filterIssue', 'serviceNoIce', 'serviceTemperature'],
  ev: ['serviceEvConnector', 'serviceEvCharging'],
  coffee: ['serviceDispense', 'serviceGrinder'],
  detergent: ['serviceDispense', 'serviceLeak'],
  snack: ['serviceProductJam', 'serviceDispense'],
  condom: ['serviceProductJam', 'serviceDispense'],
  mini: ['serviceProductJam', 'serviceDispense'],
  noodle: ['serviceProductJam', 'serviceDispense'],
  wash: ['serviceWashCycle', 'serviceLeak'],
  protein: [], wallMount: [], helmet: [], shoe: [],
  other: ['serviceDispense'],
};

export function serviceCategories(kind?: Kind) {
  return kind ? [...productCategories[kind], ...commonCategories]
    : ['serviceBusinessAccount', 'serviceBusinessLocation', 'serviceBusinessReports', 'servicePayment', 'otherIssue'];
}

export const serviceCategoryLabel = (category: string) => category === 'filter' ? 'filterIssue' : category;
export const demoTechnicians = ['Dara (demo)', 'Sophea (demo)'] as const;

export const isServiceClosed = (ticket: Ticket) => ticket.status === 'completed' || ticket.status === 'cancelled';

export function serviceUpdates(ticket: Ticket): ServiceUpdate[] {
  if (ticket.updates?.length) return ticket.updates;
  const initial = { status: 'pending', actor: 'owner', at: ticket.day } as const;
  return ticket.status === 'pending' ? [initial] : [initial, { status: ticket.status }];
}

type OwnerAction =
  | { actor: 'owner'; type: 'cancel'; reason?: string }
  | { actor: 'owner'; type: 'reply'; text: string };
type PlatformAction =
  | { actor: 'platform'; type: 'accept' | 'online' }
  | { actor: 'platform'; type: 'assign'; technician: string }
  | { actor: 'platform'; type: 'cancel'; reason?: string }
  | { actor: 'platform'; type: 'complete' | 'reply'; text: string };
type TechnicianAction =
  | { actor: 'technician'; type: 'start'; technician: string }
  | { actor: 'technician'; type: 'complete'; technician: string; text: string };
export type ServiceAction = OwnerAction | PlatformAction | TechnicianAction;

export function updateServiceTicket(ticket: Ticket, action: ServiceAction, at: string): Ticket | undefined {
  const { status } = ticket;
  if (isServiceClosed(ticket)) return;
  if (action.actor === 'technician' && (!ticket.technician || ticket.technician !== action.technician)) return;

  function advance(next: Ticket['status'], changes: Partial<Ticket> = {}, note?: string): Ticket {
    return { ...ticket, ...changes, status: next,
      updates: [...serviceUpdates(ticket), { status: next, at, actor: action.actor, ...(note ? { note } : {}) }] };
  }

  switch (action.type) {
    case 'cancel':
      return status === 'pending' ? advance('cancelled', {}, action.reason?.trim().slice(0, 600)) : undefined;
    case 'accept':
      return status === 'pending' ? advance('accepted') : undefined;
    case 'online':
      return status === 'accepted' ? advance('remote') : undefined;
    case 'assign':
      return (status === 'accepted' || status === 'remote') &&
        demoTechnicians.some(name => name === action.technician)
        ? advance('assigned', { technician: action.technician }) : undefined;
    case 'start':
      return status === 'assigned' ? advance('repair') : undefined;
    case 'reply': {
      const text = action.text.trim();
      if (status !== 'remote' || !text || text.length > 1200) return;
      return { ...ticket, messages: [...(ticket.messages ?? []), { actor: action.actor, text, at }] };
    }
    case 'complete': {
      const summary = action.text.trim();
      if (!summary || summary.length > 1600) return;
      if (action.actor === 'platform' && status === 'remote') {
        return advance('completed', { report: { summary, at, channel: 'remote' } });
      }
      if (action.actor === 'technician' && status === 'repair') {
        return advance('completed', { report: { summary, at, channel: 'onsite', author: action.technician } });
      }
    }
  }
}

export function mergeServiceTickets(saved: readonly Ticket[], samples: readonly Ticket[]) {
  const savedIds = new Set(saved.map(ticket => ticket.id));
  return [...saved, ...samples.filter(ticket => !savedIds.has(ticket.id))];
}
