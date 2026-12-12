import type { Machine, MachineDelegatedRole, Market, Transaction } from './models.ts';
import { demoUsers } from './demo-users.ts';

export interface MachineTeam {
  managerId?: string;
  viewerIds: string[];
}

export type MachineTeamsByMarket = Partial<Record<Market, Partial<Record<string, MachineTeam>>>>;

export const emptyMachineTeam: MachineTeam = { viewerIds: [] };

export function machineRole(machine: Machine) {
  return machine.delegatedRole ?? 'owner';
}

export function ownsMachine(machine: Machine) {
  return machineRole(machine) === 'owner';
}

export function canManageMachine(machine: Machine) {
  const role = machineRole(machine);
  return role === 'owner' || role === 'manager';
}

export function ownerTransactions(rows: readonly Transaction[], machines: readonly Machine[]) {
  const owned = new Set(machines.filter(ownsMachine).map(machine => machine.id));
  return rows.filter(row => owned.has(row.machineId));
}

type TeamChange =
  | { type: 'grant'; role: MachineDelegatedRole; userId: string; currentManagerId?: string }
  | { type: 'revoke'; role: MachineDelegatedRole; userId: string };

export function updateMachineTeam(teams: MachineTeamsByMarket, market: Market, machine: Machine, change: TeamChange) {
  if (!ownsMachine(machine)) return teams;
  const marketTeams = teams[market];
  const current = marketTeams?.[machine.id] ?? emptyMachineTeam;
  const { userId, role } = change;
  let next: MachineTeam;

  if (change.type === 'grant') {
    if (!demoUsers.some(user => user.id === userId) || current.managerId === userId || current.viewerIds.includes(userId)) return teams;
    if (role === 'manager' && current.managerId !== change.currentManagerId) return teams;
    next = role === 'manager' ? { ...current, managerId: userId } : { ...current, viewerIds: [...current.viewerIds, userId] };
  } else {
    if (role === 'manager' && current.managerId !== userId) return teams;
    if (role === 'viewer' && !current.viewerIds.includes(userId)) return teams;
    next = role === 'manager' ? { viewerIds: current.viewerIds } : { ...current, viewerIds: current.viewerIds.filter(id => id !== userId) };
  }

  return { ...teams, [market]: { ...marketTeams, [machine.id]: next } };
}

export function machineRouteAllowed(path: string, machines: readonly Machine[]) {
  const [name, id, subroute] = path.split('?')[0].split('/');
  if (name === 'team' && id) return machines.some(machine => machine.id === id && ownsMachine(machine));
  if (name === 'machine-settings' && subroute) return machines.some(machine => machine.id === id && ownsMachine(machine));
  if (['machine-settings', 'machine-cooling', 'machine-noodle'].includes(name)) {
    return machines.some(machine => machine.id === id && canManageMachine(machine));
  }
  if (name === 'service' && subroute && ['machine', 'new'].includes(id) && subroute !== 'business') {
    return machines.some(machine => machine.id === subroute && canManageMachine(machine));
  }
  return true;
}
