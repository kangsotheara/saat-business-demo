import { MachineLessons } from './lessons-screen';
import { lazy, useMemo, useState } from 'react';
import { useScreenState } from './screen-state';
import { machineCategory, type MachineCategory } from './fleet';
import { PageEnd } from './page-end';
import { MachineGroups } from './machine-groups';
import { Layers, List, Map as MapIcon, SlidersHorizontal, X } from 'lucide-react';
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
import { Badge, DataList, Empty, Field, FormSheet, LinkButton, LocationName, MachineCard, MachineName, MapPin,
  MachineSettingsButton, Notice, ProductArt, Search, Section } from './ui';

const VendingMachinePanel = lazy(() => import('./coffee-noodle-screen').then(module => ({ default: module.VendingMachinePanel })));
const CoffeeMenuSettings = lazy(() => import('./coffee-noodle-screen').then(module => ({ default: module.CoffeeMenuSettings })));
const DetergentMachinePanel = lazy(() => import('./detergent-screen').then(module => ({ default: module.DetergentMachinePanel })));
const DetergentMenuSettings = lazy(() => import('./detergent-screen').then(module => ({ default: module.DetergentMenuSettings })));
const ChannelVendingPanel = lazy(() => import('./channel-vending-screen').then(module => ({ default: module.ChannelVendingPanel })));
const ChannelVendingSettings = lazy(() => import('./channel-vending-screen').then(module => ({ default: module.ChannelVendingSettings })));
const VendingCoolingStatus = lazy(() => import('./vending-cooling-screen').then(module => ({ default: module.VendingCoolingStatus })));
const VendingCoolingSettings = lazy(() => import('./vending-cooling-screen').then(module => ({ default: module.VendingCoolingSettings })));

