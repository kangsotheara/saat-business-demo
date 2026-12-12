import { lazy, useMemo, useState } from 'react';
import { List, Map as MapIcon } from 'lucide-react';
import { useApp } from './context';
import { artByKind, kinds } from './data';
import { displayDay, displaySync } from './i18n';
import { LocationMap } from './location-map';
import { canManageMachine, machineRole, ownsMachine } from './machine-access';
import { MachineCurrencySetting } from './machine-currency-setting';
import { MachinePaymentGateway } from './payment-gateway-screen';
import { WaterDetail, WaterMachineSettings } from './water-screen';
import { IceDetail, IceMachineSettings } from './ice-screen';
import { MachineScheduleSettings } from './machine-schedule-screen';
import { MachineServiceLinks } from './service-screen';
import { MachineOperationSettings } from './vending-controls';
import { EvDetail, EvMachineSettings } from './ev-screen';
import { isIceMachine } from './ice';
import { isWaterMachine } from './water';
import { machineLocationOverride, machineOperatingState } from './service';
import { MachineRevenueShare } from './revenue-share-screen';
import { markets } from './markets';
import { machineTransactions } from './machine-sales';
import { MachineDailySales } from './machine-sales-screen';
import type { Machine } from './models';
import { Badge, DataList, Empty, FilterBar, LinkButton, LocationName, MachineCard, MachineName, MapPin,
  Notice, ProductArt, Search, Section, Settings2 } from './ui';

const VendingMachinePanel = lazy(() => import('./coffee-noodle-screen').then(module => ({ default: module.VendingMachinePanel })));
const CoffeeMenuSettings = lazy(() => import('./coffee-noodle-screen').then(module => ({ default: module.CoffeeMenuSettings })));
const DetergentMachinePanel = lazy(() => import('./detergent-screen').then(module => ({ default: module.DetergentMachinePanel })));
const DetergentMenuSettings = lazy(() => import('./detergent-screen').then(module => ({ default: module.DetergentMenuSettings })));
const ChannelVendingPanel = lazy(() => import('./channel-vending-screen').then(module => ({ default: module.ChannelVendingPanel })));
const ChannelVendingSettings = lazy(() => import('./channel-vending-screen').then(module => ({ default: module.ChannelVendingSettings })));
const VendingCoolingStatus = lazy(() => import('./vending-cooling-screen').then(module => ({ default: module.VendingCoolingStatus })));
const VendingCoolingSettings = lazy(() => import('./vending-cooling-screen').then(module => ({ default: module.VendingCoolingSettings })));

