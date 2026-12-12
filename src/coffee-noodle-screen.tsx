import { useState, type FormEvent } from 'react';
import { ChartNoAxesColumnIncreasing, Coffee, Package, Plus, Settings2 } from 'lucide-react';
import { useApp } from './context';
import { canManageMachine, ownsMachine } from './machine-access';
import { asset } from './assets';
import { dateRange, formatMoney, offsetDay } from './data';
import { displayDay, translate } from './i18n';
import { demoPrice } from './markets';
import type { Machine } from './models';
import { machineOperatingState } from './service';
import { Empty, Field, FilterBar, LinkButton, LocationName, MachineName, Metric, Notice, Section } from './ui';
import { parseFixedValue } from './water';
import {
  availableCoffee, changeLockerCurrency, coffeeMenu, cupsRemaining, editLocker, linkCoffee, lockerCount,
  lockerSettings, maxCups, menuSales, saveCoffeeMenu,
  saveLockerSlot, saveNoodleItem, setCups, setLockerDoor, type LockerMenuItem,
} from './coffee-noodle';
import { useVending } from './use-vending';
import { MenuEditor } from './vending-menu-editor';
import { VendingCurrencySetting } from './machine-currency-setting';
import { DetergentReport } from './detergent-screen';
import './coffee-noodle.css';

export function VendingMachinePanel({ machine }: { machine: Machine }) {
  const { data, t, go, state, operationTime } = useApp();
  const { activity } = useVending();
  const reportRoute = 'machine-menu-report/' + machine.id;
  const coffee = machine.kind === 'coffee';
  const cabinet = coffee ? undefined : lockerSettings(activity, machine);
  const linked = coffee
    ? data.machines.filter(item => item.kind === 'noodle' && lockerSettings(activity, item).coffeeId === machine.id)
    : data.machines.filter(item => item.kind === 'coffee' && item.id === cabinet?.coffeeId);
  const stocked = cabinet?.slots.filter(slot => slot?.stocked).length ?? 0;
  return <Section title={t(coffee ? 'coffeeVending' : 'noodle')} action={<LinkButton to={reportRoute} label={t('menuSales')}/>}>
    {coffee ? <CupControls machine={machine}/> : <div className="card pad stack compact">
      <div className="vending-panel-head"><div><strong>{stocked} / {cabinet?.slots.length}</strong><small>{t('stockedLockers')}</small></div>
        {canManageMachine(machine) && <button className="secondary" onClick={() => go('machine-noodle/' + machine.id)}><Settings2 size={17}/>{t('manageLocker')}</button>}</div>
    </div>}
    <div className="card pad stack compact">
      <strong>{t(coffee ? 'linkedLockers' : 'hotWaterSource')}</strong>
      {linked.length ? <ul className="vending-links">{linked.map(item => <li key={item.id}>
        <LinkButton to={'machine/' + item.id} label={item.name + ' · ' + item.id}/>
        <small><LocationName id={item.location}/>{!coffee && ' · ' + t(item.status === 'online' &&
          machineOperatingState(state, item, operationTime) === 'operationOn' ? 'hotWaterOnline' : 'hotWaterUnavailable')}</small>
      </li>)}</ul> : <small>{t(!coffee && cabinet?.coffeeId ? 'hotWaterUnavailable' : coffee ? 'noLinkedLockers' : 'standaloneLocker')}</small>}
      {coffee && linked.length === 0 && <LinkButton to="machines/noodle" label={t('browseNoodleLockers')}/>}
    </div>
  </Section>;
}

