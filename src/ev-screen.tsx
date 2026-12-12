import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Bolt, Radio, Square, Zap } from 'lucide-react';
import { MachineServiceLinks } from './service-screen';
import { useApp } from './context';
import { canManageMachine } from './machine-access';
import { useDemoTelemetry } from './demo-telemetry';
import { formatMoney } from './data';
import { configuredEvPrice, demoEvTelemetry, evSessionRevenue, saveEvTariff } from './ev';
import { locale } from './i18n';
import { machineTransactions } from './machine-sales';
import { MachineDailySales } from './machine-sales-screen';
import { MachinePaymentGateway } from './payment-gateway-screen';
import type { Currency, Machine } from './models';
import { DataList, Field, Notice, Section } from './ui';
import { machineOperatingState } from './service';
import { VendingHero } from './vending-controls';
import { parseFixedValue } from './water';
import { canEditMachinePrice } from './vending';

export function EvDetail({ machine }: { machine: Machine }) {
  const { data, state, lang, t, today, operationTime } = useApp();
  const { seconds, stamp } = useDemoTelemetry(machine);
  const operation = machineOperatingState(state, machine, operationTime);
  const operationEnabled = operation === 'operationOn';
  const chargingPreview = machine.status === 'online' && operationEnabled && machine.preview?.chargerState === 'evCharging';
  const [previewStart, setPreviewStart] = useState<number>();
  if (chargingPreview !== (previewStart !== undefined)) setPreviewStart(chargingPreview ? seconds : undefined);
  const [testCharge, setTestCharge] = useState<{ startedAt: number; stoppedAt?: number }>();
  const simulatedState = machine.preview?.chargerState;
  const canTestCharge = canManageMachine(machine) && machine.status === 'online' && operationEnabled && (!simulatedState || simulatedState === 'auto');
  if (testCharge && !canTestCharge) setTestCharge(undefined);
  const activeTest = testCharge && canTestCharge ? testCharge : undefined;
  const testCharging = Boolean(activeTest && activeTest.stoppedAt === undefined);
  const live = demoEvTelemetry(machine, seconds, operationEnabled, {
    previewElapsedSeconds: seconds - (previewStart ?? seconds),
    testCharge: activeTest && {
      elapsedSeconds: (activeTest.stoppedAt ?? seconds) - activeTest.startedAt,
      finished: !testCharging,
    },
  });
  const { session } = live;
  const status = live.status === 'operationOff' ? operation : live.status;
  const rows = machineTransactions(data.transactions, machine, today);
  const number = new Intl.NumberFormat(locale(lang), { maximumFractionDigits: 2 });
  const energyNumber = new Intl.NumberFormat(locale(lang), { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const price = configuredEvPrice(machine, state.market, state.evPricesByMarket[state.market]?.[machine.id]);
  return <>
    <VendingHero machine={machine} status={status} price={price} priceLabel="evPrice" syncStamp={stamp} operatingDetails={<>
        <SessionRevenue key={activeTest ? 'test-' + activeTest.startedAt : 'auto'} energy={session?.energy} price={price} currency={machine.currency}
          charging={live.status === 'evCharging'} testCharging={testCharging} onTest={canTestCharge ? () => {
            setTestCharge(testCharging && activeTest ? { ...activeTest, stoppedAt: seconds } : { startedAt: seconds });
          } : undefined}/>
        <span className="section-note"><Radio size={15}/>{t('evSimulation')}</span>
        <DataList entries={[
          [t('evConnection'), t(machine.status)], [t('evConnector') + ' 1', t(live.connector ?? 'unavailable')],
          [t('evPower'), session ? number.format(session.power) + ' kW' : t('unavailable')],
          [t('evSessionEnergy'), session ? energyNumber.format(session.energy) + ' kWh' : t('unavailable')],
          [t('evSessionTime'), session ? Math.floor(session.seconds / 60) + ':' + String(session.seconds % 60).padStart(2, '0') : t('unavailable')],
        ]}/>
        {live.status === 'evFault' && <Notice tone="danger">{t('evFaultHelp')}</Notice>}
      </>}/>
    <MachineServiceLinks machineId={machine.id}/>
    <MachineDailySales machine={machine} rows={rows}/>
  </>;
}

function SessionRevenue({ energy, price, currency, charging, testCharging, onTest }: {
  energy?: number; price: number; currency: Currency; charging: boolean; testCharging: boolean; onTest?: () => void;
}) {
  const { t } = useApp();
  const amount = energy === undefined ? undefined : evSessionRevenue(energy, price);
  const [last, setLast] = useState({ amount, price, increase: 0 });
  if (last.amount !== amount || last.price !== price) {
    const increase = amount !== undefined && last.amount !== undefined && last.price === price
      ? Math.max(0, amount - last.amount) : 0;
    setLast({ amount, price, increase });
  }
  const increase = charging ? last.increase : 0;

  return <section className={'ev-session-revenue' + (charging ? ' is-charging' : '')}>
    <div className="ev-session-revenue-heading">
      <h3>{t('evSessionRevenue')}</h3>
      {charging && <span className="ev-revenue-live"><span aria-hidden="true"/>{t('evRevenueLive')}</span>}
    </div>
    {amount === undefined ? <small>{t('evRevenueIdle')}</small> : <>
      <div className="ev-session-revenue-values">
        <strong key={amount}>{formatMoney(amount, currency)}</strong>
        {increase > 0 && <span className="ev-revenue-increase" key={amount + '-increase'}><ArrowUpRight size={15} aria-hidden="true"/>+{formatMoney(increase, currency)}</span>}
      </div>
      <small>{t('evRevenueEstimate')}</small>
    </>}
    {onTest && <button className="secondary ev-revenue-test" type="button" onClick={onTest}>
      {testCharging ? <Square size={14} aria-hidden="true"/> : <Zap size={15} aria-hidden="true"/>}
      {t(testCharging ? 'evStopTestCharge' : 'evStartTestCharge')}
    </button>}
  </section>;
}

export function EvMachineSettings({ machine }: { machine: Machine }) {
  const { state, set, toast, t } = useApp();
  const market = state.market;
  const configured = configuredEvPrice(machine, market, state.evPricesByMarket[market]?.[machine.id]);
  const priceEditable = canEditMachinePrice(machine);
  const decimals = machine.currency === 'USD' ? 2 : 0;
  const [draft, setValue] = useState<string>();
  const value = draft ?? (configured / 10 ** decimals).toFixed(decimals);
  const [error, setError] = useState(false);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!priceEditable) return;
    const tariff = saveEvTariff(machine, parseFixedValue(value, decimals));
    if (!tariff) { setError(true); return; }
    set(old => old.market !== market ? old : {
      ...old, evPricesByMarket: {
        ...old.evPricesByMarket, [market]: { ...old.evPricesByMarket[market], [machine.id]: tariff },
      },
    });
    toast(t('saved'));
  }

  return <>
    <Section title={t('machineControls')}>
      <form className="card pad stack" onSubmit={save}>
        <div className="section-note"><Bolt size={16}/>{formatMoney(configured, machine.currency)} / kWh</div>
        <Field label={t('evPrice') + ' · ' + machine.currency}><input required maxLength={12} inputMode={decimals ? 'decimal' : 'numeric'} disabled={!priceEditable}
          value={priceEditable ? value : (configured / 10 ** decimals).toFixed(decimals)}
          onChange={event => { setValue(event.target.value); setError(false); }}/></Field>
        {error && <p className="water-form-error" role="alert">{t('waterPriceInvalid')}</p>}
        {priceEditable ? <button type="submit" className="primary"><Zap size={17}/>{t('save')}</button> : <p className="section-note">{t('priceOffline')}</p>}
      </form>
    </Section>
    <MachinePaymentGateway machineId={machine.id}/>
  </>;
}
