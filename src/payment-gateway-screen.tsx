import { useState, type FormEvent } from 'react';
import { useApp } from './context';
import { ownsMachine } from './machine-access';
import { markets } from './markets';
import { getMachineGateway, isPaymentGateway, paymentGateways, setMachineGateway, type PaymentGateway } from './payment-gateways';
import { DataList, Field, LinkButton, Notice, Section } from './ui';

const gatewayOptions = Object.keys(paymentGateways).filter(isPaymentGateway);

export function PaymentGatewayDefault() {
  const { state, set, t, toast } = useApp();
  const saved = state.paymentGatewaySettings.defaultGateway;
  const [draft, setSelected] = useState<PaymentGateway>();
  const selected = draft ?? saved;
  if (!markets[state.market].paymentGateways) return <Notice tone="info">{t('gatewayCambodiaOnly')}</Notice>;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    set(old => markets[old.market].paymentGateways ? {
      ...old,
      paymentGatewaySettings: { ...old.paymentGatewaySettings, defaultGateway: selected },
    } : old);
    toast(t('saved'));
  }

  return <form className="card pad stack" onSubmit={save}>
    <Field label={t('gatewayAccountDefault')}>
      <select value={selected} onChange={event => {
        const gateway = event.target.value;
        if (isPaymentGateway(gateway)) setSelected(gateway);
      }}>
        {gatewayOptions.map(gateway => <option value={gateway} key={gateway}>{paymentGateways[gateway]}</option>)}
      </select>
    </Field>
    <p className="section-note">{t('gatewayDefaultHelp')}</p>
    <button className="primary" type="submit" disabled={selected === saved}>{t('gatewaySaveDefault')}</button>
    <p className="section-note">{t('gatewayDemoHelp')}</p>
  </form>;
}

export function MachinePaymentGateway({ machineId, canEdit = true }: { machineId: string; canEdit?: boolean }) {
  const { data, state, set, t, toast } = useApp();
  const machine = data.machines.find(item => item.id === machineId);
  const settings = state.paymentGatewaySettings;
  const override = settings.overrides[machineId];
  const saved = isPaymentGateway(override) ? override : '';
  const [draft, setSelected] = useState<PaymentGateway | ''>();
  const selected = draft ?? saved;
  if (!machine || !ownsMachine(machine) || !markets[state.market].paymentGateways) return null;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) return;
    set(old => markets[old.market].paymentGateways ? {
      ...old,
      paymentGatewaySettings: setMachineGateway(old.paymentGatewaySettings, machineId, selected),
    } : old);
    toast(t('saved'));
  }

  return <Section title={t('paymentGateway')} action={canEdit && <LinkButton label={t('gatewayManageDefault')} to="payment-gateway"/>}>
    <div className="card pad stack">
      <DataList entries={[
        [t('gatewayInUse'), paymentGateways[getMachineGateway(settings, machineId)]],
        [t('gatewaySource'), t(saved ? 'gatewayMachineOverride' : 'gatewayAccountDefault')],
      ]}/>
      {canEdit && <form className="stack" onSubmit={save}>
        <Field label={t('gatewayForThisMachine')}>
          <select value={selected} onChange={event => {
            const gateway = event.target.value;
            if (gateway === '' || isPaymentGateway(gateway)) setSelected(gateway);
          }}>
            <option value="">{t('gatewayUseDefault')} · {paymentGateways[settings.defaultGateway]}</option>
            {gatewayOptions.map(gateway => <option value={gateway} key={gateway}>{paymentGateways[gateway]}</option>)}
          </select>
        </Field>
        <button type="submit" className="primary" disabled={selected === saved}>{t('gatewaySaveMachine')}</button>
        <p className="section-note">{t('gatewayDemoHelp')}</p>
      </form>}
    </div>
  </Section>;
}
