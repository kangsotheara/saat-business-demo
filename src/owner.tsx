import { activationDevice } from './universal-qr';
import { sendConsultation } from './sales-agent';
import { Recipient } from './sales-agent-screen';
import { MachineLessons } from './lessons-screen';
import { machineOperatingState } from './service';
import { useState, useRef } from 'react';
import { useScreenState } from './screen-state';
import {
  businessChoices,
  selectedMachines,
  machineOptions,
  preset,
  consultation,
  type PlanCounts,
  type PlanBusiness,
  type PlanDevice,
  type PlanLine,
} from './setup-plan';
import './setup-plan.css';
import './reports-screen.css';
import {
  Banknote, CalendarDays, ChevronLeft, ReceiptText,
  Calculator,
  ClipboardList,
  Minus,
  Wind,
  Zap,
  Headphones,
  Package,
  X,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Coffee,
  Car,
  Droplets,
  Fuel,
  LayoutGrid,
  MapPin,
  Plus,
  PlugZap,
  Settings2,
  ShoppingBag,
  Snowflake,
  Store,
  SquareParking,
  WashingMachine,

  Layers,
  ArrowRightLeft,
  Gauge,
  Wallet,
} from 'lucide-react';
import { useApp } from './context';
import { formatMoney, minuteLabel, total, artByKind } from './data';
import { displayDay, displayMonth } from './i18n';
import { CurrencyPicker, LocationName, ProductArt, MachineName, Field } from './ui';
import { storeText } from './store-copy';
import { words } from './owner-copy';
import { preferences, configure, isUnit, type Unit } from './workspaces';
import {
  addBranch,
  businessFor,
  connect,
  edit,
  forecast,
  kindFor,
  kits,
  launch,
  locationRecord,
  moneyInput,
  recordedCosts,
  pathFor,
  register,
  templates,
  templateFor,
  transfer,
  unitSites,
  type Area,
  type Template,
  type Device,
} from './portfolio';
import { readReportScope } from './business-report';
import type { Machine, Transaction, Currency } from './models';
import type { DemoState } from './service';
import { ownerTransactions } from './machine-access';

