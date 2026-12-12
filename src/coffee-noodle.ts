import type { CoolingSettings } from './vending-cooling.ts';
import { clearChannelPrices, type ChannelInventory } from './channel-vending.ts';
import { isVendingPrice } from './vending.ts';
import type { DetergentSettings } from './detergent.ts';
import { demoPrice, supportsDualVendingCurrency, type CambodiaMachineCurrency } from './markets.ts';
import type { LocalizedText, Machine, Market, Transaction } from './models.ts';

export const coffeeMenu = [
  { id: 'K1', name: ['Fresh Milk', 'ទឹកដោះគោស្រស់', 'Sữa tươi', 'ນົມສົດ'], cents: 125 },
  { id: 'K2', name: ['Cacao', 'កាកាវ', 'Ca cao', 'ໂກໂກ້'], cents: 150 },
  { id: 'K3', name: ['Cacao Milk', 'កាកាវទឹកដោះគោ', 'Ca cao sữa', 'ໂກໂກ້ນົມ'], cents: 175 },
  { id: 'K4', name: ['Coffee Milk', 'កាហ្វេទឹកដោះគោ', 'Cà phê sữa', 'ກາເຟນົມ'], cents: 175 },
  { id: 'K5', name: ['Mocha', 'ម៉ូកា', 'Mocha', 'ມອກຄ່າ'], cents: 200 },
  { id: 'K6', name: ['Latte', 'ឡាតេ', 'Latte', 'ລາເຕ້'], cents: 200 },
  { id: 'K7', name: ['Cappuccino', 'កាពូឈីណូ', 'Cappuccino', 'ຄາປູຊິໂນ'], cents: 200 },
  { id: 'K8', name: ['Americano', 'អាមេរិកាណូ', 'Americano', 'ອາເມຣິກາໂນ'], cents: 150 },
] as const satisfies readonly { id: string; name: LocalizedText; cents: number }[];

export const sampleLockerId = 'NL-TK013';
export const sampleLockerCount = 8;
export const maxCups = 10000;
export type LockerCurrency = CambodiaMachineCurrency;

export interface CoffeeMenuOverride { name?: string; price?: number | null; image?: string }
export interface LockerMenuItem { id: string; name: string; price: number | null; discountPrice?: number; image?: string }
export interface LockerSlot { menuId?: string; stocked: boolean; unlocked?: boolean }
export interface LockerSettings {
  coffeeId?: string;
  currency?: LockerCurrency;
  menu: LockerMenuItem[];
  slots: (LockerSlot | null)[];
}

export interface VendingActivity {
  machines: Machine[];
  cupCounts: Partial<Record<string, number>>;
  lockers: Partial<Record<string, LockerSettings>>;
  detergent?: Partial<Record<string, DetergentSettings>>;
  cooling?: Partial<Record<string, CoolingSettings>>;
  channelInventory?: Partial<Record<string, ChannelInventory>>;
  machineCurrencies?: Partial<Record<string, CambodiaMachineCurrency>>;
  coffeeCurrencies?: Partial<Record<string, LockerCurrency>>;
  coffeeMenus?: Partial<Record<string, Partial<Record<string, CoffeeMenuOverride>>>>;
}

export const emptyVendingActivity: VendingActivity = { machines: [], cupCounts: {}, lockers: {} };

export function lockerCount(machine: Machine, legacy?: LockerSettings) {
  return machine.lockerCount ?? (machine.id === sampleLockerId ? sampleLockerCount : legacy?.slots.length ?? 0);
}

export function lockerSettings(activity: VendingActivity, machine: Machine): LockerSettings {
  const saved = activity.lockers[machine.id];
  const count = lockerCount(machine, saved);
  return {
    ...saved,
    coffeeId: saved ? saved.coffeeId : machine.id === sampleLockerId ? 'CF-TK010' : undefined,
    menu: saved?.menu ?? [],
    slots: Array.from({ length: count }, (_, index) => saved?.slots[index] ?? null),
  };
}

export function activeLockerCurrency(activity: VendingActivity, machine: Machine): LockerCurrency {
  return activity.lockers[machine.id]?.currency ?? (machine.currency === 'USD' ? 'USD' : 'KHR');
}

