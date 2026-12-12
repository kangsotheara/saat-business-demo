import { Snowflake } from 'lucide-react';
import { MachineServiceLinks } from './service-screen';
import { useApp } from './context';
import { useDemoTelemetry } from './demo-telemetry';
import { iceSettingsForCurrency, iceStatus, saveIceControls, type IceMachine } from './ice';
import { locale } from './i18n';
import type { Market, IceSettings } from './models';
import { machineTransactions } from './machine-sales';
import { MachineDailySales } from './machine-sales-screen';
import { MachinePaymentGateway } from './payment-gateway-screen';
import { MeterReadings } from './meter-readings-screen';
import { Metric } from './ui';
import { FilterServiceSchedule, TankStatus, VendingControlForm, VendingHero } from './vending-controls';
import { machineOperatingState } from './service';
import { demoTankTelemetry, previewVendingControls } from './vending';

function icePreviewSettings(machine: IceMachine, market: Market, saved?: IceSettings) {
  const settings = iceSettingsForCurrency(machine, market, saved);
  const previewCurrency = machine.preview?.priceCurrency;
  const compatible = previewCurrency === machine.currency ||
    (!previewCurrency && (market !== 'KH' || machine.id !== 'SI-CM002'));
  const price = compatible ? machine.preview?.price : null;
  return previewVendingControls(machine, { ...settings, pricePerKg: price ?? settings.pricePerKg });
}

export function IceDetail({ machine }: { machine: IceMachine }) {
  const { data, lang, state, t, today, operationTime } = useApp();
  const live = useDemoTelemetry(machine);
  const reading = demoTankTelemetry(machine, live.seconds);
  const saved = icePreviewSettings(machine, state.market, state.iceSettingsByMarket[state.market]?.[machine.id]);
  const operation = machineOperatingState(state, machine, operationTime);
  const status = machine.status === 'online' && operation === 'operationScheduleOff'
    ? operation
    : iceStatus(machine, { ...saved, operationEnabled: operation === 'operationOn' }, reading.tank);
  const rows = machineTransactions(data.transactions, machine, today);
  const soldToday = rows.reduce((sum, row) => sum + (row.day === today ? row.quantity : 0), 0);
  const soldLifetime = rows.reduce((sum, row) => sum + row.quantity, 0);
  const number = new Intl.NumberFormat(locale(lang), { maximumFractionDigits: 2 });

  return <>
    <VendingHero machine={machine} status={status} price={saved.pricePerKg} priceLabel="icePrice"
      syncStamp={live.stamp} operatingDetails={<TankStatus machine={machine} {...reading}/>}/>
    <div className="metric-grid water-metrics">
      <Metric icon={Snowflake} value={number.format(soldToday) + ' ' + t('unitIce')} label={t('iceSoldToday')} color="blue"/>
      <Metric icon={Snowflake} value={number.format(soldLifetime) + ' ' + t('unitIce')} label={t('iceSoldLifetime')} color="mint"/>
    </div>
    <MachineServiceLinks machineId={machine.id}/>
    <MachineDailySales machine={machine} rows={rows}/>
    <MeterReadings machineId={machine.id}/>
    <FilterServiceSchedule machineId={machine.id} filters={machine.ice.filters}/>
  </>;
}

export function IceMachineSettings({ machine }: { machine: IceMachine }) {
  const { state, set, t, toast } = useApp();
  const market = state.market;
  const saved = icePreviewSettings(machine, market, state.iceSettingsByMarket[market]?.[machine.id]);

  function save({ price, locationName }: { price: number; locationName: string }) {
    set(old => {
      if (old.market !== market) return old;
      const entries = old.iceSettingsByMarket[market];
      const current = iceSettingsForCurrency(machine, market, entries?.[machine.id]);
      const next = saveIceControls(machine, current, { ...current, pricePerKg: price, locationName });
      return next ? { ...old, iceSettingsByMarket: { ...old.iceSettingsByMarket, [market]: { ...entries, [machine.id]: { ...next, priceCurrency: machine.currency } } } } : old;
    });
    toast(t('saved'));
  }

  return <>
    <VendingControlForm machine={machine} saved={{ ...saved, price: saved.pricePerKg }}
      priceLabel="icePrice" canEdit onSave={save}/>
    <MachinePaymentGateway machineId={machine.id}/>
  </>;
}
