import { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { useApp } from './context';
import { kinds } from './data';
import {
  evPreviewStates, previewFields, previewGroups, previewPatch, previewRecordCaption, previewText, setPreviewRecord,
  setPreviewText, type FieldValue, type PreviewField, type PreviewGroup, type PreviewRecord,
} from './developer-preview';
import { tr, translationKeys } from './i18n';
import { markets } from './markets';
import type { Machine } from './models';
import { paymentGateways } from './payment-gateways';
import { previewAccount, previewMeterRecords, previewRevenueRecords, temporaryDemo } from './service';
import { Field } from './ui';

const groupLabels = {
  machines: 'machines', locations: 'locations', transactions: 'ledger', supplies: 'supplies', orders: 'historyOrders',
  tickets: 'tickets', alerts: 'notifications', account: 'account', banks: 'bank', withdrawals: 'withdrawals',
  meterReadings: 'meterReadings', revenueRecipients: 'revenueSplit',
} satisfies Record<PreviewGroup, string>;

const groupsByPage: Record<string, PreviewGroup> = {
  machines: 'machines', machine: 'machines', 'machine-settings': 'machines', 'machine-noodle': 'machines', 'machine-cooling': 'machines', 'machine-menu-report': 'transactions',
  locations: 'locations', analytics: 'transactions', ledger: 'transactions', transaction: 'transactions',
  supplies: 'supplies', supply: 'supplies', cart: 'supplies', order: 'orders', service: 'tickets', ticket: 'tickets', 'service-staff': 'tickets', support: 'tickets',
  notifications: 'alerts', banks: 'banks', payouts: 'transactions', settlement: 'transactions', withdraw: 'withdrawals',
  'tax-reporting': 'account', share: 'revenueRecipients',
};
const tankStates = ['auto', 'fullEnough', 'empty', 'unknown'] as const;
const enums: Partial<Record<PreviewGroup, Record<string, readonly string[]>>> = {
  machines: { status: ['online', 'offline'], 'preview.tank': tankStates, 'preview.chargerState': ['auto', ...evPreviewStates],
    'preview.operation': ['auto', 'on', 'off'],
    'preview.detergentTanks.1': ['available', 'empty', 'unknown'], 'preview.detergentTanks.2': ['available', 'empty', 'unknown'],
    'preview.detergentTanks.3': ['available', 'empty', 'unknown'], 'preview.gateway': ['', ...Object.keys(paymentGateways)] },
  transactions: { payment: ['cash', 'digital'] },
  orders: { status: ['confirmed', 'shipping', 'delivered'] },
  tickets: { status: ['pending', 'accepted', 'remote', 'assigned', 'repair', 'completed', 'cancelled'] },
  account: { 'paymentGatewaySettings.defaultGateway': Object.keys(paymentGateways), 'vietnamTaxProfile.type': ['company', 'household', 'individual'] },
  meterReadings: { 'water.unit': ['m³', 'L'] },
  alerts: { category: ['machines', 'service', 'payments', 'orders', 'news'] },
};
const fieldLabels: Record<string, string> = {
  name: 'name', status: 'status', location: 'locations', ownerName: 'name', businessName: 'businessName',
  gross: 'gross', price: 'price', day: 'date', 'preview.tank': 'developerTank', 'preview.temperature': 'iceTankTemperature',
  'preview.power': 'evPower', 'preview.energy': 'evSessionEnergy', 'preview.sessionSeconds': 'developerSeconds',
  'preview.chargerState': 'evLive', 'preview.operation': 'machineOperation', 'preview.locationName': 'machineLocationName',
  'water.amount': 'waterMeter', electricity: 'electricityMeter', 'water.unit': 'cap', percent: 'recipientPercent',
  'preview.detergentTanks.1': 'detergentTank1', 'preview.detergentTanks.2': 'detergentTank2', 'preview.detergentTanks.3': 'detergentTank3',
  'preview.gateway': 'paymentGateway', 'paymentGatewaySettings.defaultGateway': 'gatewayAccountDefault', lastSync: 'synced',
};

export function DeveloperPanel({ path, titleKey, onClose }: { path: string; titleKey: string; onClose: () => void }) {
  const { state, data, lang, set, go } = useApp();
  const [route, routeId] = path.split('/');
  const [tab, setTab] = useState<'data' | 'text'>('data');
  const [group, setGroup] = useState<PreviewGroup>(() => {
    const pageGroup = groupsByPage[route];
    return !pageGroup || (pageGroup === 'revenueRecipients' && !markets[state.market].revenueSplit) ? 'account' : pageGroup;
  });
  const [recordId, setRecordId] = useState(route === 'ledger' ? '' : routeId ?? '');
  const [search, setSearch] = useState(route === 'ledger' && routeId === 'machine' ? path.split('/')[2] ?? '' : '');
  const [resetVersion, setResetVersion] = useState(0);
  const { market, developerPreviews } = state;
  const label = (key: string) => tr(lang, key);
  const records: Record<PreviewGroup, readonly PreviewRecord[]> = {
    ...data, account: [previewAccount(state)], banks: state.banks, withdrawals: state.withdrawals,
    meterReadings: group === 'meterReadings' ? data.machines.flatMap(machine => previewMeterRecords(state, machine.id)) : [],
    revenueRecipients: group === 'revenueRecipients' && markets[market].revenueSplit
      ? data.machines.flatMap(machine => previewRevenueRecords(state, machine)) : [],
  };
  const filter = search.trim().toLocaleLowerCase();
  const matching = records[group].filter(item => !filter || previewRecordCaption(item).toLocaleLowerCase().includes(filter)).slice(0, 50);
  const selected = records[group].find(item => item.id === recordId) ?? matching[0];
  const choices = selected && !matching.includes(selected) ? [selected, ...matching] : matching;
  const overridden = selected ? previewPatch(developerPreviews, market, group, selected.id) : undefined;

  function writeField(path: string, value: FieldValue) {
    if (!selected) return;
    setRecordId(selected.id);
    const machine = group === 'machines' ? data.machines.find(item => item.id === selected.id) : undefined;
    set(old => old.market !== market ? old : { ...old, developerPreviews: setPreviewRecord(old.developerPreviews, market, group, selected.id, {
      ...previewPatch(old.developerPreviews, market, group, selected.id), [path]: value,
      ...(machine?.kind === 'ice' && path === 'preview.price' ? { 'preview.priceCurrency': machine.currency } : {}),
    }) });
  }

  function reset() {
    if (!selected) return;
    setResetVersion(version => version + 1);
    set(old => ({ ...old, developerPreviews: setPreviewRecord(old.developerPreviews, market, group, selected.id, null) }));
  }

  return <aside id="developer-preview" className="developer-panel" aria-label={label('developerPreview')}>
    <div className="developer-heading">
      <div><h2>{label('developerPreview')}</h2><small>{label(markets[market].name)} · {label('developerLive')}</small></div>
      <button type="button" className="icon-button" onClick={onClose} aria-label={label('closeSplitMessage')}><X size={18}/></button>
    </div>
    <div className="developer-scroll stack">
      <p className="section-note">{label(temporaryDemo ? 'trialHelp' : 'developerHelp')}</p>
      {!temporaryDemo && <a className="plain-link" target="_blank" rel="noopener noreferrer"
        href={'?trial=1&market=' + market + '&lang=' + lang}>{label('trialLink')}</a>}
      <div className="split-actions">
        <button type="button" aria-pressed={tab === 'data'} className={tab === 'data' ? 'primary' : 'secondary'} onClick={() => setTab('data')}>{label('developerData')}</button>
        <button type="button" aria-pressed={tab === 'text'} className={tab === 'text' ? 'primary' : 'secondary'} onClick={() => setTab('text')}>{label('developerText')}</button>
      </div>
      {tab === 'text' ? <PreviewTextEditor path={path} titleKey={titleKey}/> : <>
        <Field label={label('developerDataset')}>
          <select value={group} onChange={event => {
            const next = previewGroups.find(item => item === event.target.value);
            if (next) { setGroup(next); setSearch(''); setRecordId(''); }
          }}>{previewGroups.filter(item => item !== 'revenueRecipients' || markets[market].revenueSplit).map(item => <option value={item} key={item}>{label(groupLabels[item])}</option>)}</select>
        </Field>
        {group === 'tickets' && <button type="button" className="secondary" onClick={() => go('service-staff/platform')}>
          {label('serviceStaff')}
        </button>}
        {records[group].length > 1 && <Field label={label('developerSearch')}>
          <input type="search" value={search} onChange={event => { setSearch(event.target.value); setRecordId(''); }}/>
        </Field>}
        {selected ? <>
          <Field label={label('developerRecord')}>
            <select value={selected.id} onChange={event => setRecordId(event.target.value)}>
              {choices.map(item => <option value={item.id} key={item.id}>{previewRecordCaption(item)}</option>)}
            </select>
          </Field>
          {overridden && <button className="text-button developer-reset" type="button" onClick={reset}>
            <RotateCcw size={15}/>{label('developerResetRecord')}
          </button>}
          <PreviewFields key={group + '/' + selected.id + '/' + resetVersion} group={group} record={selected} writeField={writeField}/>
        </> : <p className="section-note">{label('emptyText')}</p>}
      </>}
    </div>
  </aside>;
}

function PreviewFields({ group, record, writeField }: {
  group: PreviewGroup; record: PreviewRecord; writeField: (path: string, value: FieldValue) => void;
}) {
  const { state, data, lang } = useApp();
  const label = (key: string) => tr(lang, key);
  const machine = group === 'machines' ? record as Machine : undefined;
  const priceKey = machine?.kind === 'ev' ? 'evPrice' : machine?.kind === 'ice' ? 'icePrice' : 'waterPrice';
  const restricted = group === 'revenueRecipients' ? ['machineId', 'name'] : group === 'meterReadings' ? ['machineId'] : [];
  const fields = previewFields(record).filter(({ path }) =>
    !restricted.includes(path) &&
    !/^(photos|water.defaults|ice.defaults|mini|fullSizeVending)\./.test(path) &&
    !(machine && ['kind', 'currency', 'preview.priceCurrency'].includes(path)) &&
    !path.startsWith('paymentGatewaySettings.overrides.') &&
    (markets[state.market].paymentGateways || !path.endsWith('.gateway')));
  return <div className="stack developer-fields">
    {[...fields.filter(field => field.path.startsWith('preview.')), ...fields.filter(field => !field.path.startsWith('preview.'))].map(field => {
      const path = field.path;
      const name = path === 'preview.price' && machine ? label(priceKey) + ' · ' + machine.currency : fieldLabels[path] ? label(fieldLabels[path]) : path.replaceAll('.', ' / ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, first => first.toUpperCase());
      const options = enums[group]?.[path] ?? (path === 'currency' ? markets[state.market].currencies : path.startsWith('kinds.') ? kinds : undefined);
      let control;
      if (group === 'machines' && path === 'location') {
        control = <select value={field.value === null ? '' : String(field.value)} onChange={e => writeField(path, e.target.value || null)}>
          <option value="">{label('unassignedLocation')}</option>
          {data.locations.map(item => <option value={item.id} key={item.id}>{lang === 'km' ? item.km : item.name}</option>)}
        </select>;
      } else if (path === 'machineId') {
        control = <select value={String(field.value)} onChange={e => writeField(path, e.target.value)}>
          {!data.machines.some(item => item.id === field.value) && <option value={String(field.value)}>{field.value}</option>}
          {data.machines.map(item => <option value={item.id} key={item.id}>{item.id} · {item.name}</option>)}
        </select>;
      } else if (options) {
        control = <select value={String(field.value)} onChange={e => writeField(path, e.target.value)}>
          {options.map(option => <option value={option} key={option}>{option in paymentGateways ? paymentGateways[option as keyof typeof paymentGateways] :
            option === 'on' ? label('operationOn') : option === 'off' ? label('operationOff') :
            option === '' ? label('gatewayUseDefault') : option === 'auto' ? label('developerAuto') :
            option === 'fullEnough' ? label('developerTankPresent') : option === 'empty' ? label('tankEmptyReading') :
            option === 'unknown' ? label('unavailable') : label(option)}</option>)}
        </select>;
      } else if (typeof field.value === 'boolean') {
        control = <input type="checkbox" checked={field.value} onChange={e => writeField(path, e.target.checked)}/>;
      } else {
        control = <PreviewInput field={field} disabled={path === 'preview.price' && machine?.status === 'offline'}
          write={value => writeField(path, value)}/>;
      }
      return <Field key={path} label={name}>{control}</Field>;
    })}
  </div>;
}

function PreviewInput({ field, write, disabled }: { field: PreviewField; write: (value: FieldValue) => void; disabled?: boolean }) {
  const { lang, today } = useApp();
  const label = (key: string) => tr(lang, key);
  const [draft, setDraft] = useState(field.value === null ? '' : String(field.value));
  const [invalid, setInvalid] = useState(false);
  const path = field.path;
  const numeric = typeof field.value === 'number' || field.value === null;
  function change(raw: string) {
    setDraft(raw);
    let value: FieldValue = raw;
    if (numeric) {
      if (!raw.trim() && path.startsWith('preview.')) value = null;
      else value = raw.trim() ? Number(raw) : NaN;
    }
    const date = /(?:^|\.)(?:day|due|replaced|last|next|installed|warrantyUntil)$/.test(path);
    const valid = !(typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER ||
      (value < 0 && !['preview.temperature', 'pin.lat', 'pin.lng'].includes(path)) ||
      (path === 'preview.price' && (!Number.isSafeInteger(value) || value <= 0)) ||
      (path === 'preview.sessionSeconds' && !Number.isSafeInteger(value)) ||
      (path === 'percent' && (value > 20 || Math.abs(Math.round(value * 100) - value * 100) > 1e-8)))) &&
      (!date || (/^\d{4}-\d{2}-\d{2}$/.test(raw) && Number.isFinite(Date.parse(raw)) && new Date(raw).toISOString().slice(0, 10) === raw)) &&
      (path !== 'lastSync' || Number.isFinite(Date.parse(raw))) &&
      (path !== 'day' || raw <= today);
    setInvalid(!valid);
    if (valid) write(value);
  }
  return <>
    <input disabled={disabled} value={draft} maxLength={500} placeholder={numeric && field.value === null ? label('developerAuto') : undefined}
      inputMode={numeric ? 'decimal' : undefined} aria-invalid={invalid || undefined} onChange={event => change(event.target.value)}/>
    {invalid && <small className="water-form-error">{label('developerInvalid')}</small>}
  </>;
}

function PreviewTextEditor({ path, titleKey }: { path: string; titleKey: string }) {
  const { state, set, lang } = useApp();
  const [scope, setScope] = useState(path);
  const [query, setQuery] = useState('');
  const [key, setKey] = useState(titleKey);
  const label = (name: string) => tr(lang, name);
  const patches = previewText(state.developerPreviews, state.market, lang, scope);
  const allPages = previewText(state.developerPreviews, state.market, lang, '*');
  const listedKeys = [titleKey, ...translationKeys.filter(name => name !== titleKey)];
  const queryText = query.trim().toLocaleLowerCase();
  const result = listedKeys.filter(name => (name + ' ' + label(name) + ' ' + (patches[name] ?? allPages[name] ?? '')).toLocaleLowerCase().includes(queryText)).slice(0, 60);
  const selected = key || result[0];
  const choices = selected && !result.includes(selected) ? [selected, ...result] : result;
  function write(value: string | undefined) {
    if (!selected) return;
    setKey(selected);
    set(old => ({ ...old, developerPreviews: setPreviewText(old.developerPreviews, state.market, lang, scope, selected, value) }));
  }
  return <>
    <Field label={label('developerTextScope')}><select value={scope} onChange={event => setScope(event.target.value)}>
      <option value={path}>{label('developerCurrentPage')}</option><option value="*">{label('developerAllPages')}</option>
    </select></Field>
    <Field label={label('developerSearchText')}><input type="search" value={query} onChange={event => { setQuery(event.target.value); setKey(''); }}/></Field>
    {selected && <>
      <Field label={label('developerTextKey')}><select value={selected} onChange={event => setKey(event.target.value)}>
        {choices.map(name => <option value={name} key={name}>{label(name)} · {name}</option>)}
      </select></Field>
      <Field label={label('developerText')}><textarea rows={3} maxLength={1000} value={patches[selected] ?? allPages[selected] ?? label(selected)}
        onChange={event => write(event.target.value)}/></Field>
      {Object.hasOwn(patches, selected) && <button type="button" className="text-button developer-reset" onClick={() => write(undefined)}>
        <RotateCcw size={15}/>{label('developerResetText')}
      </button>}
    </>}
  </>;
}