export function changeLockerCurrency(activity: VendingActivity, machine: Machine, currency: LockerCurrency) {
  if (activeLockerCurrency(activity, machine) === currency) return activity;
  return editLocker(activity, machine, locker => ({
    ...locker, currency,
    menu: locker.menu.map(({ discountPrice: _discount, ...item }) => ({ ...item, price: null })),
  }));
}

export function availableCoffee(activity: VendingActivity, machineId: string, machines: readonly Machine[]) {
  const linked = new Set([...machines, ...activity.machines].filter(item => item.kind === 'noodle' && item.id !== machineId)
    .map(item => lockerSettings(activity, item).coffeeId));
  return machines.filter(item => item.kind === 'coffee' && !linked.has(item.id));
}

export function linkCoffee(activity: VendingActivity, machine: Machine, coffeeId: string | undefined, machines: readonly Machine[]) {
  if (coffeeId && !availableCoffee(activity, machine.id, machines).some(item => item.id === coffeeId)) return activity;
  return editLocker(activity, machine, locker => ({ ...locker, coffeeId }));
}

export function changeCashlessMachineCurrency(activity: VendingActivity, machine: Machine, market: Market, currency: CambodiaMachineCurrency) {
  const currentCurrency = activity.machineCurrencies?.[machine.id] ?? machine.currency;
  if (machine.kind === 'noodle' || !supportsDualVendingCurrency(machine, market) || currentCurrency === currency) return activity;
  const channels = activity.channelInventory?.[machine.id];
  return {
    ...activity,
    machineCurrencies: { ...activity.machineCurrencies, [machine.id]: currency },
    ...(machine.kind === 'mini' && channels && {
      channelInventory: { ...activity.channelInventory, [machine.id]: clearChannelPrices(channels) },
    }),
  };
}

function withoutCoffeePrices(menu: NonNullable<VendingActivity['coffeeMenus']>[string]) {
  return Object.fromEntries(coffeeMenu.map(({ id }) => [id, { ...menu?.[id], price: null }]));
}

export function saveCoffeeMenu(activity: VendingActivity, machine: Machine, id: string, menu: CoffeeMenuOverride) {
  const name = menu.name?.trim();
  if (machine.kind !== 'coffee' || !coffeeMenu.some(item => item.id === id) ||
      (name !== undefined && (!name || name.length > 60)) ||
      (menu.price != null && !isVendingPrice(menu.price))) return activity;
  return {
    ...activity,
    ...(machine.currency === 'KHR'
      ? { coffeeCurrencies: { ...activity.coffeeCurrencies, [machine.id]: machine.currency } } : {}),
    coffeeMenus: {
      ...activity.coffeeMenus,
      [machine.id]: { ...activity.coffeeMenus?.[machine.id], [id]: { ...menu, name } },
    },
  };
}

export function restoreVendingActivity(
  activity: VendingActivity & { miniChannels?: VendingActivity['channelInventory'] }, market: Market,
): VendingActivity {
  const lockers = { ...activity.lockers };
  const sample = lockers[sampleLockerId];
  const claimed = new Set<string>();
  const sampleCoffee = sample ? sample.coffeeId : 'CF-TK010';
  if (sampleCoffee) claimed.add(sampleCoffee);
  for (const [id, locker] of Object.entries(lockers)) {
    if (!locker) continue;
    const legacyCurrency = id === sampleLockerId && market !== 'KH' ? 'VND' : activity.machines.find(machine => machine.id === id)?.currency;
    let current = locker;
    if (!current.currency && (legacyCurrency === 'VND' || legacyCurrency === 'LAK')) {
      current = {
        ...current, currency: 'KHR',
        menu: current.menu.map(({ discountPrice: _discount, ...item }) => ({ ...item, price: null })),
      };
    }
    if (id !== sampleLockerId && current.coffeeId) {
      if (claimed.has(current.coffeeId)) current = { ...current, coffeeId: undefined };
      else claimed.add(current.coffeeId);
    }
    lockers[id] = current;
  }
  const coffeeMenus = { ...activity.coffeeMenus };
  const coffeeCurrencies = { ...activity.coffeeCurrencies };
  if (market === 'KH') {
    for (const [id, menu] of Object.entries(coffeeMenus)) {
      // Existing USD amounts must not be interpreted as KHR.
      const legacyPrice = !coffeeCurrencies[id] && menu && Object.values(menu).some(item => item?.price != null);
      if (coffeeCurrencies[id] === 'USD' || legacyPrice) {
        coffeeMenus[id] = withoutCoffeePrices(menu);
        coffeeCurrencies[id] = 'KHR';
      }
    }
  }
  return {
    machines: activity.machines.map(machine => ({ ...machine, lockerCount: lockerCount(machine, lockers[machine.id]) })),
    cupCounts: activity.cupCounts,
    coffeeMenus,
    coffeeCurrencies,
    machineCurrencies: activity.machineCurrencies,
    channelInventory: { ...activity.miniChannels, ...activity.channelInventory },
    cooling: activity.cooling,
    detergent: activity.detergent,
    lockers,
  };
}

