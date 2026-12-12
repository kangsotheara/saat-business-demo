import { useState } from 'react';
import { changeCashlessMachineCurrency } from './coffee-noodle';
import { useApp } from './context';
import { cambodiaMachineCurrencies, hasCambodiaBillAcceptor, supportsDualVendingCurrency, type CambodiaMachineCurrency } from './markets';
import type { Machine } from './models';
import { Field, Notice } from './ui';
import { useVending } from './use-vending';

export function VendingCurrencySetting({ currency, warning, onChange }: {
  currency: CambodiaMachineCurrency; warning: string; onChange: (currency: CambodiaMachineCurrency) => void;
}) {
  const { t } = useApp();
  const [pending, setPending] = useState<CambodiaMachineCurrency>();
  return <>
    <Field label={t('currency')}><select value={pending ?? currency} onChange={event => {
      const next = cambodiaMachineCurrencies.find(item => item === event.target.value);
      setPending(next === currency ? undefined : next);
    }}>{cambodiaMachineCurrencies.map(item => <option key={item} value={item}>{item}</option>)}</select></Field>
    {pending && <>
      <Notice>{t(warning)}</Notice>
      <div className="split-actions">
        <button className="secondary" onClick={() => setPending(undefined)}>{t('cancel')}</button>
        <button className="primary" onClick={() => {
          onChange(pending);
          setPending(undefined);
        }}>{t('confirmCurrency')}</button>
      </div>
    </>}
  </>;
}

export function MachineCurrencySetting({ machine }: { machine: Machine }) {
  const { state, t, toast } = useApp();
  const { update } = useVending();
  if (state.market !== 'KH') return null;
  if (hasCambodiaBillAcceptor(machine)) return <div className="card pad stack compact">
    <strong>{t('currency')} · KHR</strong>
    <small>{t('khrBillAcceptor')}</small>
  </div>;
  if (machine.kind === 'noodle' || !supportsDualVendingCurrency(machine, state.market)) return null;
  const currency = machine.currency === 'USD' ? 'USD' : 'KHR';
  return <div className="card pad stack compact">
    <VendingCurrencySetting currency={currency} warning={machine.kind === 'mini' ? 'miniCurrencyWarning' : 'cashlessCurrencyWarning'} onChange={next => {
      update(activity => changeCashlessMachineCurrency(activity, machine, state.market, next));
      toast(t('saved'));
    }}/>
  </div>;
}