export function Machines({ initial = '' }: { initial?: string }) {
  const { data, state, t, lang, go } = useApp();
  const pageSize = 12;
  const [status, setStatus] = useState(['online','offline','attention'].includes(initial) ? initial : 'all');
  const [kind, setKind] = useState<string>(kinds.find(item => item === initial) ?? 'all');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'list'|'map'>('list');
  const [limit, setLimit] = useState(pageSize);
  const queryText = query.trim().toLocaleLowerCase();
  const locations = useMemo(() => new Map(data.locations.map(location => [location.id, location])), [data.locations]);
  const totals = { all: data.machines.length, online: 0, offline: 0, attention: 0 };
  const filtered = data.machines.filter(machine => {
    totals[machine.status]++;
    if (machine.attention) totals.attention++;
    const location = machine.location ? locations.get(machine.location) : undefined;
    const locationName = machineLocationOverride(state, machine);
    const terms = [machine.name, machine.id, t(machine.kind), locationName, location?.name ?? t('unassignedLocation'), location?.km, ...(location?.address ?? [])].join(' ').toLocaleLowerCase();
    const matchStatus = status === 'all' || (status === 'attention' ? machine.attention : machine.status === status);
    return matchStatus && (kind === 'all' || machine.kind === kind) && terms.includes(queryText);
  });
  return <>
    <div className="card pad stack compact fleet-controls">
      <label className="search-field"><Search size={19}/><input type="search" aria-label={t('search')} placeholder={t('search')} value={query}
        onChange={event => { setQuery(event.target.value); setLimit(pageSize); }}/></label>
      <FilterBar value={status} options={Object.entries(totals).map(([value, count]) => ({ value, label: t(value) + ' (' + count + ')' }))}
        onChange={value => { setStatus(value); setLimit(pageSize); }}/>
      <div className="toolbar">
        <select aria-label={t('typeFilter')} value={kind} onChange={event => { setKind(event.target.value); setLimit(pageSize); }}>
          <option value="all">{t('allTypes')}</option>
          {kinds.filter(item => item === kind || data.machines.some(machine => machine.kind === item))
            .map(item => <option key={item} value={item}>{t(item)}</option>)}
        </select>
        <div className="view-switch"><button className={view==='list' ? 'selected' : ''} aria-pressed={view==='list'} onClick={() => setView('list')}><List size={16}/>{t('list')}</button><button className={view==='map' ? 'selected' : ''} aria-pressed={view==='map'} onClick={() => setView('map')}><MapIcon size={16}/>{t('map')}</button></div>
      </div>
    </div>
    <div className="section-note result-line"><span role="status">{filtered.length} {t('listResults')}</span><button className="plain-link" onClick={() => go('locations')}>{t('locations')}</button></div>
    {view === 'map' ? <LocationMap machines={filtered}/> : filtered.length ?
      <><div className="stack compact">{filtered.slice(0, limit).map(machine => <MachineCard key={machine.id} machine={machine}/>)}</div>
        {limit < filtered.length && <button className="secondary full" onClick={() => setLimit(current => current + pageSize)}>{t('more')}</button>}</> :
      <Empty action={<button className="secondary" onClick={() => { setQuery(''); setKind('all'); setStatus('all'); setLimit(pageSize); }}>{t('clear')}</button>}/>}
    <span className="sr-only" lang={lang}>{t('machines')}</span>
  </>;
}

export function MachineDetail({ id }: { id: string }) {
  const { data, t } = useApp();
  const machine = data.machines.find(item => item.id === id);
  if (!machine) return <Empty/>;
  const role = machineRole(machine);
  return <>
    {role !== 'owner' && <Notice tone="info"><strong>{t(role)}</strong><p>{t(role === 'manager' ? 'machineManagerAccess' : 'machineViewerAccess')}</p></Notice>}
    <MachineDetailContent machine={machine}/>
  </>;
}

function MachineDetailContent({ machine }: { machine: Machine }) {
  const { data, lang, t, today, operationTime, go, state } = useApp();
  const { id } = machine;
  if (isWaterMachine(machine)) return <WaterDetail machine={machine}/>;
  if (isIceMachine(machine)) return <IceDetail machine={machine}/>;
  if (machine.kind === 'ev') return <EvDetail machine={machine}/>;
  const menuVending = machine.kind === 'coffee' || machine.kind === 'noodle';
  const operation = machineOperatingState(state, machine, operationTime);
  const rows = machineTransactions(data.transactions, machine, today);
  const qty = rows.reduce((sum,row) => sum + (row.day === today ? row.quantity : 0),0);
  const value = (value: number | undefined, units: string) => value === undefined ? t('unavailable') : value + units;
  const reads: [string,string][] = [[t('quantity'),qty + ' ' + t('unit'+machine.kind[0].toUpperCase()+machine.kind.slice(1))]];
  if (machine.measure && machine.kind !== 'coffee') reads.push([t(machine.measure.code==='level' ? 'productLevel' : machine.measure.code),value(machine.measure.value,machine.measure.code==='power' ? ' kW' : machine.measure.code==='level' ? '%' : '')]);
  return <>
    <div className="card machine-hero">
      <ProductArt art={artByKind[machine.kind]} alt={t(machine.kind)}/>
      <div><div className="machine-status-badges"><Badge code={machine.status}/>{operation !== "operationOn" && <Badge code={operation}/>}</div><h2><MachineName machine={machine}/></h2><p><MapPin size={15}/> <LocationName id={machine.location}/></p><small>{machine.id} · {machine.currency}</small></div>
    </div>
    {machine.status==='offline' && <Notice>{t('offlineNotice')}</Notice>}
    {menuVending && <VendingMachinePanel machine={machine}/>}
    {machine.kind === 'detergent' && <DetergentMachinePanel key={id + '/' + state.market} machine={machine}/>}
    {machine.fullSizeVending?.cooling && <VendingCoolingStatus machine={machine}/>}
    {(machine.kind === 'mini' || machine.kind === 'snack') && <ChannelVendingPanel machine={machine}/>}
    {!menuVending && <MachineServiceLinks machineId={machine.id}/>}
    <MachineDailySales machine={machine} rows={rows} showEarnings={markets[state.market].wallet && ownsMachine(machine)}/>
    {!menuVending && <>
    <Section title={t('sensors')}><div className="card pad"><DataList entries={[...reads,[t('uptime'),value(machine.uptime,'%')],[t('synced'),displaySync(lang,machine.lastSync)]]}/></div></Section>
    <Section title={t('maintenance')}>
      <div className="card pad"><DataList entries={[[t('lastService'),machine.maintenance ? displayDay(lang,machine.maintenance.last) : t('unavailable')],[t('nextService'),machine.maintenance ? displayDay(lang,machine.maintenance.next) : t('unavailable')],[t('warranty'),displayDay(lang,machine.warrantyUntil)]]}/></div>
    </Section>
    </>}
    {canManageMachine(machine) && <button className="secondary full" onClick={() => go('machine-settings/'+id)}><Settings2 size={18}/>{t('settings')}</button>}
  </>;
}

