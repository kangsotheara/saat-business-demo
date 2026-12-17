import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Activity, ArrowDown, ArrowUpRight, Bell, Building2, Check, ChevronRight, CircleAlert,
  CreditCard, Droplet, Eye, Headphones, House, LayoutGrid, MapPin, Package, QrCode, ReceiptText,
  Search, Settings, Settings2, ShieldCheck, ShoppingCart, Sparkles, TrendingUp, UserRound, Wallet, Wifi,
  WifiOff, Wrench, X, type LucideIcon,
} from 'lucide-react';
import { useApp } from './context';
import { previewPatch } from './developer-preview';
import { displayDay, displaySync, locale, translate } from './i18n';
import { reportChartScale } from './chart-scale';
import { artByKind, formatMoney, offsetDay, total } from './data';
import type { Currency, Machine, Transaction } from './models';
import { canManageMachine, machineRole } from './machine-access';
import { markets } from './markets';
import { machineLocationOverride, machineOperatingState } from './service';

export { Activity, ArrowDown, ArrowUpRight, Bell, Building2, Check, ChevronRight, CircleAlert, CreditCard,
  Droplet, Headphones, House, LayoutGrid, MapPin, Package, QrCode, ReceiptText, Search, Settings2,
  ShieldCheck, ShoppingCart, Sparkles, TrendingUp, UserRound, Wallet, Wifi, WifiOff, Wrench };

export function ProductArt({ art, alt, className = '' }: { art: number; alt: string; className?: string }) {
  const x = art % 4 * (100 / 3);
  const y = Math.floor(art / 4) * (100 / 3);
  return <span role="img" aria-label={alt} className={'product-art ' + className} style={{ backgroundPosition: x + '% ' + y + '%' }} />;
}
export function Section({ title, action, children, className = '' }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={'section ' + className}><div className="section-heading"><h2>{title}</h2>{action}</div>{children}</section>;
}
export function LinkButton({ label, to }: { label: string; to: string }) {
  const { go } = useApp();
  return <button className="text-button" onClick={() => go(to)}>{label}<ChevronRight size={15} /></button>;
}
export function Action({ label, icon: Icon, to, color = 'cyan' }: { label: string; icon: LucideIcon; to: string; color?: string }) {
  const { go } = useApp();
  return <button className="quick-action" onClick={() => go(to)}><span className={'icon-tile ' + color}><Icon size={21} /></span><span>{label}</span></button>;
}
export function IconTile({ icon: Icon, color = 'cyan' }: { icon: LucideIcon; color?: string }) {
  return <span className={'icon-tile ' + color}><Icon size={19} /></span>;
}
export function Metric({ icon: Icon, value, label, color = 'cyan', foot, onClick }: { icon: LucideIcon; value: string | number; label: string; color?: string; foot?: string; onClick?: () => void }) {
  const content = <><IconTile icon={Icon} color={color}/><strong>{value}</strong><span>{label}</span>{foot && <small>{foot}</small>}</>;
  return onClick ? <button className="metric card" onClick={onClick}>{content}</button> : <div className="metric card">{content}</div>;
}
export function Badge({ code }: { code: string }) {
  const { t } = useApp();
  return <span className={'badge ' + code}><span aria-hidden="true" />{t(code)}</span>;
}
export function FilterBar({ value, options, onChange, label }: { label?: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) {
  const { t } = useApp();
  const track = useRef<HTMLDivElement>(null);
  const scrollable = options.length > 4;
  useLayoutEffect(() => {
    const bar = track.current;
    if (!scrollable || !bar) return;
    const selected = bar.querySelector('button[aria-pressed=true]');
    if (!selected) return;
    const rect = selected.getBoundingClientRect();
    const bounds = bar.getBoundingClientRect();
    if (rect.left < bounds.left + 4) bar.scrollLeft += rect.left - bounds.left - 4;
    else if (rect.right > bounds.right - 4) bar.scrollLeft += rect.right - bounds.right + 4;
  }, [scrollable, value]);
  return <div ref={track} role="group" aria-label={label ?? t('filters')}
    className={'segmented-tabs filter-bar' + (scrollable ? ' segmented-tabs--scroll' : '')}>
    {options.map(option => <button type="button" key={option.value}
      aria-pressed={value === option.value} onClick={() => onChange(option.value)}>{option.label}</button>)}
  </div>;
}
export function CurrencyPicker({ value, onChange }: { value?: Currency; onChange?: (currency: Currency) => void } = {}) {
  const { state, set, t } = useApp();
  const currencies: readonly Currency[] = markets[state.market].currencies;
  const currency = value ?? state.currency;
  if (currencies.length === 1) return <span className="currency currency-single" aria-label={t('currency') + ' ' + currency}>{currency}</span>;
  return <div className="currency segmented-tabs" role="group" aria-label={t('currency')}>{currencies.map(item =>
    <button type="button" key={item} aria-pressed={currency === item} className={currency === item ? 'selected' : ''}
      onClick={() => onChange ? onChange(item) : set(old => ({ ...old, currency: item }))}>{item}</button>)}</div>;
}
export function LocationName({ id, address = false }: { id: string | null; address?: boolean }) {
  const { data, lang, t } = useApp();
  const location = data.locations.find(item => item.id === id);
  if (!location) return <>{id || t('unassignedLocation')}</>;
  return <>{address ? translate(lang,location.address) : lang === 'km' ? location.km : location.name}</>;
}
export function MachineLocation({ machine }: { machine: Machine }) {
  const { state } = useApp();
  const label = machineLocationOverride(state, machine);
  return label ? <>{label}</> : <LocationName id={machine.location}/>;
}
export function MachineName({ machine }: { machine: Machine }) {
  const { lang, t, state } = useApp();
  const name = previewPatch(state.developerPreviews, state.market, 'machines', machine.id)?.name;
  return <>{machine.device || lang === 'en' || typeof name === 'string' || (machine.kind === 'noodle' && machine.name !== 'SAAT Noodle Locker') ? machine.name : 'SAAT ' + t(machine.kind)}</>;
}
export function Empty({ message, action }: { message?: string; action?: ReactNode }) {
  const { t } = useApp();
  return <div className="blank card"><IconTile icon={LayoutGrid}/><h3>{t('emptyTitle')}</h3><p>{message ?? t('emptyText')}</p>{action}</div>;
}
export function FormSheet({ title, icon: Icon, onCancel, children }: {
  title: string; icon: LucideIcon; onCancel: () => void; children: ReactNode;
}) {
  const { t } = useApp();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    element.querySelector<HTMLInputElement>('[data-initial-focus]')?.focus();
    return () => element.close();
  }, []);

  return <dialog className="form-sheet" ref={dialog} closedby="any"
    aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onCancel(); }}>
    <div className="toolbar">
      <h2 id={titleId}><Icon size={21} aria-hidden="true"/>{title}</h2>
      <button type="button" className="icon-button" aria-label={t('closeSplitMessage')} onClick={onCancel}>
        <X size={20}/>
      </button>
    </div>
    {children}
  </dialog>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}
