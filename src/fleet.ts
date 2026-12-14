import { cupsRemaining, lockerSettings, type VendingActivity } from './coffee-noodle.ts';
import { detergentChannels, detergentTank } from './detergent.ts';
import { canManageMachine } from './machine-access.ts';
import { filterDueStatus } from './machine-sales.ts';
import { isServiceClosed } from './service-workflow.ts';
import type { Machine, Ticket, Transaction } from './models.ts';

export interface FleetIssue {
  reason: string;
  due?: string;
  category?: 'filterIssue' | 'connectivity';
  supply?: string;
  ticket?: Ticket;
}

export function machineIssue(machine: Machine, vending: VendingActivity, today: string): FleetIssue | undefined {
  if (machine.status === 'offline') return { reason: 'offlineAlert', category: 'connectivity' };
  if (machine.kind === 'coffee' && (machine.measure?.code === 'cups' || vending.cupCounts[machine.id] !== undefined) &&
    cupsRemaining(vending, machine) === 0) return { reason: 'cupsEmpty' };
  if (machine.kind === 'detergent' && detergentChannels.some(channel => detergentTank(machine, channel) === 'empty'))
    return { reason: 'detergentTankEmpty', supply: 'detergent' };
  const channels = vending.channelInventory?.[machine.id];
  if (channels && Object.values(channels).some(channel => channel?.product && !channel.stock)) return { reason: 'restock' };
  if (machine.kind === 'noodle') {
    const { slots } = lockerSettings(vending, machine);
    if (slots.some(slot => slot?.menuId && !slot.stocked)) return { reason: 'restock' };
  }
  const due = (machine.water ?? machine.ice)?.filters.map(stage => stage.due).filter(Boolean).sort()[0];
  if (due && filterDueStatus(due, today) !== 'filterNext')
    return { reason: filterDueStatus(due, today), category: 'filterIssue', due, supply: machine.water ? 'filter' : undefined };
  if (machine.attention) return { reason: 'machineErrorAlert' };
}

// Keep hardware flags independent of the owner queue. No synthetic tickets for a second symptom.
export function fleetSummary(machines: Machine[], tickets: Ticket[], vending: VendingActivity, rows: Transaction[], today: string) {
  const issues = new Map<string, FleetIssue>();
  const byId = new Map(machines.map(machine => [machine.id, machine]));
  const sales = new Map<string, { gross: number; count: number }>();
  const active = tickets.filter(ticket => {
    if (isServiceClosed(ticket)) return false;
    if (!ticket.machineId) return true;
    const machine = byId.get(ticket.machineId);
    return machine && canManageMachine(machine);
  });
  const requests = new Map(active.slice().reverse().map(ticket => [ticket.machineId, ticket]));
  for (const machine of machines) {
    const issue = machineIssue(machine, vending, today);
    const ticket = requests.get(machine.id);
    if (issue || ticket) issues.set(machine.id, { reason: 'openWork', ...issue, ticket });
  }
  for (const row of rows) {
    if (row.day !== today || byId.get(row.machineId)?.currency !== row.currency) continue;
    const metric = sales.get(row.machineId) ?? { gross: 0, count: 0 };
    metric.gross += row.gross;
    metric.count++;
    sales.set(row.machineId, metric);
  }
  return { sales, issues, active };
}

// The current business, location, access rules and owner filters already scope these machines.
// Keep the incoming order within each group, including the Needs attention priority.
export function machineCategory(machine: Machine) {
  return machine.device ?? machine.kind;
}

export type MachineCategory = ReturnType<typeof machineCategory>;

export function groupMachines(machines: readonly Machine[], issues: Pick<ReadonlyMap<string, unknown>, 'has'>) {
  const groups = new Map<MachineCategory, {
    category: MachineCategory;
    machines: Machine[];
    online: number;
    attention: number;
  }>();
  for (const machine of machines) {
    const category = machineCategory(machine);
    let group = groups.get(category);
    if (!group) {
      group = { category, machines: [], online: 0, attention: 0 };
      groups.set(category, group);
    }
    group.machines.push(machine);
    if (machine.status === 'online') group.online++;
    if (issues.has(machine.id)) group.attention++;
  }
  return Array.from(groups.values());
}