export function cupsRemaining(activity: VendingActivity, machine: Machine) {
  return activity.cupCounts[machine.id] ?? (machine.measure?.code === 'cups' ? machine.measure.value : 0);
}

export function setCups(activity: VendingActivity, machine: Machine, count: number) {
  if (machine.kind !== 'coffee' || !Number.isSafeInteger(count) || count < 0 || count > maxCups) return activity;
  return { ...activity, cupCounts: { ...activity.cupCounts, [machine.id]: count } };
}

export function editLocker(activity: VendingActivity, machine: Machine, edit: (locker: LockerSettings) => LockerSettings) {
  if (machine.kind !== 'noodle') return activity;
  const locker = lockerSettings(activity, machine);
  const updated = edit(locker);
  return updated === locker ? activity : { ...activity, lockers: { ...activity.lockers, [machine.id]: { currency: activeLockerCurrency(activity, machine), ...updated } } };
}

export function saveNoodleItem(locker: LockerSettings, item: LockerMenuItem): LockerSettings {
  const name = item.name.trim();
  if (!name || name.length > 60 || item.price === null || !isVendingPrice(item.price) ||
      (item.discountPrice !== undefined && (!isVendingPrice(item.discountPrice) || item.discountPrice >= item.price))) return locker;
  const updated = { ...item, name };
  const exists = locker.menu.some(row => row.id === item.id);
  return { ...locker, menu: exists ? locker.menu.map(row => row.id === item.id ? updated : row) : [...locker.menu, updated] };
}

export function saveLockerSlot(locker: LockerSettings, position: number, slot: LockerSlot): LockerSettings {
  if (!Number.isInteger(position) || position < 0 || position >= locker.slots.length ||
      (slot.menuId && !locker.menu.some(item => item.id === slot.menuId)) ||
      (slot.stocked && !slot.menuId)) return locker;
  return { ...locker, slots: locker.slots.map((current, index) => index === position ? slot : current) };
}

export function setLockerDoor(activity: VendingActivity, machine: Machine, position: number, unlocked: boolean) {
  if (machine.status !== 'online') return activity;
  return editLocker(activity, machine, locker => saveLockerSlot(locker, position, {
    stocked: false, ...locker.slots[position], unlocked,
  }));
}

export function sampleMenuItem(machine: Machine, sequence: number) {
  if (machine.kind === 'coffee') {
    // Rotate through a weighted sample so the reports illustrate repeat sellers.
    const popular = [5, 7, 3, 6, 5, 4, 0, 7, 2, 5, 1, 3, 6, 7, 5, 4, 7];
    const item = coffeeMenu[popular[sequence % popular.length]];
    return { id: item.id, name: item.name[0], price: demoPrice(item.cents, machine.currency) };
  }
}

export function menuSales(rows: readonly Transaction[], machine: Machine, menu: readonly { id: string; name: string }[], dates: readonly [string, string]) {
  const groups = new Map(menu.map(item => [item.id, { ...item, quantity: 0, gross: 0 }]));
  for (const row of rows) {
    if (row.machineId !== machine.id || row.currency !== machine.currency || row.day < dates[0] || row.day > dates[1]) continue;
    const id = row.menuItemId ?? '';
    const group = groups.get(id) ?? { id, name: row.itemName ?? '', quantity: 0, gross: 0 };
    group.quantity += row.quantity;
    group.gross += row.gross;
    groups.set(id, group);
  }
  return [...groups.values()].sort((a, b) => b.quantity - a.quantity || b.gross - a.gross || a.id.localeCompare(b.id));
}
