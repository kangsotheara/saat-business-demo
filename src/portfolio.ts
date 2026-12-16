import type { Machine, Market, Transaction, Currency, Kind, BusinessLocation } from './models.ts';
import type { DemoState } from './service.ts';
import { configure, preferences, type Unit } from './workspaces.ts';
import type { PreviewData } from './developer-preview.ts';

export const kits = {
  wash: ['wash', 'dryer', 'detergent', 'water', 'coffee'],
  ev: ['ev', 'coffee', 'snack', 'water'],
  water: ['water', 'ice', 'detergent'],
  ice: ['ice', 'water'],
  cafe: ['coffee', 'noodle', 'snack', 'water'],
  car: ['bay', 'vacuum', 'water', 'detergent'],
  petrol: ['pump', 'coffee', 'ev', 'water'],
  parking: ['gate', 'ev', 'coffee'],
  custom: ['water', 'coffee', 'snack'],
} as const;
export type Template = keyof typeof kits;
export type Device = (typeof kits)[Template][number] | 'mini';
export const templates = Object.keys(kits) as Template[];
export const devices = [...new Set<Device>(templates.flatMap((key) => [...kits[key]] as Device[]).concat('mini'))];
export type Area = Unit | 'overview';
type Placement = { unit: Unit; site: string | null };
type Move = Placement & { until: string };
export type BusinessInfo = { name: string; template: Template; sites: string[] };
type Extra = { id: string; device: Device; unit: Unit; site: string | null; sample: boolean; installed: string };
export type Expense = Placement & { day: string; amount: number; currency: Currency; note: string };
export interface Register {
  units: Partial<Record<Unit, BusinessInfo>>;
  added: Extra[];
  moves: Record<string, Move[]>;
  assigned: Record<string, Unit>;
  filters: Partial<Record<Area, string>>;
  expenses: Expense[];
}
export const blank = (): Register => ({
  units: {},
  added: [],
  moves: {},
  assigned: {},
  filters: {},
  expenses: [],
});
export function register(s: DemoState) {
  return s.registers?.[s.market] ?? blank();
}
export function edit(s: DemoState, update: (copy: Register) => void) {
  const copy = structuredClone(register(s));
  update(copy);
  return { ...s, registers: { ...s.registers, [s.market]: copy } };
}
export function templateFor(r: Register, id: Area): Template | undefined {
  if (id === 'overview') return;
  return r.units[id]?.template ?? (id === 'wash' || id === 'ev' ? id : undefined);
}
export function pathFor(id: Area, dest = 'home') {
  return id === 'home' ? dest : id + (dest === 'home' ? '' : '/' + dest);
}
export function businessFor(r: Register, m: Machine): Unit {
  return r.assigned[m.id] ?? r.added.find((a) => a.id === m.id)?.unit ?? 'home';
}
export function locationRecord(id: string, name: string, address = ''): BusinessLocation {
  return { id, name, km: name, address: [address, address, address, address] };
}
export function addBranch(s: DemoState, unit: Unit, site: BusinessLocation, fresh: boolean) {
  const changed = edit(s, (r) => {
    const info = (r.units[unit] ??= {
      name: '',
      template: unit === 'wash' || unit === 'ev' ? unit : 'custom',
      sites: [],
    });
    if (!info.sites.includes(site.id)) info.sites.push(site.id);
    r.filters[unit] = site.id;
  });
  return fresh ? { ...changed, customLocations: [...s.customLocations, site] } : changed;
}
export function launch(
  s: DemoState,
  unit: Unit,
  template: Template,
  name: string,
  site: BusinessLocation,
  sample: boolean,
  fresh: boolean,
  day: string,
) {
  const next = configure(s, unit, 'activate');
  const started = edit(next, (r) => {
    r.units[unit] = { name, template, sites: [site.id] };
    if (sample) {
      const items: Device[] = [...kits[template]];
      if (template === 'wash') items.splice(1, 0, 'wash', 'dryer');
      if (template === 'ev') items.unshift('ev');
      items.forEach((device, i) =>
        r.added.push({
          id: 'S' + unit.slice(-6).toUpperCase() + '-' + (101 + i),
          device,
          site: site.id,
          unit,
          sample: true,
          installed: day,
        }),
      );
    }
  });
  return addBranch(started, unit, site, fresh);
}
export function connect(s: DemoState, device: Device, id: string, unit: Unit, site: string, day: string) {
  if (register(s).added.some((a) => a.id === id) || !preferences(s).enabled.includes(unit)) return s;
  return edit(s, (r) => {
    r.added.push({ id, device, unit, site, installed: day, sample: false });
    r.filters[unit] = site;
  });
}
export function transfer(s: DemoState, m: Machine, unit: Unit, site: string | null, until: string) {
  const origin = businessFor(register(s), m);
  if (m.delegatedRole || !preferences(s).enabled.includes(unit) || (unit === origin && m.location === site))
    return s;
  const changed = edit(s, (r) => {
    (r.moves[m.id] ??= []).push({ unit: origin, site: m.location, until });
    r.assigned[m.id] = unit;
    if (site) r.filters[unit] = site;
    else delete r.filters[unit];
  });
  return { ...changed, machineLocations: { ...s.machineLocations, [m.id]: site } };
}
export function kindFor(d: Device): Kind {
  return d === 'dryer' ? 'wash' : d === 'bay' || d === 'pump' || d === 'gate' || d === 'vacuum' ? 'other' : d;
}
export function expandFleet(s: DemoState, machines: Machine[], transactions: Transaction[], today: string) {
  const added = register(s).added;
  const fleet = [...machines],
    rows = [...transactions];
  for (const item of added) {
    const kind = kindFor(item.device);
    const source =
      machines.find((m) => m.kind === kind && !m.delegatedRole) ?? machines.find((m) => m.kind === 'other');
    if (!source) continue;
    const id = item.id;
    const name =
      (
        {
          dryer: 'Dryer',
          bay: 'Car wash bay',
          vacuum: 'Vacuum',
          pump: 'Fuel dispenser',
          gate: 'Parking gate',
        } as Partial<Record<Device, string>>
      )[item.device] ?? source.name;
    const machine: Machine = {
      ...source,
      kind,
      id,
      name,
      device: item.device,
      location: item.site,
      installed: item.sample ? source.installed : item.installed,
      status: s.scenario === 'offline' ? 'offline' : 'online',
      attention: false,
      share: 100,
    };
    if (machine.water)
      machine.water = {
        ...machine.water,
        defaults: { ...machine.water.defaults, recipients: [], locationName: '' },
      };
    fleet.push(machine);
    if (item.sample) {
      for (const row of transactions)
        if (row.machineId === source.id) {
          rows.push({
            ...row,
            id: id + '-' + row.id,
            machineId: id,
            owner: row.gross,
            ...(kind === 'other' ? { itemName: name } : {}),
          });
        }
    }
  }
  if (added.length) rows.sort((a, b) => b.day.localeCompare(a.day) || b.time.localeCompare(a.time));
  return { machines: fleet, transactions: rows };
}
// Attribute receipts at sale time. Production should record the assignment on each receipt.
export function markedSales(r: Register, machines: Machine[], rows: Transaction[]) {
  const current = new Map(machines.map((m) => [m.id, { unit: businessFor(r, m), site: m.location }]));
  return rows.map((row) => {
    const past = r.moves[row.machineId]?.find((move) => row.day + 'T' + row.time.slice(0, 5) <= move.until);
    const place = past ?? current.get(row.machineId);
    return { ...row, unit: place?.unit ?? 'home', site: place?.site ?? null };
  });
}
export function narrow(
  all: PreviewData,
  r: Register,
  enabled: Unit[],
  area: Area,
  site: string,
  report = false,
): PreviewData {
  const included = (unit: Unit) => (area === 'overview' ? enabled.includes(unit) : area === unit);
  const transactions = all.transactions.filter(
    (row) => included(row.unit ?? 'home') && (!site || row.site === site),
  );
  const archived = new Set(report ? transactions.map((row) => row.machineId) : []);
  const machines = all.machines.filter(
    (m) => archived.has(m.id) || (included(businessFor(r, m)) && (!site || m.location === site)),
  );
  const ids = new Set(machines.map((m) => m.id));
  const alerts = all.alerts.filter(
    (a) => !a.context || ids.has(a.context) || !all.machines.some((m) => m.id === a.context),
  );
  return {
    ...all,
    machines,
    transactions,
    alerts,
    tickets: all.tickets.filter((t) => !t.machineId || ids.has(t.machineId)),
  };
}
export function unitSites(r: Register, units: Unit[], area: Area, all: PreviewData) {
  const active = area === 'overview' ? units : [area];
  const ids = new Set(active.flatMap((key) => r.units[key]?.sites ?? []));
  for (const m of all.machines) if (m.location && active.includes(businessFor(r, m))) ids.add(m.location);
  for (const moves of Object.values(r.moves))
    for (const move of moves) if (move.site && active.includes(move.unit)) ids.add(move.site);
  return all.locations.filter((l) => ids.has(l.id));
}
export function forecast(investment: number, daily: number, price: number, expenses: number) {
  const gross = Math.round(daily * price * 30 * 100) / 100;
  const net = Math.round((gross - expenses) * 100) / 100;
  return { gross, net, months: net > 0 ? Math.ceil(investment / net) : null };
}
export function recordedCosts(
  expenses: Expense[], area: Area, enabled: Unit[], site: string, currency: Currency, period: string,
) {
  // General costs appear only when viewing all locations. A branch cost is counted once in either view.
  return expenses.filter(item =>
    item.currency === currency && item.day.startsWith(period) &&
    (area === 'overview' ? enabled.includes(item.unit) : item.unit === area) &&
    (!site || item.site === site)
  );
}

export function moneyInput(currency: Currency, n: number) {
  return Math.round(n * (currency === 'USD' ? 100 : 1));
}