export function MachineExtra({ id, viewerId }: { id: string; viewerId?: string }) {
  const { data, lang, state, t } = useApp();
  const machine = data.machines.find(machine => machine.id === id);
  if (!machine) return <Empty/>;
  if (!canManageMachine(machine)) return <Empty message={t('machineAccessRestricted')}/>;
  const owner = ownsMachine(machine);
  const split = owner && markets[state.market].revenueSplit;
  if (viewerId !== undefined) return split ? <MachineRevenueShare machine={machine} viewerId={viewerId}/> : <Empty/>;
  const controls = isWaterMachine(machine) ? <WaterMachineSettings machine={machine}/>
    : isIceMachine(machine) ? <IceMachineSettings machine={machine}/>
    : machine.kind === 'ev' ? <EvMachineSettings machine={machine}/>
    : machine.kind === 'coffee' ? <><CoffeeMenuSettings key={id + '/' + state.market} machine={machine}/><MachinePaymentGateway machineId={id}/></>
    : machine.kind === 'detergent' ? <><DetergentMenuSettings key={id + '/' + state.market} machine={machine}/><MachinePaymentGateway machineId={id}/></>
    : (machine.kind === 'mini' || machine.kind === 'snack') ? <><ChannelVendingSettings key={id + '/' + state.market + '/' + machine.currency} machine={machine}/><MachinePaymentGateway machineId={id}/></>
    : machine.kind === 'noodle' ? <div className="card pad"><LinkButton to={'machine-noodle/' + id} label={t('manageMenu')}/></div>
    : <><Section title={t('details')}><div className="card pad"><DataList entries={[[t('type'),t(machine.kind)],[t('locations'),<LocationName id={machine.location}/>],[t('currency'),machine.currency],[t('install'),displayDay(lang,machine.installed)],[t('warranty'),displayDay(lang,machine.warrantyUntil)]]}/></div></Section><MachinePaymentGateway machineId={machine.id}/></>;
  return <>
    <div className="card water-settings-title"><h2><MachineName machine={machine}/></h2><span>{id}</span></div>
    {!owner && <Notice tone="info"><strong>{t('manager')}</strong><p>{t('machineOwnerAccess')}</p></Notice>}
    {owner && <div className="card pad"><LinkButton to={'team/' + id} label={t('team')}/></div>}
    <MachineOperationSettings machine={machine}/>
    <MachineScheduleSettings machine={machine}/>
    {machine.fullSizeVending?.cooling && <VendingCoolingSettings machine={machine}/>}
    {owner && <MachineCurrencySetting key={id + '/' + state.market} machine={machine}/>}
    {controls}
    {split && <MachineRevenueShare machine={machine}/>}
  </>;
}
