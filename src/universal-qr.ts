import type { Market, Machine } from './models.ts';
import { devices } from './portfolio.ts';
import { prepaidFor, demoPayload, expires } from './prepaid.ts';
import type { DemoState } from './service.ts';

// Local references only. Production resolves an opaque token on the authenticated
// server. No QR is a permission, a payment confirmation or an arbitrary URL.
export const invoices = {
  KH: { ref: 'KH-1024', amount: 10000, provider: 'KHQR', currency: 'KHR' },
  LA: { ref: 'LA-1024', amount: 50000, provider: 'LaoQR', currency: 'LAK' },
  VN: { ref: 'VN-1024', amount: 50000, provider: 'VietQR', currency: 'VND' },
} as const;
export type ScanRecord = { owner: string; market: Market; ref: string; at: number };
type ScanIntent =
  | { kind: 'activate'; code: string }
  | { kind: 'machine'; machine: Machine }
  | { kind: 'connect'; ref: string }
  | { kind: 'pay'; invoice: (typeof invoices)[Market] }
  | { kind: 'prepaid'; amount: number }
  | { kind: 'store' }
  | { kind: 'error'; reason: 'unknown' | 'wrongMarket' | 'invalidPayment' | 'used' | 'unavailable' };
export function activationDevice(code: string) {
  return devices.find((device) => code === 'DEMO-' + device.toUpperCase());
}
export function resolveScan(
  raw: string,
  state: DemoState,
  machines: readonly Machine[],
  now = Date.now(),
): ScanIntent {
  const unknown: ScanIntent = { kind: 'error', reason: 'unknown' };
  if (!raw || raw.length > 1024 || /[\u0000-\u001f]/.test(raw)) return unknown;
  const token = raw.trim();
  const already = (ref: string) =>
    state.scanRecords?.some((r) => r.ref === ref && r.market === state.market && r.owner === state.salesOwnerId);
  if (token.startsWith('SAAT DEMO ONLY|PREPAID|')) {
    const pending = prepaidFor(state).pending;
    if (pending && now >= pending.at && now < expires(pending) && demoPayload(state.market, pending) === token)
      return { kind: 'prepaid', amount: pending.amount };
    return { kind: 'error', reason: 'invalidPayment' };
  }
  if (token === 'SAAT:1:STORE') return { kind: 'store' };
  if (token === 'SAAT:1:CONNECT:COUNTER-01') {
    const ref = 'COUNTER-01';
    return already(ref) ? { kind: 'error', reason: 'used' } : { kind: 'connect', ref };
  }
  if (/^SAAT:1:PAY:(KH|LA|VN)-1024$/.test(token)) {
    const invoice = invoices[state.market];
    if (token !== 'SAAT:1:PAY:' + invoice.ref) return { kind: 'error', reason: 'wrongMarket' };
    return already(invoice.ref) ? { kind: 'error', reason: 'used' } : { kind: 'pay', invoice };
  }
  if (token.startsWith('000201') || token.startsWith('SAAT SUPPLY-') || token === 'SAAT DEMO ONLY - NO PAYMENT')
    return { kind: 'error', reason: 'invalidPayment' };
  const activation = token.replace(/^SAAT:1:ACTIVATE:/, '');
  const canActivate = activationDevice(activation);
  const code = canActivate ? activation : token.replace(/^(SAAT-DEMO:|SAAT:1:MACHINE:)/, '');
  if (!/^[A-Z0-9][A-Z0-9-]{2,48}$/.test(code)) return unknown;
  const machine = machines.find((m) => m.id === code);
  if (machine) return { kind: 'machine', machine };
  if (canActivate) return { kind: 'activate', code };
  return code === token ? unknown : { kind: 'error', reason: 'unavailable' };
}
export function confirmScan(state: DemoState, raw: string, owner: string, market: Market, at: number) {
  if (state.market !== market || state.salesOwnerId !== owner) return state;
  const result = resolveScan(raw, state, [], at);
  if (result.kind !== 'connect' && result.kind !== 'pay') return state;
  const ref = result.kind === 'connect' ? result.ref : result.invoice.ref;
  return { ...state, scanRecords: [...(state.scanRecords ?? []), { owner, market, ref, at }] };
}
