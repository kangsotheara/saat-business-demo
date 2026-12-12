import { demoPrice } from './markets.ts';
import type { Currency, LocalizedText, Machine, Transaction } from './models.ts';

export const detergentChannels = ['1', '2', '3'] as const;
export type DetergentChannel = typeof detergentChannels[number];
export type DetergentTankReading = 'available' | 'empty' | 'unknown';
export type DetergentMenuMode = 'platform' | 'custom';

export interface DetergentProduct {
  name: string;
  price: number;
  image?: string;
}

export interface DetergentSettings {
  mode: DetergentMenuMode;
  custom: Partial<Record<DetergentChannel, DetergentProduct>>;
}

export const defaultDetergentSettings: DetergentSettings = { mode: 'platform', custom: {} };

// Platform catalog fixture. Currency amounts use the existing demo minor units.
export const platformDetergentMenu = {
  '1': { name: ['Laundry detergent', 'ទឹកសាប៊ូបោកខោអាវ', 'Nước giặt', 'ນ້ຳຢາຊັກຜ້າ'], usdCents: 90, art: 9 },
  '2': { name: ['Fabric softener', 'ទឹកបន្ទន់ក្រណាត់', 'Nước xả vải', 'ນ້ຳຢາປັບຜ້ານຸ່ມ'], usdCents: 110, art: 9 },
  '3': { name: ['Multipurpose cleaner', 'ទឹកសម្អាតពហុមុខងារ', 'Nước lau đa năng', 'ນ້ຳຢາທຳຄວາມສະອາດອະເນກປະສົງ'], usdCents: 80, art: 14 },
} as const satisfies Record<DetergentChannel, { name: LocalizedText; usdCents: number; art: number }>;

export function platformDetergentPrice(channel: DetergentChannel, currency: Currency) {
  return demoPrice(platformDetergentMenu[channel].usdCents, currency);
}

export function saveDetergentProduct(settings: DetergentSettings, channel: DetergentChannel, product: DetergentProduct) {
  const name = product.name.trim();
  if (settings.mode !== 'custom' || !detergentChannels.includes(channel) || !name || name.length > 60 ||
      !Number.isSafeInteger(product.price) || product.price <= 0 || product.price > 100000000) return settings;
  return { ...settings, custom: { ...settings.custom, [channel]: { ...product, name } } };
}

export function detergentTank(machine: Machine, channel: DetergentChannel): DetergentTankReading {
  if (machine.status !== 'online') return 'unknown';
  return machine.preview?.detergentTanks?.[channel] ?? machine.detergentTanks?.[channel] ?? 'unknown';
}

export function detergentChannelSales(rows: readonly Transaction[], machine: Machine, dates: readonly [string, string]) {
  const channels = detergentChannels.map(channel => ({ channel, litres: 0, gross: 0, products: new Map<string, { litres: number; gross: number }>() }));
  let unassigned = { litres: 0, gross: 0 };
  for (const row of rows) {
    if (row.machineId !== machine.id || row.currency !== machine.currency || row.day < dates[0] || row.day > dates[1]) continue;
    const bucket = channels.find(item => item.channel === row.detergentChannel);
    if (!bucket) {
      unassigned = { litres: unassigned.litres + row.quantity, gross: unassigned.gross + row.gross };
      continue;
    }
    bucket.litres += row.quantity;
    bucket.gross += row.gross;
    const name = row.itemName ?? '';
    const product = bucket.products.get(name) ?? { litres: 0, gross: 0 };
    product.litres += row.quantity;
    product.gross += row.gross;
    bucket.products.set(name, product);
  }
  return { channels, unassigned };
}
