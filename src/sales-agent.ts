import type { Market } from './models.ts';
import type { DemoState } from './service.ts';
import type { Inquiry } from './workspaces.ts';

export type Appointment = {
  ownerId: string;
  market: Market;
  requestedAt: number;
  agentId?: string;
};

export type Routing = {
  ownerId: string;
  agentId?: string;
  reviewed?: boolean;
};

type Channel = 'Facebook' | 'Telegram' | 'Zalo' | 'WhatsApp';
export type Social = { network: Channel; value: string; phone?: string; handle: string };
export type Agent = {
  id: string;
  name: string;
  photo: number;
  phones: [string, string?, string?];
  address: string;
  social: Social[];
};

// Demo contacts have intentionally fictional numbers. Production supplies verified business handles.
function roster(market: Market, names: string[], address: string, prefix: string, offset: number): Agent[] {
  return names.map((name, i) => {
    const suffix = String(i + 1);
    const phone = prefix + '0' + suffix;
    const handle = 'saat_demo_' + market.toLowerCase() + '_0' + suffix;
    const network = market === 'KH' ? 'Telegram' : market === 'VN' ? 'Zalo' : 'WhatsApp';
    const social: Social[] = [{ network, value: '@' + handle, handle, phone }];
    if (market === 'KH') social.push({ network: 'Facebook', value: name, handle });
    return {
      id: market.toLowerCase() + '-sales-' + i,
      name,
      photo: offset + i,
      address,
      social,
      phones: [phone, prefix + '1' + suffix, prefix + '2' + suffix],
    };
  });
}
const agents: Record<Market, Agent[]> = {
  KH: roster(
    'KH',
    ['Sreyneang Lim', 'Vicheka Sok'],
    'SAAT Demo Center, Street 00, Toul Kork, Phnom Penh',
    '+855 00 000 ',
    0,
  ),
  VN: roster(
    'VN',
    ['Minh Anh Nguyễn', 'Quang Lê'],
    'SAAT Demo Center, 00 Đường Mẫu, TP. Hồ Chí Minh',
    '+84 00 000 00',
    2,
  ),
  LA: roster(
    'LA',
    ['Mali Phomma', 'Kham Souvan'],
    'SAAT Demo Center, 00 Sample Road, Vientiane',
    '+856 20 0000 00',
    4,
  ),
};

// These services resolve contacts differently. Build URLs only on fixed platform hosts.
export function contactUrl(s: Social) {
  const handle = s.handle.replace(/^@/, '');
  if (s.network === 'Telegram' || s.network === 'Facebook') {
    if (!/^[a-zA-Z0-9_.]+$/.test(handle) || handle === '.' || handle === '..') return;
    return (s.network === 'Telegram' ? 'https://t.me/' : 'https://www.facebook.com/') + handle;
  }
  const digits = s.phone?.replace(/[^0-9]/g, '');
  if (!digits || !/^[1-9]\d{6,14}$/.test(digits)) return;
  return (s.network === 'Zalo' ? 'https://zalo.me/' : 'https://wa.me/') + digits;
}
export const appointmentDelay = 4000;
export function appointment(state: DemoState) {
  return state.salesAppointments?.find(
    (item) => item.ownerId === state.salesOwnerId && item.market === state.market,
  );
}

export function personalAgent(state: DemoState) {
  const id = appointment(state)?.agentId;
  return agents[state.market].find((a) => a.id === id);
}

// Only the demo service assigns an agent. A production server must resolve the signed-in
// owner and active market, enforce one appointment and deliver queued requests atomically.
export function requestAgent(state: DemoState, now: number): DemoState {
  if (appointment(state)) return state;
  const pending = { ownerId: state.salesOwnerId, market: state.market, requestedAt: now };
  return { ...state, salesAppointments: [...(state.salesAppointments ?? []), pending] };
}

export function finishAppointment(state: DemoState, now: number): DemoState {
  const pending = appointment(state);
  if (!pending || pending.agentId || now < pending.requestedAt + appointmentDelay) return state;
  const pool = agents[state.market];
  const index = Array.from(pending.ownerId).reduce((sum, char) => sum + char.charCodeAt(0), 0) % pool.length;
  const agentId = pool[index].id;
  const items = state.inquiries?.[state.market] ?? [];
  return {
    ...state,
    salesAppointments: state.salesAppointments!.map((item) => (item === pending ? { ...item, agentId } : item)),
    inquiries: {
      ...state.inquiries,
      [state.market]: items.map((item) => {
        const route = item.routing;
        if (item.closed || item.type !== 'consult' || !route || route.ownerId !== pending.ownerId || route.agentId)
          return item;
        return { ...item, routing: { ...route, agentId } };
      }),
    },
  };
}

export function consultationsForOwner(state: DemoState) {
  return (state.inquiries?.[state.market] ?? []).filter(
    (req) => !req.routing || req.routing.ownerId === state.salesOwnerId,
  );
}

export function sendConsultation(state: DemoState, request: Inquiry, now: number): DemoState {
  const market = state.market;
  const items = state.inquiries?.[market] ?? [];
  if (request.type !== 'consult' || request.closed || items.some((item) => item.id === request.id)) return state;
  const ready = requestAgent(state, now);
  const routing: Routing = { ownerId: state.salesOwnerId, agentId: personalAgent(ready)?.id };
  return { ...ready, inquiries: { ...ready.inquiries, [market]: [{ ...request, routing }, ...items] } };
}

export function agentInbox(state: DemoState) {
  const agent = personalAgent(state);
  if (!agent) return [];
  return consultationsForOwner(state).filter(
    (item) => item.type === 'consult' && !item.closed && item.routing?.agentId === agent.id,
  );
}

export function reviewConsultation(state: DemoState, id: string): DemoState {
  const target = agentInbox(state).find((r) => r.id === id);
  if (!target?.routing || target.routing.reviewed) return state;
  const reviewed = { ...target, routing: { ...target.routing, reviewed: true } };
  return {
    ...state,
    inquiries: {
      ...state.inquiries,
      [state.market]: state.inquiries![state.market]!.map((r) => (r === target ? reviewed : r)),
    },
  };
}
