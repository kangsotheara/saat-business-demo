import { currencyForMarket } from './markets.ts';
import type { Currency, DeliveryAddress, MapPoint, Market, Order, OrderLine, Supply } from './models.ts';

export const supplyDepots: Record<Market, MapPoint> = {
  KH: { lat: 11.567, lng: 104.899 },
  VN: { lat: 10.868, lng: 106.666 },
  LA: { lat: 17.972, lng: 102.606 },
};

export const supplyPaymentProviders = {
  KH: { title: 'KHQR', qr: 'SUPPLY-KH-DEMO' },
  VN: { title: 'VietQR', qr: 'SUPPLY-VN-DEMO' },
  LA: { title: 'Lao QR', qr: 'SUPPLY-LA-DEMO' },
} as const;

// Sample platform quotes in each currency's minor units.
const deliveryRates = {
  KHR: { zones: [4000, 7000, 11000], extra: 2000 },
  USD: { zones: [100, 175, 275], extra: 50 },
  VND: { zones: [20000, 32000, 50000], extra: 10000 },
  LAK: { zones: [15000, 25000, 40000], extra: 8000 },
};
export const supplyOrderStages = ['awaitingPayment', 'pendingConfirmation', 'confirmed', 'shipping', 'delivered'] as const;

export function validMapPoint(pin: MapPoint) {
  return Number.isFinite(pin.lat) && Math.abs(pin.lat) <= 90 && Number.isFinite(pin.lng) && Math.abs(pin.lng) <= 180;
}

export function googleMapsPin(pin: MapPoint) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(pin.lat + ',' + pin.lng);
}

export function parseDeliveryPin(input: string): MapPoint | undefined {
  const coordinates = /^(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/;
  let candidate = input.trim();
  if (candidate.startsWith('https://')) {
    let url: URL;
    try { url = new URL(candidate); } catch { return; }
    if (!url || !/^(?:www\.|maps\.)?google\.(?:com|[a-z]{2}|(?:com|co)\.[a-z]{2})$/i.test(url.hostname)) return;
    let path: string;
    try { path = decodeURI(url.pathname); } catch { return; }
    const explicitPlace = path.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/);
    if (explicitPlace) candidate = explicitPlace[1] + ',' + explicitPlace[2];
    else candidate = url.searchParams.get('query') ?? url.searchParams.get('q') ?? path.match(/@([^/]+)/)?.[1].split(',').slice(0, 2).join(',') ?? '';
  }
  const match = candidate.trim().match(coordinates);
  if (!match) return;
  const pin = { lat: Number(match[1]), lng: Number(match[2]) };
  return validMapPoint(pin) ? pin : undefined;
}

export function normalizeDeliveryPhone(raw: string) {
  const phone = raw.trim().replace(/[\s().-]/g, '');
  return /^\+?\d{7,15}$/.test(phone) ? phone : undefined;
}

export function supplyPrice(supply: Supply, currency: Currency) {
  const price = supply.prices?.[currency] ?? (currency === 'USD' ? supply.price : undefined);
  return price !== undefined && Number.isSafeInteger(price) && price > 0 ? price : undefined;
}

export function snapshotSupplyLine(supply: Supply, quantity: number, currency: Currency): OrderLine | undefined {
  const unitPrice = supplyPrice(supply, currency);
  if (unitPrice === undefined || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) return;
  return { id: supply.id, quantity, unitPrice, name: [...supply.name], art: supply.art, deliveryUnits: supply.deliveryUnits ?? 1 };
}

function distanceKm(a: MapPoint, b: MapPoint) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const value = Math.sin(radians(b.lat - a.lat) / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, value)));
}