const icons = {
  home: Store,
  overview: LayoutGrid,
  water: Droplets,
  ice: Snowflake,
  wash: WashingMachine,
  ev: PlugZap,
  car: Car,
  petrol: Fuel,
  parking: SquareParking,
  cafe: Coffee,
  custom: Layers,
};
function useOwner() {
  const app = useApp(),
    { lang, state, t, all, area, site } = app;
  const x = words(lang),
    l = storeText(lang),
    r = register(state);
  const { enabled, primary } = preferences(state);
  const title = (id: Area) => {
    if (id === 'overview') return l('overview');
    const template = templateFor(r, id);
    return (
      r.units[id]?.name ||
      (id === 'home' ? x(state.firstWater === state.market ? 'water' : 'vending') : x(template ?? 'custom'))
    );
  };
  const icon = (id: Area) =>
    id === 'overview' || id === 'home' ? icons[id] : icons[templateFor(r, id) ?? 'custom'];
  const sites = unitSites(r, enabled, area, all);
  const label = (d: string) =>
    d === 'powerMeter' || d === 'waterMeter'
      ? l(d)
      : d === 'wash'
        ? x('washer')
        : ['dryer', 'bay', 'pump', 'gate', 'vacuum'].includes(d)
          ? x(d)
          : t(d);
  const money = (n: number) => formatMoney(n, state.currency);
  return { ...app, x, l, r, enabled, primary, title, icon, sites, label, money };
}
export function WorkspaceBar() {
  const { area, go, site, set, title, icon, l, x, t, sites } = useOwner();
  const Icon = icon(area);
  return (
    <div className="scope3">
      <div className="workspace-line">
        <button
          className="workspace-select"
          onClick={() => go('store/manage')}
          aria-label={l('switch') + ' · ' + title(area)}
        >
          <Icon size={20} />
          <span>{title(area)}</span>
          <ChevronDown size={16} />
        </button>
        <button className="workspace-add" onClick={() => go('store')}>
          <ShoppingBag size={16} />
          {l('store')}
        </button>
      </div>
      <div className="site3">
        <MapPin size={15} />
        <label>
          {site ? <LocationName id={site} /> : x('allSites')}
          <ChevronDown size={14} />
          <select
            aria-label={t('locations')}
            value={site}
            onChange={(e) => {
              const value = e.target.value;
              if (value === '+') go('store/branch/' + area);
              else
                set((old) =>
                  edit(old, (r) => {
                    r.filters[area] = value;
                  }),
                );
            }}
          >
            <option value="">{x('allSites')}</option>
            {sites.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
            {area !== 'overview' && <option value="+">＋ {x('branch')}</option>}
          </select>
        </label>
        {area !== 'overview' && (
          <button aria-label={x('branch')} onClick={() => go('store/branch/' + area)}>
            <Plus size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
export function openEquipment(state: DemoState, m: Machine, go: (p: string) => void) {
  const unit = businessFor(register(state), m);
  go(preferences(state).enabled.includes(unit) ? '/overview/machine/' + m.id : '/store/settings/' + unit);
}
export function PlacementButton({ machine: m }: { machine: Machine }) {
  const { r, go, x, title } = useOwner();
  return (
    <button type="button" className="card row3 machine-placement" onClick={() => go('store/link/' + m.id)}>
      <i aria-hidden="true">
        <Store size={18} />
      </i>
      <span>
        <b>{title(businessFor(r, m))}</b>
        <small>
          <LocationName id={m.location} />
        </small>
      </span>
      <b className="move-action"><ArrowRightLeft size={17} aria-hidden="true" />{x('move')}</b>
    </button>
  );
}
export function Switcher() {
  const { enabled, primary, title, icon, go, x, l, r, all, t } = useOwner();
  const other = (['home', 'wash', 'ev', ...Object.keys(r.units).filter(isUnit)] as Unit[]).filter(
    (id, i, a) =>
      a.indexOf(id) === i &&
      !enabled.includes(id) &&
      (r.units[id] || id === 'home' || all.machines.some((m) => businessFor(r, m) === id)),
  );
  return (
    <>
      <div className="card list3">
        {enabled.length > 1 && (
          <button className="row3" onClick={() => go('/overview')}>
            <i>
              <LayoutGrid />
            </i>
            <span>
              <b>{l('overview')}</b>
            </span>
            <ChevronRight size={18} />
          </button>
        )}
        {[primary, ...enabled.filter((id) => id !== primary)].map((id) => {
          const Icon = icon(id);
          return (
            <div className="manage3" key={id}>
              <button className="row3" onClick={() => go('/' + id)}>
                <i>
                  <Icon />
                </i>
                <span>
                  <b>{title(id)}</b>
                  <small>
                    {id === primary ? l('primary') + ' · ' : ''}
                    {all.machines.filter((m) => businessFor(r, m) === id).length} {x('machines')}
                  </small>
                </span>
              </button>
              <button aria-label={l('configure') + ' · ' + title(id)} onClick={() => go('store/settings/' + id)}>
                <Settings2 size={20} />
              </button>
            </div>
          );
        })}
      </div>
      <button className="primary" onClick={() => go('store/create/custom')}>
        <Plus size={18} />
        {x('new')}
      </button>
      <button className="secondary" onClick={() => go('store')}>
        {l('store')}
      </button>
      {other.map((id) => (
        <button key={id} className="card row3" onClick={() => go('store/settings/' + id)}>
          {title(id)} · {l('activate')}
          <ChevronRight />
        </button>
      ))}
      <small>{l('primaryHelp')}</small>
    </>
  );
}
export function Settings({ id }: { id: Unit }) {
  const { r, enabled, primary, set, go, l, x, t, title, toast } = useOwner();
  const [name, rename] = useState(title(id)),
    [confirm, ask] = useState(false);
  const active = enabled.includes(id);
  function action(mode: 'disable' | 'activate' | 'primary') {
    set((old) => configure(old, id, mode));
    go('store/manage', { replace: true });
    toast(t('saved'));
  }
  return (
    <>
      <h2>{title(id)}</h2>
      {!active ? (
        <button className="primary" onClick={() => action('activate')}>
          {l('activate')}
        </button>
      ) : (
        <>
          <form
            className="card shop-block"
            onSubmit={(e) => {
              e.preventDefault();
              set((old) =>
                edit(old, (rr) => {
                  rr.units[id] = {
                    ...(rr.units[id] ?? { template: templateFor(r, id) ?? 'custom', sites: [] }),
                    name: name.trim(),
                  };
                }),
              );
              go('store/manage');
              toast(t('saved'));
            }}
          >
            <Field label={x('title')}>
              <input required maxLength={50} value={name} onChange={(e) => rename(e.target.value)} />
            </Field>
            <button className="secondary" disabled={!name.trim()}>
              {t('save')}
            </button>
          </form>
          <button className="primary" onClick={() => go('/' + id)}>
            {l('open')}
          </button>
          <button className="secondary" onClick={() => go('store/branch/' + id)}>
            {x('branch')}
          </button>
          {primary === id ? (
            <small>
              {l('primary')} · {l('primaryHelp')}
            </small>
          ) : (
            <>
              <button className="secondary" onClick={() => action('primary')}>
                {l('makePrimary')}
              </button>
              {confirm ? (
                <>
                  <p>{l('restore')}</p>
                  <div className="shop-pair">
                    <button className="secondary" onClick={() => ask(false)}>
                      {t('cancel')}
                    </button>
                    <button className="primary" onClick={() => action('disable')}>
                      {l('turnOff')}
                    </button>
                  </div>
                </>
              ) : (
                <button className="shop-link" onClick={() => ask(true)}>
                  {l('turnOff')}
                </button>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
function Rollup({ rows }: { rows: Transaction[] }) {
  const { all, r, money, x, label, go } = useOwner();
  const byId = new Map(all.machines.map((m) => [m.id, m]));
  const groups = new Map<string, { gross: number; quantity: number; ids: Set<string> }>();
  for (const row of rows) {
    const m = byId.get(row.machineId);
    if (!m) continue;
    const key = m.device ?? m.kind;
    const item = groups.get(key) ?? { gross: 0, quantity: 0, ids: new Set<string>() };
    item.gross += row.gross;
    item.quantity += row.quantity;
    item.ids.add(m.id);
    groups.set(key, item);
  }
  const peak = Math.max(...Array.from(groups.values(), (item) => item.gross), 1);
  return (
    <div className="card list3">
      {Array.from(groups.entries())
        .sort((a, b) => b[1].gross - a[1].gross)
        .map(([key, v]) => (
          <button key={key} className="row3" onClick={() => go('machines/' + key)}>
            <span>
              <b>
                {label(key)} · {v.quantity.toLocaleString()}
              </b>
              <em>
                <i style={{ width: (100 * v.gross) / peak + '%' }} />
              </em>
            </span>
            <b>{money(v.gross)}</b>
            <ChevronRight size={15} />
          </button>
        ))}
    </div>
  );
}
export function BusinessPulse({ day }: { day: string }) {
  const { area, all, data, x, go, state, r, t, l, label } = useOwner();
  const rows = ownerTransactions(data.transactions, all.machines).filter(
    (row) => row.currency === state.currency && row.day === day,
  );
  const template = templateFor(r, area);
  if (!data.machines.length && !rows.length) return null;
  if (area === 'home') return null;
  const types = new Map(all.machines.map((m) => [m.id, m.device ?? m.kind]));
  const key = template ? kits[template][0] : undefined;
  const main = rows.filter((row) => types.get(row.machineId) === key);
  const sum = (d: string) => rows.reduce((n, row) => n + (types.get(row.machineId) === d ? row.quantity : 0), 0);
  return (
    <section className="pulse3">
      <div className="heading3">
        <h2>{x('mix')}</h2>
      </div>
      {key && (
        <div className="metrics3">
          <b>
            {sum(key)} {key === 'ev' ? 'kWh' : key === 'wash' ? x('washes') : label(key)}
          </b>
          <span>{key === 'wash' ? sum('dryer') + ' ' + x('dries') : main.length + ' ' + t('saleCount')}</span>
        </div>
      )}
      {(key === 'wash' || key === 'ev') && <LiveUnits kind={key} />}
      {rows.length > 0 && <Rollup rows={rows} />}
    </section>
  );
}
export function Recommendation() {
  const { x, go, area, data, r, label, t, state, today, all, enabled } = useOwner();
  const kinds = new Set(data.machines.map((m) => m.device ?? m.kind));
  const template = templateFor(r, area);
  const next: Template =
    template === 'wash' || template === 'ev'
      ? kinds.has('coffee')
        ? 'ice'
        : 'cafe'
      : template === 'car'
        ? 'ev'
        : template === 'water'
          ? 'ice'
          : 'wash';
  const preferred: Template[] =
    template === 'wash'
      ? ['cafe', 'water', 'ice']
      : template === 'ev'
        ? ['cafe', 'car', 'parking']
        : template === 'car'
          ? ['ev', 'cafe']
          : ['ice', 'wash', 'cafe'];
  const idea =
    preferred.find((k) => !enabled.some((id) => templateFor(r, id) === k) && !kinds.has(kits[k][0])) ?? next;
  const uses = ownerTransactions(data.transactions, all.machines).filter(
    (row) => row.day.startsWith(today.slice(0, 7)) && row.currency === state.currency,
  ).length;
  return (
    <button className="grow3" onClick={() => go('store/plan/' + idea)}>
      <span>
        <small>{x('grow')}</small>
        <strong>
          {x(idea)} <ArrowUpRight size={17} />
        </strong>
        <small>{uses + ' ' + t('saleCount') + ' · ' + x('thisMonth')}</small>
      </span>
      <ProductArt art={artByKind[kindFor(kits[idea][0])]} alt={x(idea)} />
    </button>
  );
}
function useIncome(month: string, day?: string, currency?: Currency) {
  const { data, all, state, enabled, area, site, r } = useOwner();
  const c = currency ?? state.currency;
  const match = (d: string) => (day ? d === day : d.startsWith(month));
  const rows = ownerTransactions(data.transactions, all.machines).filter(
    (row) => row.currency === c && match(row.day),
  );
  const costs = recordedCosts(r.expenses, area, enabled, site, c, day ?? month);
  return {
    rows,
    costs,
    gross: total(rows).gross,
    cost: costs.reduce((sum, e) => sum + e.amount, 0),
  };
}
export function Combined() {
  const { enabled, icon, title, go, set, t, x, l, state, data, all, sites, site, r, today, lang, money, fleet } =
    useOwner();
  const [monthly, choose] = useState(false);
  const { rows, gross } = useIncome(today.slice(0, 7), monthly ? undefined : today);
  const [bySite, group] = useState(false);
  const groups = bySite
    ? sites.filter((loc) => !site || site === loc.id).map((loc) => ({ key: loc.id, label: loc.name }))
    : enabled
        .filter((id) => !site || unitSites(r, [id], id, all).some((loc) => loc.id === site))
        .map((id) => ({ key: id as string, label: title(id) }));
  if (bySite && !site && (rows.some((row) => !row.site) || data.machines.some((m) => !m.location)))
    groups.push({ key: '', label: t('unassignedLocation') });
  return (
    <>
      <section className="summary3">
        <div>
          <span>{x('sales')}</span>
          <CurrencyPicker />
        </div>
        <strong>{money(gross)}</strong>
        <small>
          {data.machines.length} {x('machines')} · {site ? 1 : sites.length}{' '}
          {x(site || sites.length === 1 ? 'location' : 'locations')}
        </small>
        <div className="summary-foot">
          <button onClick={() => go('analytics')}>
            {t('reportsTab')} <ChevronRight size={16} />
          </button>
        </div>
      </section>
      <div className="segmented-tabs two3" role="group" aria-label={t('reportPeriod')}>
        {[false, true].map((val) => (
          <button type="button" key={String(val)} aria-pressed={monthly === val} onClick={() => choose(val)}>
            {val ? x('thisMonth') : x('today')}
          </button>
        ))}
      </div>
      <div className="heading3">
        <h2>{bySite ? t('locations') : l('manage')}</h2>
        <button onClick={() => group(!bySite)}>
          {bySite ? l('businesses') : t('locations')}
          <ArrowRightLeft size={14} />
        </button>
      </div>
      <div className="card list3">
        {groups.map(({ key, label }) => {
          const Icon = bySite ? MapPin : icon(key as Unit);
          const machines = data.machines.filter((m) =>
            bySite ? (m.location ?? '') === key : businessFor(r, m) === key,
          );
          const issues = machines.filter((m) => fleet.issues.has(m.id)).length;
          const sales = total(rows.filter((row) => (bySite ? (row.site ?? '') === key : row.unit === key))).gross;
          return (
            <button
              className="row3"
              key={key}
              onClick={() => {
                if (bySite) {
                  if (key) setSite(key);
                  else go('machines');
                  group(false);
                } else openUnit(key as Unit);
              }}
            >
              <i>
                <Icon />
              </i>
              <span>
                <b>{label}</b>
                <small>
                  {machines.length + ' ' + x('machines')}
                  {issues ? ' · ' + issues + ' ' + t('attention') : ''}
                </small>
              </span>
              <b>{money(sales)}</b>
              <ChevronRight size={15} />
            </button>
          );
        })}
      </div>
      {fleet.issues.size > 0 && (
        <button className="card row3" onClick={() => go('machines/attention')}>
          <i className="attention3">
            <Gauge />
          </i>
          <span>{t('attention')}</span>
          <b>{fleet.issues.size}</b>
          <ChevronRight size={16} />
        </button>
      )}
      <button className="secondary" onClick={() => go('store')}>
        <Plus size={17} />
        {l('add')}
      </button>
    </>
  );
  function setSite(key: string) {
    set((old) =>
      edit(old, (r) => {
        r.filters.overview = key;
      }),
    );
  }
  function openUnit(key: Unit) {
    set((old) =>
      edit(old, (r) => {
        r.filters[key] = site;
      }),
    );
    go('/' + key);
  }
}

function useMonthlyScope(query: string) {
  const app = useOwner();
  const { state, area, enabled, site, r, all, today } = app;
  const { currency } = readReportScope(query, state.market, state.currency, today);
  const options = area === 'overview'
    ? enabled.filter(id => !site || unitSites(r, [id], id, all).some(s => s.id === site))
    : [area];
  return { ...app, currency, options, money: (amount: number) => formatMoney(amount, currency) };
}

export function Profit({query}: {query: string}) {
  const { go, x, today, currency, lang } = useMonthlyScope(query);
  return <section className="card pnl3">
    <button className="row3" type="button" onClick={() => go('analytics/monthly?currency=' + currency)}>
      <i><Wallet size={20}/></i>
      <span><b>{x('result')}</b><small>{displayMonth(lang, today)} · {currency}</small></span>
      <ChevronRight size={19}/>
    </button>
  </section>;
}

export function MonthlyPerformance({query}: {query: string}) {
  const { x, t, go, today, title, area, site, enabled, options, lang, money, currency } = useMonthlyScope(query);
  const current = today.slice(0, 7);
  const [month, selectMonth] = useScreenState('monthly-period', current);
  const { gross, cost, costs, rows } = useIncome(month, undefined, currency);
  const canAdd = month === current && options.length > 0;
  const monthLabel = displayMonth(lang, month + '-01');
  function stepMonth(delta: number) {
    const date = new Date(month + '-01T12:00:00Z');
    date.setUTCMonth(date.getUTCMonth() + delta);
    selectMonth(date.toISOString().slice(0, 7));
  }
  return <div className="mp-page">
    <div className="mp-period card">
      <button type="button" aria-label={x('previousMonth')} disabled={month <= '0001-01'} onClick={() => stepMonth(-1)}><ChevronLeft/></button>
      <label>
        <CalendarDays size={18}/>{monthLabel}<ChevronDown size={16}/>
        <input type="month" aria-label={t('reportPeriod')} value={month} min="0001-01" max={current}
          onClick={event => {
            const input = event.currentTarget;
            if (input.showPicker) { try { input.showPicker(); } catch { /* Native control remains usable in embedded previews. */ } }
          }}
          onChange={event => {
            const value = event.currentTarget.value;
            if (event.currentTarget.validity.valid && value && value.length === 7 && value <= current) selectMonth(value);
          }}/>
      </label>
      <button type="button" aria-label={x('nextMonth')} disabled={month >= current} onClick={() => stepMonth(1)}><ChevronRight/></button>
    </div>
    <section className="mp-summary" aria-label={monthLabel}>
      <div className="mp-context"><span><Store size={17}/>{title(area)}</span>
        <span><MapPin size={16}/>{site ? <LocationName id={site}/> : x('allSites')}</span>
      </div>
      <div className="mp-balance" aria-live="polite">
        <span>{x('profit')}</span><strong>{money(gross - cost)}</strong><b>{currency}</b>
      </div>
      <div className="mp-stat"><Banknote size={19}/>{x('sales')}<strong>{money(gross)}</strong></div>
      <div className="mp-stat"><ReceiptText size={19}/>{x('expenses')}<strong>{money(cost)}</strong></div>
    </section>
    {area === 'overview' && <section className="mp-by-business card">
      {enabled.map(id => <Line key={id} name={title(id)} value={money(
        total(rows.filter(row => row.unit === id)).gross -
        costs.filter(item => item.unit === id).reduce((sum, item) => sum + item.amount, 0)
      )}/>)}
    </section>}
    <section className="mp-expenses">
      <div className="mp-heading">
        <h2>{x('expenses')}{costs.length > 0 && <span>{costs.length}</span>}</h2>
        {canAdd && <button className="primary" type="button" onClick={() => go('analytics/expense?currency=' + currency)}>
          <Plus size={18}/>{x('expense')}
        </button>}
      </div>
      {costs.length === 0 ? <div className="mp-empty card">
        <div className="mp-receipt" aria-hidden="true"><ReceiptText size={42}/></div>
        <h3>{x('noCosts')}</h3>
        {canAdd && <p>{x('costHint')}</p>}
      </div> : <ul className="mp-list card">
        {costs.slice().reverse().map((item, i) => <li key={costs.length - i}>
          <i><ReceiptText size={20}/></i>
          <div><b>{item.note}</b>
            <small>{displayDay(lang,item.day)} · {area === 'overview' && title(item.unit) + ' · '}
              {item.site ? <LocationName id={item.site}/> : x('generalCost')}</small>
          </div>
          <strong>{money(item.amount)}</strong>
        </li>)}
      </ul>}
    </section>
  </div>;
}

export function AddExpense({query}: {query: string}) {
  const { x, t, go, set, toast, title, options, currency, today, lang, site } = useMonthlyScope(query);
  const [note, setNote] = useState('');
  const [value, setValue] = useState('');
  const submitting = useRef(false);
  const usd = currency === 'USD';
  const returnToMonth = () => {
    if (window.history.state?.previous) window.history.back();
    else go('analytics/monthly?currency=' + currency, { replace:true });
  };
  return <form className="mp-form" onSubmit={event => {
    event.preventDefault();
    const unit = new FormData(event.currentTarget).get('unit');
    if (submitting.current || typeof unit !== 'string' || !isUnit(unit) || !options.includes(unit) || !note.trim()) return;
    const amount = moneyInput(currency, Number(value));
    if (!Number.isSafeInteger(amount) || amount <= 0) return;
    submitting.current = true;
    set(old => edit(old, draft => draft.expenses.push({
      unit, site: site || null, day: today, currency, amount, note: note.trim()
    })));
    returnToMonth();
    toast(t('saved'));
  }}>
    <div className="mp-entry card">
      <label className="mp-amount">{x('amount')}
        <span><input name="amount" required type="number" inputMode={usd ? 'decimal' : 'numeric'}
          min={usd ? 0.01 : 1} step={usd ? 0.01 : 1} max={1e12} placeholder={usd ? '0.00' : '0'}
          value={value} onChange={event => setValue(event.target.value)}/><b>{currency}</b></span>
      </label>
      <label className="mp-note">{x('note')}
        <input name="note" required maxLength={80} value={note} placeholder={x('costName')}
          onChange={event => setNote(event.target.value)}/>
      </label>
    </div>
    <div className="mp-details card">
      <label><Store size={18}/>{x('business')}
        {options.length > 1 ? <span className="mp-select">
          <select name="unit">{options.map(id => <option key={id} value={id}>{title(id)}</option>)}</select>
        </span> : options[0] && <><input type="hidden" name="unit" value={options[0]}/><b>{title(options[0])}</b></>}
      </label>
      <div><MapPin size={18}/>{x('siteLabel')}<b>{site ? <LocationName id={site}/> : x('allSites')}</b></div>
      <div><CalendarDays size={18}/>{t('date')}<b>{displayDay(lang,today,true)}</b></div>
    </div>
    <div className="mp-actions">
      <button className="secondary" type="button" onClick={returnToMonth}>{t('cancel')}</button>
      <button className="primary" type="submit" disabled={!options.length || !note.trim() || !(Number(value) > 0)}>{x('saveCost')}</button>
    </div>
  </form>;
}
function Line({ name, value }: { name: string; value: string }) {
  return (
    <div className="line3">
      <span>{name}</span>
      <b>{value}</b>
    </div>
  );
}
export function Setup({ mode, initial, scope }: { mode: string; initial: string; scope: string }) {
  const { enabled, primary, all, x, title, go, state, r, set, t, l, toast, today, operationTime, label } =
    useOwner();
  const linking = mode === 'link',
    creating = mode === 'create',
    branch = mode === 'branch';
  const origin = all.machines.find((m) => m.id === initial && !m.delegatedRole);
  const machine=origin;
  const device=activationDevice(initial);
  const code=initial;
  const initialUnit =
    enabled.find((b) => b === (branch ? initial : scope)) ?? (origin ? businessFor(r, origin) : primary);
  const [choice, choose] = useState<string>(creating ? 'new' : initialUnit);
  const newUnit = choice === 'new';
  const [template, select] = useState<Template>(templates.find((item) => item === initial) ?? 'custom');
  const [name, rename] = useState(creating && template !== 'custom' ? x(template) : '');
  const [siteId, locate] = useState(
    creating || branch
      ? '+'
      : origin?.location ||
          r.filters[initialUnit] ||
          r.units[initialUnit]?.sites[0] ||
          all.locations[0]?.id ||
          '+',
  );
  const [branchName, siteName] = useState(''),
    [address, update] = useState('');
  const [sample, include] = useState(false);
  const [review, check] = useState(false);
  const [freshId] = useState(() => ('unit-' + crypto.randomUUID().replaceAll('-', '').slice(0, 10)) as Unit);
  const [newId] = useState(() => 'LOC-' + crypto.randomUUID().slice(0, 8));
  const id: Unit = newUnit
    ? (template === 'wash' || template === 'ev') &&
      !enabled.includes(template) &&
      !r.units[template] &&
      !Object.values(r.assigned).includes(template)
      ? template
      : freshId
    : (choice as Unit);
  const choices = all.locations;
  const site =
    siteId === '+'
      ? locationRecord(newId, branchName.trim(), address.trim())
      : choices.find((v) => v.id === siteId);
  const fresh = !all.locations.some((v) => v.id === site?.id);
  const duplicate =
    newUnit &&
    [...new Set([...enabled, ...(Object.keys(r.units) as Unit[])])].some(
      (k) => title(k).toLowerCase() === name.trim().toLowerCase(),
    );
  const invalid =
    duplicate ||
    !site?.name ||
    (newUnit && !name.trim()) ||
    (linking && !machine && all.machines.some((m) => m.id === code)) ||
    (!!machine && businessFor(r, machine) === id && machine.location === site.id);
  if(linking && !machine && (!device||all.machines.some(m=>m.id===initial)))
    return <button className="primary" onClick={()=>go('/scan',{replace:true})}>{t('scan')}</button>;
  function finish() {
    if (invalid || !site) return;
    if (!review) {
      check(true);
      return;
    }
    set((old) => {
      let next: DemoState = newUnit
        ? launch(old, id, template, name.trim(), site, sample, fresh, today)
        : addBranch(old, id, site, fresh);
      if (linking)
        next = machine
          ? transfer(next, machine, id, site.id, today + 'T' + minuteLabel(operationTime.minute))
          : connect(next, device!, code, id, site.id, today);
      return next;
    });
    go('/' + pathFor(id, linking ? 'machine/' + (machine?.id ?? code) : 'home'), { replace: true });
    toast(t('saved'));
  }
  const asset = machine?.name ?? (device ? label(device) : '');
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        finish();
      }}
    >
      {review ? (
        <>
          <div className="card shop-block">
            <h2>{l('review')}</h2>
            {linking && <Line name={asset} value={machine?.id ?? code} />}
            <Line name={x('business')} value={newUnit ? name : title(id)} />
            <Line name={t('locations')} value={site?.name ?? ''} />
            {sample && <small>{x('sample')}</small>}
            {machine && <p>{x('history')}</p>}
          </div>
          <button type="button" className="secondary" onClick={() => check(false)}>
            {x('change')}
          </button>
        </>
      ) : (
        <>
          {linking && (
            <div className="card shop-block">
              <h2>{machine ? x('move') : x('link')}</h2>
              <Line name={asset} value={code} />
              {machine && (
                <small>
                  {title(businessFor(r, machine))} · <LocationName id={machine.location} />
                </small>
              )}
            </div>
          )}
          <div className="card shop-block">
            {creating ? (
              <h2>{x('new')}</h2>
            ) : (
              <Field label={x('business')}>
                <select
                  value={choice}
                  onChange={(e) => {
                    choose(e.target.value);
                    locate(
                      e.target.value === 'new' || branch
                        ? '+'
                        : r.filters[e.target.value as Unit] ||
                            r.units[e.target.value as Unit]?.sites[0] ||
                            all.locations[0]?.id ||
                            '+',
                    );
                  }}
                >
                  {enabled.map((id) => (
                    <option key={id} value={id}>
                      {title(id)}
                    </option>
                  ))}
                  {linking && <option value="new">＋ {x('new')}</option>}
                </select>
              </Field>
            )}
            {newUnit && (
              <>
                <details className="plan-details card">
                  <summary>
                    <PlanBadge id={template} />
                    {x(template)}
                    <ChevronDown size={18} />
                  </summary>
                  <BusinessGrid
                    value={template}
                    pick={(next) => {
                      select(next);
                      if (!name || name === x(template)) rename(next === 'custom' ? '' : x(next));
                    }}
                  />
                </details>
                <Field label={x('title')}>
                  <input value={name} required maxLength={50} onChange={(e) => rename(e.target.value)} />
                </Field>
                {duplicate && <small>{x('duplicate')}</small>}
              </>
            )}
            <Field label={t('locations')}>
              <select value={siteId} onChange={(e) => locate(e.target.value)}>
                <option value="+">＋ {t('newLocation')}</option>
                {choices.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </Field>
            {siteId === '+' && (
              <>
                <Field label={t('locationName')}>
                  <input value={branchName} maxLength={60} required onChange={(e) => siteName(e.target.value)} />
                </Field>
                <Field label={t('locationAddress')}>
                  <input value={address} maxLength={120} onChange={(e) => update(e.target.value)} />
                </Field>
              </>
            )}
            {creating && (
              <label className="source-choice">
                <input type="checkbox" checked={sample} onChange={(e) => include(e.target.checked)} />
                {x('sample')}
              </label>
            )}
          </div>
        </>
      )}
      <button className="primary" disabled={invalid}>
        {!review ? l('review') : linking ? (machine ? x('move') : x('link')) : creating ? x('new') : x('branch')}
      </button>
    </form>
  );
}

const plans: Record<Template, number[]> = {
  wash: [1500, 10, 1.5, 40, 6],
  ev: [2500, 6, 3, 80, 14],
  water: [1200, 48, 0.1, 30, 2],
  ice: [2200, 30, 0.4, 80, 3],
  cafe: [1800, 36, 0.8, 250, 3],
  car: [2100, 15, 1.5, 100, 24],
  parking: [1200, 60, 0.5, 80, 50],
  petrol: [0, 0, 0, 0, 0],
  custom: [0, 0, 0, 0, 0],
};
export function StoreBusinesses() {
  const { go, l, state, lang, enabled, icon, title } = useOwner();
  return (
    <>
      <SetupEntry />
      <a
        className="tour3"
        href={'?trial=1&market=' + state.market + '&lang=' + lang + '&try=tour#/overview'}
        target="_blank"
        rel="noopener"
      >
        <LayoutGrid size={19} />
        {l('preview')} · {l('overview')}
        <ArrowUpRight size={17} />
      </a>
      <div className="heading3">
        <h2>{l('manage')}</h2>
        <button onClick={() => go('store/manage')}>{l('configure')}</button>
      </div>
      <div className="card list3">
        {enabled.map((k) => {
          const Icon = icon(k);
          return (
            <button key={k} className="row3" onClick={() => go('/' + k)}>
              <i>
                <Icon size={20} />
              </i>
              <span>{title(k)}</span>
              <ChevronRight size={15} />
            </button>
          );
        })}
      </div>
    </>
  );
}
function PlanBadge({ id }: { id: PlanBusiness }) {
  const Icon = icons[id];
  return (
    <i aria-hidden="true" className={'plan-badge ' + id}>
      <Icon size={25} strokeWidth={1.9} />
    </i>
  );
}

function BusinessGrid({ pick, value }: { pick: (id: PlanBusiness) => void; value?: Template }) {
  const { x, l } = useOwner();
  return (
    <div className="plan-grid">
      {businessChoices.map((id) => (
        <button
          key={id}
          type="button"
          className="card"
          aria-pressed={value ? id === value : undefined}
          onClick={(event) => {
            pick(id);
            const details = event.currentTarget.closest('details');
            if (details) details.open = false;
          }}
        >
          <PlanBadge id={id} />
          <strong>{x(id)}</strong>
        </button>
      ))}
    </div>
  );
}

export function SetupEntry() {
  const { x, go } = useOwner();
  return (
    <button className="plan-entry" onClick={() => go('store/plan')}>
      <span>
        <strong>{x('plan')}</strong>
        <small>{x('planIntro')}</small>
        <b>{x('chooseBusiness')}</b>
      </span>
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle cx="66" cy="67" r="57" fill="#ffffff18" />
        <ellipse cx="65" cy="112" rx="56" ry="6" fill="#003347" opacity=".24" />
        <rect x="19" y="42" width="92" height="69" rx="4" fill="#dff7f6" />
        <path d="M19 53h92v11H19z" fill="#a4d6dc" />
        <rect x="28" y="66" width="30" height="45" rx="3" fill="#166486" />
        <path d="M32 70h22v29H32z" fill="#8fe1ee" />
        <rect x="63" y="66" width="40" height="36" rx="3" fill="#1a89a1" />
        <path d="M66 69h34v30H66z" fill="#92e1ee" />
        <path d="M66 87l18-18h9L66 96zm-34-5 12-12h7L32 89z" fill="#cef8fd" />
        <path d="M12 46l10-21h85l10 21z" fill="#fff4db" />
        <path fill="#ff985a" d="M12 46l10-21h17l-6 21zm42 0 2-21h17l2 21zm42 0-6-21h17l10 21z" />
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            transform={'translate(' + (12 + i * 21) + ' 46)'}
            d="M0 0h21v3a10.5 10.5 0 0 1-21 0z"
            fill={i % 2 ? '#ffebc9' : '#f47b42'}
          />
        ))}
        <circle cx="103" cy="97" r="19" fill="#fff" />
        <path d="M94 97h18m-9-9v18" stroke="#087b76" strokeWidth="4" strokeLinecap="round" />
      </svg>
    </button>
  );
}

export function ChooseBusiness() {
  const { x, go, l } = useOwner();
  return (
    <>
      <h2>{x('chooseBusiness')}</h2>
      <BusinessGrid pick={(id) => go('store/plan/' + id)} />
      <button className="secondary" onClick={() => go('store/requests')}>
        <ClipboardList size={18} />
        {l('requests')}
      </button>
    </>
  );
}

function PlanEstimate({ template: k, counts }: { template: Template; counts: PlanCounts }) {
  const { x } = useOwner();
  const [cost, volume, price, expenses, space] = plans[k];
  const [input, change] = useState<Record<number, string>>({});
  const primary = kits[k][0];
  const number = counts[primary] ?? 0;
  const setup = selectedMachines(k, counts).reduce(
    (n, { device, quantity }) =>
      n + quantity * (device === primary || (k === 'wash' && device === 'dryer') ? cost : cost ? 500 : 0),
    0,
  );
  const values = [setup, volume * number, price, expenses * number].map((v, i) => input[i] ?? String(v));
  const [investment, daily, average, monthly] = values.map(Number);
  const result = forecast(investment, daily, average, monthly);
  const valid =
    values.every((v) => v !== '' && Number(v) >= 0 && Number(v) < 1e10) &&
    Number.isInteger(daily) &&
    investment > 0 &&
    average > 0;
  const money = (v: number) => '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return (
    <details className="plan-details card">
      <summary>
        <Calculator size={18} />
        {x('calculator')}
        <ChevronDown size={18} />
      </summary>
      <div className="shop-block">
        <small>{x('example')}</small>
        <Line name={x('area')} value={space && number ? '~ ' + space * number + ' m²' : x('reviewSite')} />
        <small>
          {x('power')}
          {['wash', 'water', 'ice', 'cafe', 'car'].includes(k) ? ' · ' + x('plumbing') : ''} · {x('reviewSite')}
        </small>
        <div className="inputs3">
          {['invest', 'daily', 'price', 'costs'].map((key, i) => (
            <Field key={key} label={x(key)}>
              <input
                type="number"
                inputMode="decimal"
                step={i === 1 ? '1' : '.01'}
                min="0"
                value={values[i]}
                onChange={(e) => change({ ...input, [i]: e.target.value })}
              />
            </Field>
          ))}
        </div>
        <Line name={x('estimate')} value={valid ? money(result.gross) : '—'} />
        <Line name={x('net')} value={valid ? money(result.net) : '—'} />
        <Line name={x('months')} value={valid && result.months ? String(result.months) : '—'} />
      </div>
    </details>
  );
}

export function PlanSummary({ lines }: { lines: PlanLine[] }) {
  const { label } = useOwner();
  return (
    <div className="plan-lines">
      {lines.map(({ device, quantity }) => (
        <Line key={device} name={label(device)} value={'× ' + quantity} />
      ))}
    </div>
  );
}

export function Planner({ template: k }: { template: PlanBusiness }) {
  const { state, x, label, go, set, l, lang, today, toast, t } = useOwner();
  const [counts, adjust] = useScreenState<PlanCounts>('plan-' + k, {});
  const [note, write] = useState('');
  const review = useRef<HTMLDialogElement>(null);
  const { main, extra } = machineOptions(k);
  const lines = selectedMachines(k, counts);
  const total = lines.reduce((n, line) => n + line.quantity, 0);
  const title = x(k);
  const preview = k === 'wash' || k === 'ev' ? k : 'unit-' + k;
  function save() {
    if (!total || !review.current?.open) return;
    // Record a request only. Provisioning equipment is a separate, confirmed action.
    const req = consultation(k, counts, note, today);
    review.current.close();
    const now = Date.now();
    set((old) => sendConsultation(old, req, now));
    go('store/requests', { replace: true });
    toast(l('draft'));
  }
  const row = (device: PlanDevice) => {
    const q = counts[device] ?? 0;
    const name = label(device);
    const Glyph = (
      {
        dryer: Wind,
        bay: Car,
        vacuum: Wind,
        pump: Fuel,
        gate: SquareParking,
        powerMeter: Zap,
        waterMeter: Gauge,
        condom: Package,
        mini: Package,
        noodle: Package,
      } as Partial<Record<PlanDevice, typeof Car>>
    )[device];
    const update = (quantity: number) => adjust((old) => ({ ...old, [device]: quantity }));
    return (
      <div className={'plan-machine' + (q ? ' chosen' : '')} key={device}>
        <i aria-hidden="true">
          {Glyph ? <Glyph size={23} /> : <ProductArt art={artByKind[device as keyof typeof artByKind]} alt="" />}
        </i>
        <MachineLessons target={device} name={name} />
        {q > 0 && (
          <>
            <button aria-label={'− ' + name} onClick={() => update(q - 1)}>
              <Minus size={18} />
            </button>
            <b>{q}</b>
          </>
        )}
        <button className="plan-add" aria-label={'+ ' + name} disabled={q >= 100} onClick={() => update(q + 1)}>
          <Plus size={19} />
        </button>
      </div>
    );
  };
  return (
    <>
      <button className="plan-selected card" onClick={() => go('store/plan')}>
        <PlanBadge id={k} />
        <strong>{title}</strong>
        <span>{x('change')}</span>
      </button>
      <h2>{x('chooseMachines')}</h2>
      <div className="plan-machine-list card">
        {main.map(row)}
        {extra.length > 0 && (
          <details className="plan-details">
            <summary>
              <Layers size={18} />
              {x('moreMachines')}
              <ChevronDown size={18} />
            </summary>
            {extra.map(row)}
          </details>
        )}
      </div>
      {k !== 'custom' && (
        <details className="plan-details card">
          <summary>
            <LayoutGrid size={18} />
            {x('packages')}
            <ChevronDown size={18} />
          </summary>
          <div className="plan-presets">
            {([0, 1, 2] as const).map((tier) => {
              const pack = preset(k, tier);
              return (
                <button key={tier} onClick={() => adjust((old) => ({ ...old, ...pack }))}>
                  <strong>{x(['starter', 'standard', 'premium'][tier])}</strong>
                  <small>
                    {selectedMachines(k, pack)
                      .map((v) => label(v.device) + ' × ' + v.quantity)
                      .join(' · ')}
                  </small>
                </button>
              );
            })}
          </div>
        </details>
      )}
      {!!total && <PlanEstimate template={k} counts={counts} />}
      <div className="shop-pair">
        <a
          className="secondary"
          href={'?trial=1&market=' + state.market + '&lang=' + lang + '&try=' + k + '#/' + preview}
          target="_blank"
          rel="noopener"
        >
          {l('preview')}
        </a>
        <button className="secondary" onClick={() => go('store/create/' + k)}>
          {x('new')}
        </button>
      </div>
      <div className="plan-footer">
        <button className="primary" disabled={!total} onClick={() => review.current?.showModal()}>
          <Headphones size={19} />
          {l('support')}
          <b aria-live="polite">{total}</b>
        </button>
      </div>
      <dialog ref={review} className="plan-review" aria-labelledby="plan-review-label">
        <div className="shop-block">
          <div className="plan-heading">
            <h2 id="plan-review-label">{l('review')}</h2>
            <button onClick={() => review.current?.close()} aria-label={t('cancel')}>
              <X size={20} />
            </button>
          </div>
          <div className="plan-selected">
            <PlanBadge id={k} />
            <strong>{title}</strong>
          </div>
          <PlanSummary lines={lines} />
          <Field label={l('note')}>
            <textarea value={note} onChange={(e) => write(e.target.value)} maxLength={300} />
          </Field>
          <Recipient />
          <small>{l('draft')}</small>
          <button className="primary" onClick={save}>
            {t('salesSend')}
          </button>
          <button className="secondary" onClick={() => review.current?.close()}>
            {x('editMachines')}
          </button>
        </div>
      </dialog>
    </>
  );
}

function LiveUnits({ kind }: { kind: 'wash' | 'ev' }) {
  const { data, x, operationTime, state, go, label, t } = useOwner();
  const units = data.machines.filter((m) => m.kind === kind);
  if (!units.length) return null;
  return (
    <div className="units3">
      {units.slice(0, 8).map((m, i) => {
        const enabled = machineOperatingState(state, m, operationTime);
        const status = m.status === 'offline' ? t('offline') : enabled !== 'operationOn' ? t(enabled) : '';
        const remaining = (operationTime.minute + i * 17) % 52;
        const running =
          !status &&
          (kind === 'wash' ? remaining > 0 && remaining <= 30 : m.preview?.chargerState === 'evCharging');
        return (
          <button
            key={m.id}
            className={status ? 'idle' : running ? 'running' : ''}
            onClick={() => go('machine/' + m.id)}
          >
            <b>
              {kind === 'wash' ? label(m.device ?? m.kind) : 'EV'} · {m.id.slice(-3)}
            </b>
            <span>
              {status ||
                (running
                  ? kind === 'wash'
                    ? x('running') + ' · ' + remaining + ' ' + x('minutes')
                    : t('evCharging')
                  : x('ready'))}
            </span>
          </button>
        );
      })}
    </div>
  );
}