function CupControls({ machine }: { machine: Machine }) {
  const { t, toast } = useApp();
  const { activity, update } = useVending();
  const [count, setCount] = useState<string>();
  const [error, setError] = useState(false);
  const cups = cupsRemaining(activity, machine);
  const editable = canManageMachine(machine);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editable) return;
    const next = parseFixedValue(count ?? String(cups), 0);
    if (next === null || next > maxCups) { setError(true); return; }
    update(activity => setCups(activity, machine, next));
    setCount(undefined);
    setError(false);
    toast(t('cupsSaved'));
  }
  return <div className="card pad stack compact">
    <div className="vending-panel-head"><div><strong>{cups}</strong><small>{t('cupsRemaining')}</small></div>
      <Coffee size={24} aria-hidden="true"/></div>
    {editable && <form className="vending-inline-form" onSubmit={save}>
      <Field label={t('countCups')}><input inputMode="numeric" maxLength={5} value={count ?? String(cups)} onChange={event => { setCount(event.target.value); setError(false); }}/></Field>
      <button className="secondary" type="submit">{t('saveCups')}</button>
    </form>}
    {error && <Notice>{t('invalidCupCount')}</Notice>}
  </div>;
}

export function MachineMenuReport({ id }: { id: string }) {
  const { data, t, today, lang } = useApp();
  const { activity } = useVending();
  const [period, setPeriod] = useState('week');
  const machine = data.machines.find(item => item.id === id);
  if (machine?.kind === 'detergent') return <DetergentReport machine={machine}/>;
  if (!machine || (machine.kind !== 'coffee' && machine.kind !== 'noodle')) return <Empty/>;
  const coffee = machine.kind === 'coffee';
  const menu = coffee
    ? coffeeMenu.map(item => ({ id: item.id, name: activity.coffeeMenus?.[id]?.[item.id]?.name ?? translate(lang, item.name) }))
    : lockerSettings(activity, machine).menu;
  const dates: [string, string] = period === 'last30' ? [offsetDay(today, -29), today] : dateRange(period, today);
  const rows = menuSales(data.transactions, machine, menu, dates);
  const top = rows.find(row => row.id && row.quantity > 0);
  const gross = rows.reduce((sum, row) => sum + row.gross, 0);
  const units = rows.reduce((sum, row) => sum + row.quantity, 0);
  return <>
    <div className="card pad"><strong><MachineName machine={machine}/></strong><p className="section-note">{machine.id} · {machine.currency} · {displayDay(lang, dates[0], true)} – {displayDay(lang, dates[1], true)}</p></div>
    <FilterBar value={period} onChange={setPeriod} options={['today','week','last30'].map(value => ({ value, label:t(value) }))}/>
    <div className="metric-grid machine-sales-metrics">
      <Metric icon={coffee ? Coffee : Package} value={units} label={t('unitsSold')} color="mint"/>
      <Metric icon={ChartNoAxesColumnIncreasing} value={formatMoney(gross, machine.currency)} label={t('gross')} color="blue"/>
    </div>
    <Section title={t('menuRanking')}>
      {top && <Notice tone="info">{t('topSeller')} · {top.name} · {top.quantity} {t('unitsSold')}</Notice>}
      {rows.length ? <ol className="card pad vending-ranking">
        {rows.map(row => <li key={row.id || 'unidentified'}>
          <div className="vending-ranked-title"><strong>{coffee && row.id ? row.id + ' · ' : ''}{row.name || t('unidentifiedMenu')}</strong><strong>{row.quantity}</strong></div>
          <div className="vending-ranked-detail"><span>{formatMoney(row.gross, machine.currency)}</span>
            <span className="progress"><span style={{ width: (row.quantity / Math.max(1, rows[0].quantity) * 100) + '%' }}/></span>
          </div>
        </li>)}
      </ol> : <Empty message={t('noNoodleSales')}/>}
      <p className="section-note">{t('vendingReportDemo')}</p>
    </Section>
  </>;
}