export function DataList({ entries }: { entries: [ReactNode, ReactNode][] }) {
  return <dl className="data-list">{entries.map(([label, value], index) => <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
export function Notice({ children, tone = 'warn' }: { children: ReactNode; tone?: 'warn' | 'info' | 'danger' }) {
  return <div className={'notice ' + tone}><CircleAlert size={18}/><div>{children}</div></div>;
}
export function MachineSettingsButton({ machine }: { machine: Machine }) {
  const { go, t } = useApp();
  if (!canManageMachine(machine)) return null;
  return <button type="button" className="primary machine-settings-button" aria-label={t('settings')}
    onClick={() => go('machine-settings/' + machine.id)}>
    <Settings size={19} aria-hidden="true"/><span>{t('settings')}</span>
  </button>;
}

export function MachineCard({ machine, actionable }: { machine: Machine; actionable?: boolean }) {
  const { fleet, operationTime, t, go, lang, state } = useApp();
  const operation = machineOperatingState(state, machine, operationTime);
  const role = machineRole(machine);
  const sums = fleet.sales.get(machine.id) ?? { gross: 0, count: 0 };
  const issue = fleet.issues.get(machine.id);
  const canAct = actionable && canManageMachine(machine);
  return <div className={'machine-card' + (actionable ? ' card' : '')}>
    <button className="row machine-row" onClick={() => go('machine/' + machine.id)}>
      <ProductArt art={artByKind[machine.kind]} alt={t(machine.kind)} />
      <span className="row-content">
        <strong className="machine-identity">
          <MachineName machine={machine}/>
          {role !== 'owner' && <span className={'machine-role ' + role}>
            {role === 'viewer' ? <Eye size={14} aria-hidden="true"/> : <UserRound size={14} aria-hidden="true"/>}
            {t(role)}
          </span>}
        </strong>
        <small>{machine.id} · <MachineLocation machine={machine}/></small>
        <span className="row-meta">{formatMoney(sums.gross, machine.currency)} <span>· {sums.count} {t('saleCount')}</span></span>
        <small className="sync-line">{t('synced')} {displaySync(lang,machine.lastSync)}</small>
      </span>
      <span className="row-right"><Badge code={machine.status}/>
        {operation !== 'operationOn' && <Badge code={operation}/>}
      </span><ChevronRight size={15}/>
    </button>
    {issue && <div className="issue-line">
      <span><CircleAlert size={14}/>{t(issue.reason)}{issue.due && ' · ' + displayDay(lang, issue.due)}</span>
      {canAct && (issue.ticket ? <LinkButton to={'ticket/' + issue.ticket.id} label={issue.ticket.id}/>
        : issue.supply && !issue.category ? <LinkButton to={'supply/' + issue.supply} label={t('supplies')}/>
        : issue.category ? <LinkButton to={'service/new/' + machine.id + '?reason=' + issue.category} label={t('newRequest')}/>
        : <LinkButton to={'machine/' + machine.id} label={t('details')}/>)}
    </div>}
  </div>;
}
export function TransactionRow({ row, earnings }: { row: Transaction; earnings?: boolean }) {
  const { data, go, lang, t } = useApp();
  const machine = data.machines.find(item => item.id === row.machineId);
  return <button className="row transaction-row" onClick={() => go('transaction/' + row.id)}>
    <IconTile icon={row.payment === 'cash' ? Wallet : CreditCard} color={row.payment === 'cash' ? 'mint' : 'blue'}/>
    <span className="row-content"><strong>{machine ? <MachineName machine={machine}/> : row.machineId}</strong><small>{row.machineId} · {displayDay(lang,row.day)} · {row.time} · {t(row.payment)}</small>{row.itemName && <small>{row.itemName}</small>}</span>
    <span className="row-right amount"><strong>{formatMoney(earnings ? row.owner : row.gross,row.currency)}</strong><small>{t(earnings ? 'earnings' : 'gross')}</small></span><ChevronRight size={15}/>
  </button>;
}
export function TrendChart({ rows, currency, end, start }: { rows: Transaction[]; currency: Currency; end: string; start: string }) {
  const { lang } = useApp();
  const days: string[] = [];
  for (let day = start; day <= end && days.length < 90; day = offsetDay(day, 1)) days.push(day);
  const chunk = Math.max(1, Math.ceil(days.length / 15));
  const buckets = days.filter((_, index) => index % chunk === 0).map((day, index) => {
    const last = days[Math.min(index * chunk + chunk - 1, days.length - 1)];
    return { key: day, label: displayDay(lang,day) + (last === day ? '' : ' – ' + displayDay(lang,last)), shortLabel: index % Math.ceil(days.length / chunk / 4) === 0 ? day.slice(8) + '/' + day.slice(5,7) : '', amount: total(rows.filter(row => row.day >= day && row.day <= last)).gross };
  });
  if (buckets.length === 1) {
    buckets.splice(0,1,...Array.from({ length: 12 }, (_, index) => index * 2).map(hour => {
      const lower = String(hour).padStart(2,'0') + ':00';
      const upper = String(hour + 2).padStart(2,'0') + ':00';
      return { key:lower, label:lower + '–' + upper, shortLabel: hour % 6 === 0 ? lower : '',
        amount:total(rows.filter(row => row.day === start && row.time >= lower && row.time < upper)).gross };
    }));
  }
  return <SalesBarChart buckets={buckets} amount={total(rows).gross} currency={currency} label="gross" compactAxis/>;
}
export function SalesBarChart({ buckets, amount, currency, label, compactAxis = false }: {
  compactAxis?: boolean;
  buckets: { key: string; label: string; shortLabel?: string; amount: number }[];
  amount: number; currency: Currency; label: string;
}) {
  const { t, lang } = useApp();
  const [selected, setSelected] = useState<string | null>(null);
  const peak = Math.max(1,...buckets.map(bucket => bucket.amount));
  const scale = compactAxis ? reportChartScale(peak, currency, locale(lang)) : null;
  const max = scale?.max ?? peak;
  const active = buckets.find(bucket => bucket.key === selected);
  return <div className="card chart">
    <div className="chart-caption"><span>{t(label)} · {currency}</span><strong aria-live="polite">{active ? active.label + ' · ' + formatMoney(active.amount,currency) : formatMoney(amount,currency)}</strong></div>
    <div className="chart-area">
      <div className="chart-axis">{scale ? scale.ticks.map(({ value, label }) =>
        <span key={value} title={formatMoney(value, currency)}>
          <span aria-hidden="true">{label}</span><span className="sr-only">{formatMoney(value, currency)}</span>
        </span>
      ) : [max, Math.round(max / 2), 0].map((value, index) => <span key={index}>{formatMoney(value, currency)}</span>)}</div>
      <div className="bars-grid"><div className="bars">{buckets.map((bucket,index) => <button key={bucket.key} className={selected === bucket.key ? 'active' : ''} onClick={() => setSelected(selected === bucket.key ? null : bucket.key)} aria-pressed={selected === bucket.key} aria-label={bucket.label + ': ' + formatMoney(bucket.amount,currency)} title={bucket.label + ' · ' + formatMoney(bucket.amount,currency)}>
        <span style={{ height: bucket.amount / max * 100 + '%', minHeight: bucket.amount > 0 ? 2 : 0 }}/><small>{bucket.shortLabel ?? (index % Math.max(1,Math.ceil(buckets.length / 5)) === 0 ? bucket.label : '')}</small>
      </button>)}</div></div>
    </div>
  </div>;
}
export function Timeline({ codes, current }: { codes: string[]; current: string }) {
  const { t } = useApp();
  const active = codes.indexOf(current);
  return <ol className="timeline">{codes.map((code, index) => <li key={code} className={index <= active ? 'done' : ''}><span>{index <= active && <Check size={13}/>}</span><div>{t(code)}</div></li>)}</ol>;
}
