import type { Machine, Market, RevenueRecipient } from './models.ts';
import { markets } from './markets.ts';
import { getMachineGateway, type PaymentGatewaySettings } from './payment-gateways.ts';

import { demoUsers } from './demo-users.ts';
export { demoUsers as demoRevenueUsers, findDemoUser as findRevenueUser } from './demo-users.ts';

export const splitGateway = 'asia-weiluy';
export function revenueRecipientLimit(machine: Machine) {
  return Math.min(machine.share * 100, 2000);
}

export function usesSplitGateway(gateways: PaymentGatewaySettings, machineId: string) {
  return getMachineGateway(gateways, machineId) === splitGateway;
}

export function changeRevenueRecipients(machine: Machine, recipients: RevenueRecipient[], recipient: RevenueRecipient,
  market: Market, gateways: PaymentGatewaySettings) {
  if (!markets[market].revenueSplit) return { error: 'shareMarketUnavailable' } as const;
  const user = demoUsers.find(item => item.id === recipient.userId);
  if (!user || !Number.isInteger(recipient.basisPoints) || recipient.basisPoints < 0) return { error: 'invalidSplitPercent' } as const;
  const others = recipients.filter(item => item.userId !== recipient.userId);
  if (recipient.basisPoints === 0) return { recipients: others };
  if (!usesSplitGateway(gateways, machine.id)) return { error: 'splitOwnerNeedsAsia' } as const;
  if (!user.asiaWeiLuy) return { error: 'splitRecipientNeedsAsia' } as const;
  const assigned = others.reduce((sum, item) => sum + item.basisPoints, recipient.basisPoints);
  if (assigned > revenueRecipientLimit(machine)) return { error: 'splitOverLimit' } as const;
  return { recipients: [...others, recipient] };
}

export interface SplitNotice {
  machineId: string;
  owner: string;
  day: string;
  read?: boolean;
}
export type SplitNotices = Partial<Record<string, SplitNotice[]>>;

export function notifySplitRecipient(notices: SplitNotices, userId: string, notice: SplitNotice): SplitNotices {
  const current = notices[userId] ?? [];
  if (current.some(item => item.machineId === notice.machineId && item.day === notice.day)) return notices;
  return { ...notices, [userId]: [notice, ...current] };
}
