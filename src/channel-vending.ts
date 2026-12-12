import type { LockerMenuItem } from './coffee-noodle.ts';
import type { Machine } from './models.ts';
import { isVendingPrice } from './vending.ts';

export interface VendingChannel {
  product?: LockerMenuItem;
  stock: number;
}

export type ChannelInventory = Partial<Record<number, VendingChannel>>;

function vendingChannelCount(machine: Machine) {
  if (machine.kind === 'mini') {
    const count = machine.mini?.channelCount;
    return count === 4 || count === 8 ? count : 0;
  }
  const count = machine.kind === 'snack' ? machine.fullSizeVending?.channelCount ?? 0 : 0;
  return Number.isSafeInteger(count) && count > 0 ? count : 0;
}

export function vendingChannelNumbers(machine: Machine) {
  return Array.from({ length: vendingChannelCount(machine) }, (_, index) => index + 1);
}

function hasVendingChannel(machine: Machine, channel: number) {
  return Number.isSafeInteger(channel) && channel > 0 && channel <= vendingChannelCount(machine);
}

export function saveChannelProduct(machine: Machine, channels: ChannelInventory, channel: number, product: LockerMenuItem | null): ChannelInventory {
  if (!hasVendingChannel(machine, channel)) return channels;
  const stock = channels[channel]?.stock ?? 0;
  if (!product) {
    if (stock > 0 || !channels[channel]?.product) return channels;
    const next = { ...channels };
    delete next[channel];
    return next;
  }
  const name = product.name.trim();
  if (!name || name.length > 60 || product.price === null || !isVendingPrice(product.price) ||
      (product.discountPrice !== undefined && (!isVendingPrice(product.discountPrice) || product.discountPrice >= product.price))) return channels;
  return { ...channels, [channel]: { stock, product: { ...product, name } } };
}

export function setChannelStock(machine: Machine, channels: ChannelInventory, channel: number, stock: number): ChannelInventory {
  const current = channels[channel];
  if (!hasVendingChannel(machine, channel) || !current?.product ||
      !Number.isSafeInteger(stock) || stock < 0 || current.stock === stock) return channels;
  return { ...channels, [channel]: { ...current, stock } };
}

export function clearChannelPrices(channels: ChannelInventory): ChannelInventory {
  const next = { ...channels };
  for (const [channel, current] of Object.entries(channels)) {
    if (!current?.product) continue;
    const { discountPrice: _discount, ...product } = current.product;
    next[Number(channel)] = { ...current, product: { ...product, price: null } };
  }
  return next;
}
