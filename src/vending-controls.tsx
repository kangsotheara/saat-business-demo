import { useState, type FormEvent, type ReactNode } from 'react';
import { Power, TriangleAlert } from 'lucide-react';
import { useApp } from './context';
import { canManageMachine } from './machine-access';
import { artByKind } from './data';
import { displayDay, displaySync, locale } from './i18n';
import { filterDueStatus } from './machine-sales';
import type { Currency, Machine, VendingControls, WaterFilterStage } from './models';
import { DataList, Field, LinkButton, MachineLocation, MachineName, MapPin, ProductArt, Section, Settings2 } from './ui';
import { machineOperationEnabled, setMachineOperation } from './service';
import { parseFixedValue } from './water';
import { canEditMachinePrice, type TankReading } from './vending';

function vendingPrice(price: number, currency: Currency, language: string) {
  const places = currency === 'USD' ? 2 : 0;
  const amount = new Intl.NumberFormat(language, { minimumFractionDigits: places, maximumFractionDigits: places });
  return amount.format(price / 10 ** places) + ' ' + currency;
}

export function VendingHero({ machine, status, price, priceLabel, syncStamp = machine.lastSync, operatingDetails }: {
  machine: Machine; status: string; price: number; priceLabel: string; syncStamp?: string; operatingDetails?: ReactNode;
}) {
  const { go, lang, t } = useApp();
  return <div className="card water-hero">
    <div className="water-machine">
      <ProductArt art={artByKind[machine.kind]} alt={t(machine.kind)}/>
      <div>
        <h2><MachineName machine={machine}/></h2>
        <p><MapPin size={15}/><MachineLocation machine={machine}/></p>
        <small>{machine.id}</small>
      </div>
    </div>
    <div className={'water-status ' + status}>
      <Power size={19}/>
      <div><strong>{t(status)}</strong><small>{t('synced')} {displaySync(lang, syncStamp, Boolean(operatingDetails))}</small></div>
    </div>
    {operatingDetails}
    <div className="water-detail-price"><span>{t(priceLabel)}</span><strong>{vendingPrice(price, machine.currency, locale(lang))}</strong></div>
    {canManageMachine(machine) && <div>
      <button className="primary full" onClick={() => go('machine-settings/' + machine.id)}><Settings2 size={17}/>{t('settings')}</button>
    </div>}
  </div>;
}

export function TankStatus({ machine, tank, temperature }: { machine: Machine; tank: TankReading; temperature?: number }) {
  const { t, lang } = useApp();
  const ice = machine.kind === 'ice';
  const label = tank === 'unknown' ? 'unavailable' : tank === 'empty' ? 'tankEmptyReading' : ice ? 'icePresent' : 'waterPresent';
  const number = new Intl.NumberFormat(locale(lang), { maximumFractionDigits: 1 });
  return <>
    <DataList entries={[
      [t('evConnection'), t(machine.status)],
      [t(ice ? 'iceTank' : 'waterTank'), t(label)],
      ...(ice ? [[t('iceTankTemperature'), temperature === undefined ? t('unavailable') : number.format(temperature) + ' °C'] as [string, string]] : []),
    ]}/>
    <p className="section-note">{t('evSimulation')}</p>
  </>;
}

export function FilterServiceSchedule({ machineId, filters }: { machineId: string; filters: WaterFilterStage[] }) {
  const { data, t, lang, today } = useApp();
  const machine = data.machines.find(item => item.id === machineId);
  return <Section title={t('filterSchedule')} action={machine && canManageMachine(machine) && <LinkButton label={t('requestService')} to={'service/new/' + machineId}/>}>
    <ol className="card water-filters">
      {filters.map((stage, index) => {
        const due = filterDueStatus(stage.due, today);
        return <li key={stage.name}>
          <span className="water-stage-number">{index + 1}</span>
          <div><strong>{t(stage.name)}</strong><small>{t('filterReplaced')} {displayDay(lang, stage.replaced, true)}</small></div>
          <div className={'water-stage-date ' + due}><small>{due === 'filterOverdue' && <TriangleAlert size={13} aria-hidden="true"/>}{t(due)}</small><strong>{displayDay(lang, stage.due, true)}</strong></div>
        </li>;
      })}
    </ol>
  </Section>;
}

export function MachineOperationSettings({ machine }: { machine: Machine }) {
  const { state, set, t } = useApp();
  const enabled = machineOperationEnabled(state, machine);
  const preview = machine.preview?.operation === 'on' || machine.preview?.operation === 'off';
  const offline = machine.status === 'offline';
  const help = offline ? 'operationOffline' : preview ? 'operationPreview' : 'waterSettingsDemo';

  return <div className="card pad stack compact">
    <label className="machine-operation-toggle">
      <span><strong>{t('machineOperation')}</strong><small>{t(enabled ? 'operationOn' : 'operationOff')}</small></span>
      <input className="switch" role="switch" type="checkbox" checked={enabled} disabled={offline || preview}
        aria-label={t('machineOperation')} aria-describedby="machine-operation-help"
        onChange={event => {
          const checked = event.target.checked;
          set(old => old.market === state.market ? setMachineOperation(old, machine, checked) : old);
        }}/>
    </label>
    <p className="section-note" id="machine-operation-help">{t(help)}</p>
  </div>;
}

type ControlsDraft = Pick<VendingControls, 'locationName'> & { price: number };
export function VendingControlForm({ machine, saved, priceLabel, canEdit, onSave }: {
  machine: Machine; saved: ControlsDraft; priceLabel: string; canEdit: boolean; onSave: (draft: ControlsDraft) => void;
}) {
  const { data, lang, t } = useApp();
  const currency = machine.currency;
  const places = currency === 'USD' ? 2 : 0;
  const [draftPrice, setPrice] = useState<string>();
  const [draftLocation, setLocationName] = useState<string>();
  const price = draftPrice ?? (saved.price / 10 ** places).toFixed(places);
  const locationName = draftLocation ?? saved.locationName;
  const [error, setError] = useState(false);
  const location = data.locations.find(item => item.id === machine.location);
  const groupName = location ? (lang === 'km' ? location.km : location.name) : t('unassignedLocation');
  const priceEditable = canEditMachinePrice(machine);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = priceEditable ? parseFixedValue(price, places) : saved.price;
    if (amount === null || amount <= 0) {
      setError(true);
      return;
    }
    onSave({ price: amount, locationName });
    setError(false);
  }

  return <Section title={t('machineControls')}>
    {canEdit ? <form className="card pad stack" onSubmit={save}>
      {!priceEditable && <p className="section-note">{t('priceOffline')}</p>}
      <Field label={`${t(priceLabel)} · ${currency}`}>
        <input inputMode={places ? 'decimal' : 'numeric'} value={priceEditable ? price : (saved.price / 10 ** places).toFixed(places)} disabled={!priceEditable} required maxLength={12} onChange={event => {
          setPrice(event.target.value);
          setError(false);
        }}/>
      </Field>
      <Field label={t('machineLocationName')}>
        <input value={locationName} placeholder={groupName} maxLength={80} onChange={event => setLocationName(event.target.value)}/>
      </Field>
      <p className="section-note">{t('mapsGroup')} · {groupName}</p>
      {error && <p className="water-form-error" role="alert">{t('waterPriceInvalid')}</p>}
      <button className="primary" type="submit">{t('save')}</button>
    </form> : <div className="card pad"><DataList entries={[
      [t(priceLabel), vendingPrice(saved.price, currency, locale(lang))],
      [t('machineLocationName'), saved.locationName || groupName],
    ]}/></div>}
  </Section>;
}
