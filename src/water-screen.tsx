import { Recycle } from 'lucide-react';
import { MachineServiceLinks } from './service-screen';
import { useApp } from './context';
import { canManageMachine } from './machine-access';
import { useDemoTelemetry } from './demo-telemetry';
import { locale } from './i18n';
import { Droplet, Metric, Notice, Section } from './ui';
import { marketWaterSettings, previewWaterSettings, saveWaterControls, waterStatus, type WaterMachine } from './water';
import { MachinePaymentGateway } from './payment-gateway-screen';
import { machineTransactions } from './machine-sales';
import { MachineDailySales } from './machine-sales-screen';
import { MeterReadings } from './meter-readings-screen';
import { FilterServiceSchedule, TankStatus, VendingControlForm, VendingHero } from './vending-controls';
import { machineOperatingState } from './service';
import { demoTankTelemetry } from './vending';

export function WaterDetail({ machine }: { machine: WaterMachine }) {
  const { data, lang, state, t, today, operationTime } = useApp();
  const market = state.market;
  const live = useDemoTelemetry(machine);
  const reading = demoTankTelemetry(machine, live.seconds);
  const saved = previewWaterSettings(machine, market, state.waterSettingsByMarket[market]?.[machine.id]);
  const operation = machineOperatingState(state, machine, operationTime);
  const status = machine.status === 'online' && operation === 'operationScheduleOff'
    ? operation
    : waterStatus(machine, { ...saved, operationEnabled: operation === 'operationOn' }, reading.tank);
  const rows = machineTransactions(data.transactions, machine, today);
  const litres = rows.reduce((sum, row) => sum + row.quantity, 0);
  const number = new Intl.NumberFormat(locale(lang), { maximumFractionDigits: 2 });

  return <>
    <VendingHero machine={machine} status={status} price={saved.pricePerLitre} priceLabel="waterPrice"
      syncStamp={live.stamp} operatingDetails={<TankStatus machine={machine} tank={reading.tank}/>}/>
    <MachineServiceLinks machineId={machine.id}/>
    <MachineDailySales machine={machine} rows={rows}/>
    <Section title={t('lifetimeTotals')}>
      <div className="metric-grid water-metrics water-lifetime">
        <Metric icon={Droplet} value={number.format(litres) + ' ' + t('unitWater')} label={t('waterQty')} color="blue"/>
        <Metric icon={Recycle} value={number.format(Math.floor(litres * 2))} label={t('plasticSaved')} foot={t('bottleEquivalent')} color="mint"/>
      </div>
    </Section>
    <MeterReadings machineId={machine.id}/>
    <FilterServiceSchedule machineId={machine.id} filters={machine.water.filters}/>
  </>;
}

export function WaterMachineSettings({ machine }: { machine: WaterMachine }) {
  const { state, set, t, toast } = useApp();
  const market = state.market;
  const saved = previewWaterSettings(machine, market, state.waterSettingsByMarket[market]?.[machine.id]);
  const canEdit = machine.water.ownerCanEditSettings && canManageMachine(machine);

  function save({ price, locationName }: { price: number; locationName: string }) {
    set(old => {
      if (!canEdit || old.market !== market) return old;
      const entries = old.waterSettingsByMarket[market];
      const current = marketWaterSettings(machine, market, entries?.[machine.id]);
      const next = saveWaterControls(machine, current, { ...current, pricePerLitre: price, locationName });
      return next ? { ...old, waterSettingsByMarket: { ...old.waterSettingsByMarket, [market]: { ...entries, [machine.id]: next } } } : old;
    });
    toast(t('saved'));
  }

  return <>
    {!canEdit && <Notice tone="info">{t('platformSettingsLock')}</Notice>}
    <VendingControlForm machine={machine} saved={{ ...saved, price: saved.pricePerLitre }}
      priceLabel="waterPrice" canEdit={canEdit} onSave={save}/>
    <MachinePaymentGateway machineId={machine.id} canEdit={canEdit}/>
  </>;
}