function HotWaterPicker({ machines, value, onChange }: { machines: Machine[]; value: string; onChange: (id: string) => void }) {
  const { t, data, lang } = useApp();
  const locationName = (id: string | null) => {
    const location = data.locations.find(item => item.id === id);
    return location ? (lang === 'km' ? location.km : location.name) : t('unassignedLocation');
  };
  return <Field label={t('hotWaterSource')}><select value={value} onChange={event => onChange(event.target.value)}>
    <option value="">{t('standaloneLocker')}</option>
    {value && !machines.some(item => item.id === value) && <option value={value}>{value} · {t('unavailable')}</option>}
    {machines.map(item => <option key={item.id} value={item.id}>{item.id} · {locationName(item.location)}</option>)}
  </select></Field>;
}

export function NoodleLockerSettings({ id }: { id: string }) {
  const { data, t, toast } = useApp();
  const { activity, update } = useVending();
  const [editing, setEditing] = useState<string>();
  const machine = data.machines.find(item => item.id === id && item.kind === 'noodle');
  if (!machine || !canManageMachine(machine)) return <Empty/>;
  const cabinet = lockerSettings(activity, machine);
  const currency = machine.currency === 'USD' ? 'USD' : 'KHR';
  const coffee = availableCoffee(activity, id, data.machines.filter(item => canManageMachine(item) || item.id === cabinet.coffeeId));
  const editingItem = cabinet.menu.find(item => item.id === editing);
  const saveItem = (item: LockerMenuItem) => {
    update(activity => editLocker(activity, machine, locker => saveNoodleItem(locker, item)));
    setEditing(undefined);
    toast(t('noodleMenuSaved'));
  };
  return <>
    <div className="card pad stack compact"><div className="vending-panel-head">
      <div><strong><MachineName machine={machine}/></strong><small>{machine.id} · {lockerCount(machine, cabinet)} {t('lockerSlots')}</small></div>
      <LinkButton to={'machine-menu-report/' + id} label={t('menuSales')}/>
    </div>
      {ownsMachine(machine) && <VendingCurrencySetting currency={currency} warning="lockerCurrencyWarning" onChange={next => {
        update(activity => changeLockerCurrency(activity, machine, next));
        setEditing(undefined);
      }}/>}
      <HotWaterPicker machines={coffee} value={cabinet.coffeeId ?? ''} onChange={coffeeId => {
        if (coffeeId && !coffee.some(item => item.id === coffeeId && canManageMachine(item))) return;
        update(activity => linkCoffee(activity, machine, coffeeId || undefined, data.machines));
        toast(t('hotWaterSaved'));
      }}/>
      <p className="section-note">{t('hotWaterDemoHint')}</p>
    </div>
    <Section title={t('noodleMenu')} action={editing === undefined ? <button className="text-button" onClick={() => setEditing('new')}><Plus size={16}/>{t('addMenuItem')}</button> : undefined}>
      {editing !== undefined && <MenuEditor key={editing + currency} allowDiscount item={editingItem} machine={machine} onSave={saveItem} onCancel={() => setEditing(undefined)}/>}
      {cabinet.menu.length ? <ul className="card pad vending-links vending-menu-list">
        {cabinet.menu.map(item => <MenuRow key={item.id} item={item} machine={machine} onEdit={() => setEditing(item.id)}/>)}
      </ul> : editing === undefined && <Empty message={t('addFirstNoodle')}/>}
    </Section>
    <Section title={t('lockerSlots')}>
      <p className="section-note">{t('lockerDoorDemo')}</p>
      <ul className="vending-slots">
        {cabinet.slots.map((slot, index) => <li className="card pad stack compact" key={index}>
          <div className="vending-slot-title"><strong>{t('lockerSlot')} {index + 1}</strong><small className={slot?.unlocked ? 'in-stock' : ''}>{t(slot?.unlocked ? 'lockerUnlocked' : 'lockerLocked')}</small></div>
          <Field label={t('menuAssignment') + ' ' + (index + 1)}>
            <select value={slot?.menuId ?? ''} onChange={event => {
              const menuId = event.target.value || undefined;
              update(activity => editLocker(activity, machine, locker =>
                saveLockerSlot(locker, index, { ...locker.slots[index], menuId, stocked: false })));
            }}>
              <option value="">{t('noMenuAssigned')}</option>
              {cabinet.menu.map(item => <option key={item.id} value={item.id} disabled={item.price === null && slot?.menuId !== item.id}>{item.name}{item.price === null && ' · ' + t('priceRequired')}</option>)}
            </select>
          </Field>
          <div className="vending-slot-actions">
            <button className="secondary" disabled={machine.status !== 'online'} aria-label={t(slot?.unlocked ? 'lockLocker' : 'unlockLocker') + ' ' + (index + 1)} onClick={() => {
              update(activity => setLockerDoor(activity, machine, index, !slot?.unlocked));
            }}>{t(slot?.unlocked ? 'lockLocker' : 'unlockLocker')}</button>
            {slot?.menuId && <button className="secondary" onClick={() => update(activity => editLocker(activity, machine, locker => {
              const current = locker.slots[index];
              return current?.menuId ? saveLockerSlot(locker, index, { ...current, stocked: !current.stocked }) : locker;
            }))}>{t(slot.stocked ? 'markEmpty' : 'loadOne')}</button>}
          </div>
          <small>{t(slot?.stocked ? 'lockerStocked' : 'lockerEmpty')}</small>
        </li>)}
      </ul>
    </Section>
  </>;
}