export function quoteSupplyDelivery(lines: readonly OrderLine[], pin: MapPoint, market: Market, currency: Currency) {
  if (!lines.length || !validMapPoint(pin)) return;
  const km = distanceKm(supplyDepots[market], pin);
  const units = lines.reduce((sum, line) => sum + (line.deliveryUnits ?? 1) * line.quantity, 0);
  const rates = deliveryRates[currency];
  return rates.zones[km <= 5 ? 0 : km <= 15 ? 1 : 2] + rates.extra * Math.floor(Math.max(0, units - 1) / 10);
}

export function supplyLinePrice(line: OrderLine, currency: Currency, supplies: readonly Supply[]) {
  const supply = supplies.find(item => item.id === line.id);
  return line.unitPrice ?? (supply && supplyPrice(supply, currency));
}

export function supplyOrderSubtotal(lines: readonly OrderLine[], currency: Currency, supplies: readonly Supply[]) {
  return lines.reduce((sum, line) => sum + (supplyLinePrice(line, currency, supplies) ?? 0) * line.quantity, 0);
}

export function canEditSupplyDelivery(order: Order) {
  return order.status === 'awaitingPayment' || order.status === 'pendingConfirmation';
}

export function changeSupplyDelivery(order: Order, address: DeliveryAddress, market: Market, at = new Date().toISOString()): Order {
  if (!canEditSupplyDelivery(order) || !order.currency || (order.market && order.market !== market)) return order;
  const fee = quoteSupplyDelivery(order.lines, address.pin, order.market ?? market, order.currency);
  if (fee === undefined) return order;
  const updated = { ...order, address: address.address, deliveryAddress: { ...address, pin: { ...address.pin } }, deliveryFee: fee };
  if (order.status !== 'pendingConfirmation' || fee === order.deliveryFee) return updated;
  // A changed quote voids only the simulated receipt. Retain the old events for review.
  return { ...updated, status: 'awaitingPayment', events: [...order.events ?? [], { status: 'awaitingPayment', at }] };
}

export function mergeOrders(saved: Order[], samples: Order[]) {
  const ids = new Set(saved.map(order => order.id));
  return [...saved, ...samples.filter(order => !ids.has(order.id))];
}

export function pricedCart(cart: Record<string, number>, order: Order, catalog: readonly Supply[], currency: Currency) {
  const next = { ...cart };
  if (!order.lines.length) return;
  for (const line of order.lines) {
    const supply = catalog.find(item => item.id === line.id);
    const quantity = (next[line.id] ?? 0) + line.quantity;
    if (!supply || !snapshotSupplyLine(supply, quantity, currency)) return;
    next[line.id] = quantity;
  }
  return next;
}

export function orderTotal(order: Order) {
  if (order.deliveryFee === undefined || !Number.isSafeInteger(order.deliveryFee) || order.deliveryFee < 0 || !order.lines.length) return;
  let amount = order.deliveryFee;
  for (const { unitPrice, quantity } of order.lines) {
    if (!unitPrice || !Number.isSafeInteger(unitPrice) || unitPrice < 0 || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) return;
    amount += quantity * unitPrice;
  }
  return Number.isSafeInteger(amount) ? amount : undefined;
}

// Demo provider/dispatch events use the captured price, market and expected stage.
// Replayed callbacks and stale payment pages may never move an order twice.
export function advanceOrder(order: Order, market: Market, expected: Order['status'], amount: number,
  at: string, proof?: string): Order {
  const last = order.events?.at(-1);
  const index = supplyOrderStages.indexOf(expected);
  const status = supplyOrderStages[index + 1];
  if (index < 0 || !status || order.status !== expected || market !== order.market ||
    currencyForMarket(market, order.currency) !== order.currency || orderTotal(order) !== amount ||
    !Number.isFinite(Date.parse(at)) || (last && (last.status !== expected || Date.parse(last.at) > Date.parse(at)))) return order;
  if (proof && (status !== 'delivered' || !validPhoto(proof))) return order;
  return { ...order, status, events: [...order.events ?? [], { status, at }], ...(proof && { deliveryProof: proof }) };
}

export function validPhoto(value: string) {
  return value.length < 1000000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value);
}
