import type { Currency, Lang, Machine, Market } from './models.ts';

export const markets = {
  KH: { name: 'marketCambodia', lang: 'km', currency: 'KHR', currencies: ['KHR', 'USD'], defaultPrice: 600, wallet: true, revenueSplit: true, paymentGateways: true, khqr: true },
  VN: { name: 'marketVietnam', lang: 'vi', currency: 'VND', currencies: ['VND'], defaultPrice: 1000, wallet: false, revenueSplit: false, paymentGateways: false, khqr: false },
  LA: { name: 'marketLaos', lang: 'lo', currency: 'LAK', currencies: ['LAK'], defaultPrice: 1000, wallet: true, revenueSplit: false, paymentGateways: false, khqr: false },
} as const;

export const cambodiaMachineCurrencies = ['KHR', 'USD'] as const;
export type CambodiaMachineCurrency = typeof cambodiaMachineCurrencies[number];

type VendingCurrencyProfile = Pick<Machine, 'kind' | 'mini'>;

export function hasCambodiaBillAcceptor({ kind, mini }: VendingCurrencyProfile) {
  return kind === 'coffee' || kind === 'snack' || kind === 'ice' || kind === 'wash' || (kind === 'mini' && mini?.billAcceptor === true);
}

export function supportsDualVendingCurrency({ kind, mini }: VendingCurrencyProfile, market: Market) {
  return market === 'KH' && (kind === 'condom' || kind === 'noodle' || (kind === 'mini' && mini?.billAcceptor === false));
}

export function cambodiaMachineCurrency(profile: VendingCurrencyProfile, requested: Currency): CambodiaMachineCurrency {
  return supportsDualVendingCurrency(profile, 'KH') && requested === 'USD' ? 'USD' : 'KHR';
}

export function marketRoute(path: string, market: Market): string {
  const [root, subroute] = path.split(/[/?]/, 2);
  if (root === 'wallet') return 'prepaid'; // Previously saved Profile bookmarks.
  if (root === 'tax-reporting' && market !== 'VN') return 'analytics';
  if (root === 'ledger' && subroute === 'wallet' && !markets[market].wallet) return 'analytics';
  return !markets[market].wallet && ['payouts', 'withdraw', 'settlement', 'banks', 'khqr', 'share'].includes(root)
    ? 'analytics' : path;
}

export const languages: Record<Lang, string> = { km: 'ខ្មែរ', en: 'English', vi: 'Tiếng Việt', lo: 'ພາສາລາວ' };

export function isMarket(value: unknown): value is Market {
  return typeof value === 'string' && Object.hasOwn(markets, value);
}

export function languagesForMarket(market: Market): readonly [Lang, 'en'] {
  return [markets[market].lang, 'en'];
}

export function languageForMarket(market: Market, value: unknown): Lang {
  const allowed = languagesForMarket(market);
  return allowed.find(lang => lang === value) ?? allowed[0];
}

export function currencyForMarket(market: Market, value: unknown): Currency {
  const allowed: readonly Currency[] = markets[market].currencies;
  return allowed.find(currency => currency === value) ?? markets[market].currency;
}

export function demoPrice(usdCents: number, currency: Currency) {
  switch (currency) {
    case 'KHR': return Math.round(usdCents * 0.4) * 100;
    case 'VND': return usdCents * 250;
    case 'LAK': return usdCents * 220;
    default: return usdCents;
  }
}