export function Machines({ initial = '' }: { initial?: string }) {
  const { data, state, t, lang, go, fleet } = useApp();
  const pageSize = 12;
  const categories = [...new Set(data.machines.map(machineCategory))];
  const x = words(lang);
  const categoryLabel = (category: MachineCategory) =>
    category === 'wash' ? x('washer') : ['bay', 'vacuum', 'dryer', 'gate', 'pump'].includes(category) ? x(category) : t(category);
  const defaults = { query: '', status: 'all', kind: 'all', location: 'all', role: 'all', view: !initial && categories.length > 1 ? 'categories' : 'list', limit: pageSize };
  const [filters, setFilters] = useScreenState('fleet', {
    ...defaults, status: ['online','offline','attention'].includes(initial) ? initial : 'all',
    kind: data.machines.some(m=>m.device===initial)?initial:kinds.find(item => item === initial) ?? 'all',
  });
  const { query, status, kind, location, role, view, limit } = filters;
  const update = (change: Partial<typeof filters>) => setFilters({ ...filters, limit: pageSize, ...change });
  function viewCategory(category: MachineCategory) {
    const next = { ...filters, kind: category, view: 'list', limit: pageSize };
    // A separate history entry keeps the expanded category and its scroll position on Back.
    if (initial === category) setFilters(next);
    go('machines/' + category, { controls: { fleet: next } });
  }
  const queryText = query.trim().toLocaleLowerCase();
  const locations = useMemo(() => new Map(data.locations.map(item => [item.id, item])), [data.locations]);
  const totals = { all: 0, online: 0, offline: 0, attention: 0 };
  const filtered = data.machines.filter(machine => {
    if ((role !== 'all' && machineRole(machine) !== role) || (kind !== 'all' && machineCategory(machine) !== kind) ||
      (location !== 'all' && (machine.location ?? '') !== location)) return false;
    if (queryText) {
      const site = machine.location ? locations.get(machine.location) : undefined;
      const name = machineLocationOverride(state, machine);
      const terms = [machine.name, machine.id, t(machine.kind), categoryLabel(machineCategory(machine)), name, site?.name ?? t('unassignedLocation'), site?.km, ...(site?.address ?? [])];
      if (!terms.join(' ').toLocaleLowerCase().includes(queryText)) return false;
    }
    totals.all++;
    totals[machine.status]++;
    const needsAction = fleet.issues.has(machine.id);
    if (needsAction) totals.attention++;
    return status === 'all' || (status === 'attention' ? needsAction : machine.status === status);
  });
  if (status === 'attention') {
    const priority = (item: Machine) => {
      if (!canManageMachine(item)) return 4;
      const issue = fleet.issues.get(item.id);
      if (item.status === 'offline') return 0;
      if (issue?.ticket) return 2;
      return issue?.reason === 'filterDueSoon' ? 3 : 1;
    };
    filtered.sort((a,b) => priority(a) - priority(b) || (fleet.issues.get(a.id)?.due ?? '').localeCompare(fleet.issues.get(b.id)?.due ?? ''));
  }
  const extraFilters = [role, kind, location].filter(item => item !== 'all').length;
  const [draft, setDraft] = useState<Pick<typeof filters, 'kind' | 'location' | 'role'> | null>(null);
  return <>
    <div className="stack fleet-controls">
      <div className="fleet-search-row">
        <label className="search-field"><Search size={19} aria-hidden="true"/><input type="search" aria-label={t('search')} placeholder={t('fleetPlaceholder')} value={query}
          onChange={event => update({ query: event.target.value })}/></label>
        <button type="button" className="fleet-filter-toggle" aria-haspopup="dialog" aria-expanded={draft !== null}
          aria-label={t('filters') + (extraFilters ? ' (' + extraFilters + ')' : '')}
          onClick={() => setDraft({ kind, location, role })}>
          <SlidersHorizontal size={19} aria-hidden="true"/>
          {extraFilters > 0 && <b>{extraFilters}</b>}
        </button>
      </div>
      <div className="segmented-tabs fleet-status" role="group" aria-label={t('filters')}>
        {Object.entries(totals).map(([value, count]) => (
          <button type="button" key={value} data-status={value} aria-pressed={status === value}
            aria-label={t(value) + ' ' + count} onClick={() => update({ status: value })}>
            <span>{t(value)}</span>
            <strong>{count}</strong>
          </button>
        ))}
      </div>
      <div className="segmented-tabs view-switch" role="group" aria-label={t('machines')}>
        {(['categories','list','map'] as const).map(mode => {
          const Icon = mode === 'categories' ? Layers : mode === 'list' ? List : MapIcon;
          return <button type="button" key={mode} aria-pressed={view === mode} onClick={() => setFilters({ ...filters, view: mode })}>
            <Icon size={17} aria-hidden="true"/>{t(mode)}
          </button>;
        })}
      </div>
    </div>
    {draft && <FormSheet title={t('filters')} icon={SlidersHorizontal} onCancel={() => setDraft(null)}>
      <form className="stack" onSubmit={event => {
        event.preventDefault();
        if (draft.kind !== kind || draft.location !== location || draft.role !== role) update(draft);
        setDraft(null);
      }}>
        <Field label={t('type')}>
          <select value={draft.kind} onChange={event => setDraft({ ...draft, kind: event.target.value })}>
            <option value="all">{t('allTypes')}</option>
            {categories.map(item => <option key={item} value={item}>{categoryLabel(item)}</option>)}
          </select>
        </Field>
        <Field label={t('fleetLocation')}>
          <select value={draft.location} onChange={event => setDraft({ ...draft, location: event.target.value })}>
            <option value="all">{t('allLocations')}</option>
            {data.locations.map(item => <option key={item.id} value={item.id}>{lang === 'km' ? item.km : item.name}</option>)}
            <option value="">{t('unassignedLocation')}</option>
          </select>
        </Field>
        <Field label={t('fleetRole')}>
          <select value={draft.role} onChange={event => setDraft({ ...draft, role: event.target.value })}>
            <option value="all">{t('allRoles')}</option>
            {['owner','manager','viewer'].map(item => <option key={item} value={item}>{t(item)}</option>)}
          </select>
        </Field>
        <div className="split-actions">
          <button type="button" className="secondary" onClick={() => setDraft({ kind: 'all', location: 'all', role: 'all' })}>{t('clear')}</button>
          <button type="submit" className="primary">{t('applyFilters')}</button>
        </div>
      </form>
    </FormSheet>}
    <div className="fleet-results">
      <span role="status">{filtered.length} {t(filtered.length === 1 ? 'singleResult' : 'listResults')}</span>
      {(extraFilters > 0 || queryText || status !== 'all') && <button type="button" className="fleet-clear" onClick={() => update({ ...defaults, view })}>
        <span><X size={14} aria-hidden="true"/>{t('clear')}</span>
      </button>}
    </div>
    {view === 'map' ? <LocationMap machines={filtered}/> :
      view === 'categories' && filtered.length > 0 ? <MachineGroups machines={filtered} label={categoryLabel} onViewMore={viewCategory}/> :
      filtered.length ? <><div className="stack compact">{filtered.slice(0, limit).map(machine => <MachineCard key={machine.id} machine={machine} actionable/>)}</div>
        {limit < filtered.length && <PageEnd limit={limit} onNext={() => update({ limit: limit + pageSize })}/>}</> :
      <Empty/>}
  </>;
}

import {words} from './owner-copy';
import {PlacementButton} from './owner';
export function MachineDetail({ id }: { id: string }) {
  const { data, t } = useApp();
  const machine = data.machines.find(item => item.id === id);
  if (!machine) return <Empty/>;
  const role = machineRole(machine);
  return <>
    {role !== 'owner' && <Notice tone="info"><strong>{t(role)}</strong><p>{t(role === 'manager' ? 'machineManagerAccess' : 'machineViewerAccess')}</p></Notice>}
    {role==='owner'&&<PlacementButton machine={machine}/>}
    <MachineLessons target={machine.device ?? machine.kind}/>
    <MachineDetailContent machine={machine}/>
  </>;
}

function MachineDetailContent({ machine }: { machine: Machine }) {
  const { data, lang, t, today, operationTime, state } = useApp();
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
      <MachineSettingsButton machine={machine}/>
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
