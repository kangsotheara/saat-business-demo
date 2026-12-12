import { useApp } from './context';
import { emptyVendingActivity, type VendingActivity } from './coffee-noodle';

export function useVending() {
  const { state, set } = useApp();
  const market = state.market;
  const activity = state.vendingByMarket[market] ?? emptyVendingActivity;
  const update = (change: (activity: VendingActivity) => VendingActivity) => set(old => {
    if (market !== old.market) return old;
    const previous = old.vendingByMarket[market] ?? emptyVendingActivity;
    const next = change(previous);
    return next === previous ? old : { ...old, vendingByMarket: { ...old.vendingByMarket, [market]: next } };
  });
  return { activity, update };
}
