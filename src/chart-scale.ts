import type { Currency } from './models.ts';

// Keep the plot in ledger units. Only the display labels convert cents to dollars.
export function reportChartScale(peak: number, currency: Currency, locale: string) {
  const amount = Math.max(1, peak);
  // Two equal intervals, rounded up so both ticks are whole ledger units.
  const step = 10 ** Math.max(0, Math.floor(Math.log10(amount)) - 1);
  const midpoint = Math.ceil(amount / (2 * step)) * step;
  const max = midpoint * 2;
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: false });
  const units = ['', 'K', 'M', 'B', 'T'];
  const ticks = [max, midpoint, 0].map(value => {
    const display = currency === 'USD' ? value / 100 : value;
    let index = 0;
    while (index < units.length - 1 && display >= 1000 ** (index + 1)) index++;
    return { value, label: format.format(display / 1000 ** index) + units[index] };
  });
  return { max, ticks };
}
