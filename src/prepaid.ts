import type { Currency, Market } from './models.ts';
import type { DemoState } from './service.ts';
import { markets } from './markets.ts';
import { supplyPaymentProviders } from './supply-orders.ts';

// One account per signed-in owner and market, shared by all of that owner's businesses.
// Never derive prepaid credit from sales, withdrawals, supply orders or machine currency.
export const presets = {
  KH: [10000, 20000, 50000, 100000],
  LA: [50000, 100000, 200000, 500000],
  VN: [50000, 100000, 200000, 500000],
} as const;
export const qrDuration = 5 * 60 * 1000;
export type Charge = 'transactionFee' | 'subscriptionFee';
type Identity = { owner: string; market: Market };
type Payment = { id: string; amount: number; at: number };
export type SaleRate = { kind: 'fixed'; amount: number } | { kind: 'percentage'; basisPoints: number };
export type SaleCalculation = {
  rate: SaleRate;
  gross: number;
  originalCurrency: Currency;
  localGross: number;
  khrPerDollar?: number;
};
export type FeeSource =
  | { type: 'plan'; key: 'reports' | 'monitor'; cycle: 'monthly' | 'yearly'; scope: string; due: string }
  | { type: 'sale'; method: 'cash' | 'digital'; machine: string; receipt: string; calculation?: SaleCalculation };
export type Entry = Payment & { kind: 'topUp' | Charge; source?: FeeSource };
export type Prepaid = Identity & { entries: Entry[]; pending?: Payment };
type Action =
  | ({ type: 'start' | Charge; source?: FeeSource } & Payment)
  | { type: 'confirm' | 'cancel'; id: string; at: number };

export const currency = (market: Market) => markets[market].currency;
export const provider = (market: Market) => (market === 'LA' ? 'LaoQR' : supplyPaymentProviders[market].title);
export function parseAmount(s: string) {
  const value = Number(s);
  return /^\d+$/.test(s) && positive(value) ? value : undefined;
}
const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
export function prepaidFor(state: DemoState): Prepaid {
  const account = state.prepaidByMarket?.[state.market];
  return account?.market === state.market && account.owner === state.salesOwnerId
    ? account
    : { market: state.market, owner: state.salesOwnerId, entries: [] };
}
export function balanceOf(book: Prepaid) {
  return book.entries.reduce((n, x) => n + (x.kind === 'topUp' ? x.amount : -x.amount), 0);
}
export const expires = (intent: Payment) => intent.at + qrDuration;
// Test code contains no bank credentials, personal information or payable EMV data.
export function demoPayload(market: Market, intent: Payment) {
  return [
    'SAAT DEMO ONLY',
    'PREPAID',
    market,
    provider(market),
    currency(market),
    intent.amount,
    intent.id,
    expires(intent),
  ].join('|');
}

// Only a verified, matched provider event should call confirm in a live service.
// The demo supplies this event explicitly. Reducers must be pure, even under React StrictMode.
export function post(state: DemoState, who: Identity, action: Action): DemoState {
  if (who.market !== state.market || who.owner !== state.salesOwnerId) return state;
  const book = prepaidFor(state);
  const { id, at } = action;
  if (!id || book.entries.some((e) => e.id === id)) return state;
  const total = balanceOf(book);
  let next: Prepaid;
  if (action.type === 'start') {
    if (
      !positive(action.amount) ||
      !Number.isSafeInteger(total + action.amount) ||
      (book.pending && at < expires(book.pending))
    )
      return state;
    next = { ...book, pending: { id, amount: action.amount, at } };
  } else if (action.type === 'confirm' || action.type === 'cancel') {
    const p = book.pending;
    if (!p || p.id !== id) return state;
    next = { ...book, pending: undefined };
    if (action.type === 'confirm') {
      if (at < p.at || at >= expires(p) || !positive(p.amount) || !Number.isSafeInteger(total + p.amount))
        return state;
      next.entries = [{ kind: 'topUp', id, amount: p.amount, at }, ...book.entries];
    }
  } else {
    if (
      (action.type !== 'transactionFee' && action.type !== 'subscriptionFee') ||
      !('amount' in action) ||
      !positive(action.amount) ||
      action.amount > total
    )
      return state;
    next = {
      ...book,
      entries: [{ kind: action.type, id, at, amount: action.amount, source: action.source }, ...book.entries],
    };
  }
  return { ...state, prepaidByMarket: { ...state.prepaidByMarket, [who.market]: next } };
}