export function CoffeeMenuSettings({ machine }: { machine: Machine }) {
  const { t, lang, toast } = useApp();
  const { activity, update } = useVending();
  const [editing, setEditing] = useState<string>();
  return <Section title={t('manageMenu')}>
    {coffeeMenu.map(drink => {
      const originalName = translate(lang, drink.name);
      const defaultPrice = demoPrice(drink.cents, machine.currency);
      const override = activity.coffeeMenus?.[machine.id]?.[drink.id];
      const item = {
        id: drink.id, name: override?.name ?? originalName, price: override?.price === undefined ? defaultPrice : override.price,
        image: override?.image,
      };
      const fallback = asset('/media/coffee/' + drink.id + '.jpg');
      return editing === drink.id
        ? <MenuEditor key={item.id} item={item} machine={machine} defaultPrice={defaultPrice} fallback={fallback} onCancel={() => setEditing(undefined)} onSave={next => {
          if (next.price === null) return;
          const { name, price, image } = next;
          update(activity => saveCoffeeMenu(activity, machine, item.id, {
            name: name.trim() === originalName ? undefined : name,
            price: price === defaultPrice ? undefined : price,
            image,
          }));
          setEditing(undefined);
          toast(t('coffeeMenuSaved'));
        }}/>
        : <ul className="card pad vending-links vending-menu-list" key={item.id}>
          <MenuRow item={item} machine={machine} fallback={fallback} defaultPrice={defaultPrice} onEdit={() => setEditing(item.id)}/>
        </ul>;
    })}
  </Section>;
}

function MenuRow({ item, machine, fallback, defaultPrice, onEdit }: { item: LockerMenuItem; machine: Machine; fallback?: string; defaultPrice?: number; onEdit: () => void }) {
  const { t } = useApp();
  const image = item.image ?? fallback;
  return <li>
    <div className="menu-row">
      {image && <img className="menu-thumb" src={image} alt=""/>}
      <div><strong>{item.name}</strong><small>{item.price === null ? t('priceRequired') : formatMoney(item.price, machine.currency)}
        {item.discountPrice !== undefined && ' · ' + t('discountPrice') + ' ' + formatMoney(item.discountPrice, machine.currency)}</small>
        {defaultPrice !== undefined && <small>{item.id} · {t('platformPrice')} {formatMoney(defaultPrice, machine.currency)}</small>}</div>
    </div>
    <button className="text-button" aria-label={t('edit') + ' ' + item.name} onClick={onEdit}>{t('edit')}</button>
  </li>;
}

