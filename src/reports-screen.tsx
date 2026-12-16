import { useMemo, useRef, type ReactNode } from 'react';
import { Banknote, CalendarDays, Check, ChevronDown, ChevronRight, Download, FileText, MapPin, SlidersHorizontal, Smartphone, TrendingDown, TrendingUp, X } from 'lucide-react';
import {
  matchesReportScope, oldestReportDate, readReportScope, reportCsv, reportKind, reportKindLabel, reportKinds,
  reportPath, reportPeriods, summarizeReport, type ReportKind, type ReportScope,
} from './business-report';
import { useScreenState } from './screen-state';
import { useApp } from './context';
import { formatMoney } from './data';
import { categoryIcons } from './machine-icons';
import { downloadFile } from './download';
import { coffeeMenu } from './coffee-noodle';
import { displayDay, locale, translate } from './i18n';
import { ownsMachine } from './machine-access';
import { markets } from './markets';
import type { Currency } from './models';
import {
  CurrencyPicker, Empty, Field, LocationName, MachineName, Notice, ReceiptText, Section, TrendChart,
} from './ui';

export function Reports({ query }: { query: string }) {
  const { data, state, t, today, lang, go, operationTime } = useApp();
  const scope = useMemo(() => readReportScope(query, state.market, state.currency, today), [query, state.market, state.currency, today]);
  const { currency, market, period } = scope;
  const wallet = markets[market].wallet;
  const currencyLabel = (amount: number) => formatMoney(amount, currency);
  const number = new Intl.NumberFormat(locale(lang));
  const report = useMemo(() => summarizeReport(data.transactions, data.machines, scope, today, operationTime.minute),
    [data.transactions, data.machines, scope, today, operationTime.minute]);
  const { dates, rows, sums, change } = report;
  const oldest = oldestReportDate(today);
  const activeFilters = [scope.kind, scope.location, scope.machine].filter(value => value !== 'all').length;
  const owned = data.machines.filter(ownsMachine);
  const [search, setSearch] = useScreenState('machineSearch', '');
  const periodSheet = useRef<HTMLDialogElement>(null);
  const filterSheet = useRef<HTMLDialogElement>(null);
  const [breakdown, setBreakdown] = useScreenState('reportBreakdown', 'kind');
  const showLocations = breakdown === 'site';
  const [menuKind, setMenuKind] = useScreenState('menuKind', '');
  const menu = report.menus.find(group => group.kind === menuKind) ?? report.menus[0];
  const kindLabel = (kind: string) => reportKindLabel(kind, t);
  const unitLabel = (kind: string) => ['dryer', 'helmet', 'shoe'].includes(kind)
    ? t('unitWash') : t('unit' + kind[0].toUpperCase() + kind.slice(1));
  const inScope = owned.filter(machine => matchesReportScope(machine, { ...scope, machine: 'all' }));
  const machineOptions = inScope.filter(machine => machine.id === scope.machine ||
    [machine.id, machine.name, kindLabel(reportKind(machine))].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const quantities = new Map<string, number>(report.quantities);
  const units = (kind: string) => number.format(quantities.get(kind) ?? 0) + ' ' + unitLabel(kind);
  const selectedKind = reportKinds.find(kind => kind === scope.kind);
  const selectedMachine = owned.find(machine => machine.id === scope.machine);
  const dateLabel = dates && (displayDay(lang, dates[0], dates[0] === dates[1] || dates[0].slice(0,4) !== dates[1].slice(0,4)) + (dates[0] === dates[1] ? '' : ' – ' + displayDay(lang, dates[1], true)));
  const share = (amount: number) => sums.gross > 0 ? amount / sums.gross : 0;
  const percent = new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 1 });
  const delta = new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: change && Math.abs(change) < .001 ? 3 : 1, signDisplay: 'exceptZero' });
  const update = (change: Partial<ReportScope>) => {
    if (change.kind !== undefined || change.location !== undefined) setSearch('');
    go(reportPath({ ...scope, ...change }), { replace: true });
  };
  const comparison = change === null ? undefined : <span className={'sales-comparison' + (change < 0 ? ' down' : '')}>
    {change < 0 ? <TrendingDown size={15}/> : change > 0 ? <TrendingUp size={15}/> : null}
    {delta.format(change)} {t('comparison')}
  </span>;

  return <div className="reports-view">
    <div className="report-controls">
      <div className="toolbar">
        <button type="button" className="report-date" aria-haspopup="dialog" onClick={() => periodSheet.current?.showModal()}>
          <CalendarDays size={20}/>
          <span><b>{t(period)} <ChevronDown size={16}/></b><small>{dateLabel || t('reportPeriod')}</small></span>
        </button>
        <CurrencyPicker value={currency} onChange={value => update({ currency: value })}/>
        <button type="button" className="icon-button filter-button" aria-haspopup="dialog"
          aria-label={t('reportFilters')} title={t('reportFilters')} onClick={() => filterSheet.current?.showModal()}>
          <SlidersHorizontal size={20}/>{activeFilters > 0 && <b>{activeFilters}</b>}
        </button>
      </div>
      <dialog className="reports-sheet" ref={periodSheet} aria-label={t('reportPeriod')}>
        <div className="toolbar">
          <h2>{t('reportPeriod')}</h2>
          <button type="button" className="icon-button" aria-label={t('closeSplitMessage')} onClick={() => periodSheet.current?.close()}><X size={20}/></button>
        </div>
        {reportPeriods.map(value => <button key={value} type="button" className="period-option" aria-pressed={value === period}
          onClick={() => { periodSheet.current?.close(); update({ period: value }); }}>
          {t(value)}{value === period && <Check size={20}/>}
        </button>)}
      </dialog>
      {period === 'custom' && <div className="split-actions report-dates">
        <Field label={t('from')}><input type="date" min={oldest} max={today} value={scope.custom[0]} onChange={event => update({ custom: [event.target.value, scope.custom[1]] })}/></Field>
        <Field label={t('to')}><input type="date" min={oldest} max={today} value={scope.custom[1]} onChange={event => update({ custom: [scope.custom[0], event.target.value] })}/></Field>
      </div>}
      <dialog className="reports-sheet" ref={filterSheet} aria-label={t('reportFilters')}>
        <div className="toolbar">
          <h2>{t('reportFilters')}</h2>
          <button type="button" className="icon-button" aria-label={t('closeSplitMessage')} onClick={() => filterSheet.current?.close()}><X size={20}/></button>
        </div>
        <div className="report-fields">
          <Field label={t('typeFilter')}><select value={scope.kind} onChange={event => update({ kind: event.target.value, machine: 'all' })}>
            <option value="all">{t('allTypes')}</option>
            {selectedKind === undefined && scope.kind !== 'all' && <option value={scope.kind}>{t('unavailable')}</option>}
            {reportKinds.filter(kind => owned.some(machine => reportKind(machine) === kind) || kind === selectedKind)
              .map(kind => <option value={kind} key={kind}>{kindLabel(kind)}</option>)}
          </select></Field>
          <Field label={t('locationFilter')}><select value={scope.location} onChange={event => update({ location: event.target.value, machine: 'all' })}>
            <option value="all">{t('allLocations')}</option>
            {data.locations.map(item => <option value={item.id} key={item.id}>{lang === 'km' ? item.km : item.name}</option>)}
            {scope.location === '' || owned.some(item => item.location === null) ? <option value="">{t('unassignedLocation')}</option> : null}
            {scope.location && scope.location !== 'all' && !data.locations.some(item => item.id === scope.location) &&
              <option value={scope.location}>{t('unavailable')}</option>}
          </select></Field>
          {(inScope.length > 8 || search) && <Field label={t('searchMachines')}>
            <input type="search" value={search} placeholder={t('device')} onChange={event => setSearch(event.target.value)}/>
          </Field>}
          <Field label={t('machine')}><select value={scope.machine} onChange={event => update({ machine: event.target.value })}>
            <option value="all">{t('allMachine')}</option>
            {scope.machine !== 'all' && !machineOptions.some(item => item.id === scope.machine) &&
              <option value={scope.machine}>{t('unavailable')}</option>}
            {machineOptions.map(item => <option key={item.id} value={item.id}><MachineName machine={item}/> · {item.id}</option>)}
          </select></Field>
        </div>
        {(activeFilters > 0 || search) && <button type="button" className="text-button" onClick={() => update({ kind: 'all', location: 'all', machine: 'all' })}>{t('clear')}</button>}
        <button className="primary full" type="button" onClick={() => filterSheet.current?.close()}>{t('showReport')}</button>
      </dialog>
      {activeFilters > 0 && <div className="report-filter-tags">
        {scope.kind !== 'all' && <span>{selectedKind ? kindLabel(selectedKind) : t('unavailable')}</span>}
        {scope.location !== 'all' && <span><LocationName id={scope.location}/></span>}
        {scope.machine !== 'all' && <span>{selectedMachine ? <MachineName machine={selectedMachine}/> : t('unavailable')}</span>}
      </div>}
    </div>
    {!dates ? <Notice>{t('invalidRange')}</Notice> : <>
      <div className="sales-summary card">
        <div className="toolbar">
          <span>{t('gross')}</span>
          <button type="button" className="report-export" disabled={!rows.length} onClick={() => downloadFile(
            reportCsv(rows, scope), 'text/csv;charset=utf-8', 'SAAT-sales-' + currency + '-' + dates.join('_') + '.csv',
          )}><Download size={18}/>{t('exportCsv')}</button>
        </div>
        <div className="sales-summary-main">
          <strong>{currencyLabel(sums.gross)}</strong>
          {comparison}
        </div>
        {report.comparison && <div className="previous-period">
          <span>{displayDay(lang, report.comparison.dates[0])}{report.comparison.dates[0] !== report.comparison.dates[1] &&
            ' – ' + displayDay(lang, report.comparison.dates[1])}{report.comparison.until && ' · ' + report.comparison.until}</span>
          <b>{currencyLabel(report.comparison.amount)}</b>
        </div>}
        <div className="sales-summary-side">
          {wallet && <div><span>{t('earnings')}</span><strong>{currencyLabel(sums.owner)}</strong></div>}
          <button type="button" onClick={() => go(reportPath(scope, 'ledger'))}>
            <span>{t('saleCount')}</span><strong>{number.format(sums.count)}</strong><ChevronRight size={16}/>
          </button>
        </div>
      </div>
      {market === 'VN' && <button className="row card report-tax-link" onClick={() => go('tax-reporting')}><FileText size={18}/>
        <span className="row-content"><strong>{t('taxReporting')}</strong></span><ChevronRight size={16}/>
      </button>}
      {rows.length ? <>
        <Section title={t('trend')} action={
          <button type="button" className="text-button" onClick={() => go(reportPath(scope, 'ledger'))}>
            <ReceiptText size={18}/>{t('ledger')}
          </button>
        }>
          <TrendChart key={dates.join('/') + currency} rows={rows} currency={currency} start={dates[0]} end={dates[1]}/>
        </Section>
        <Section title={t('paymentMix')}>
          <div className="card stack compact pad payment-card">
            <div className="payment-meter" aria-hidden="true"><span style={{ width: share(sums.cash) * 100 + '%' }}/></div>
            {([['cash', sums.cash], ['digital', sums.digital]] as const).map(([method, amount]) =>
              <button type="button" className={'payment-line ' + method} key={method} onClick={() => go(reportPath(scope, 'ledger', method))}>
                <span className="method-symbol">{method === 'cash' ? <Banknote size={20}/> : <Smartphone size={20}/>}</span>
                <span>{t(method)}<small>{number.format(report.byPayment[method].count)} · {percent.format(share(amount))}</small></span>
                <span><strong>{currencyLabel(amount)}</strong>{wallet && <small>{t('earnings')} · {currencyLabel(report.byPayment[method].owner)}</small>}</span>
                <ChevronRight size={16}/>
              </button>)}
            {!wallet && <p className="section-note">{t('directPayments')}</p>}
          </div>
        </Section>
        <div className="segmented-tabs breakdown-switch" role="group" aria-label={t('reportsTab')}>
          <button type="button" aria-pressed={!showLocations} onClick={() => setBreakdown('kind')}>{t('type')}</button>
          <button type="button" aria-pressed={showLocations} onClick={() => setBreakdown('site')}>{t('locations')}</button>
        </div>
        {!showLocations && <ReportBreakdown key="kind" group="kind" title={t('typeBreak')} values={report.kindSales} gross={sums.gross} currency={currency}
          icon={(kind: ReportKind) => {
            const Icon = categoryIcons[kind];
            return <Icon aria-hidden="true"/>;
          }}
          label={kindLabel} detail={units} drill={kind => go(reportPath({ ...scope, kind }, 'ledger'))}/>}
        {!showLocations && menu && <ReportBreakdown key={menu.kind} group={'items-' + menu.kind} title={t('menuItemSales')}
          action={report.menus.length === 1 ? <span className="menu-kind">{kindLabel(menu.kind)}</span> :
            <label className="menu-kind">
              <span>{kindLabel(menu.kind)}</span><ChevronDown size={16} aria-hidden="true"/>
              <select value={menu.kind} aria-label={t('menuItemSales') + ' · ' + t('type')}
                onChange={event => setMenuKind(event.target.value)}>
                {report.menus.map(group => <option key={group.kind} value={group.kind}>{kindLabel(group.kind)}</option>)}
              </select>
            </label>}
          values={menu.items.map(item => [item.name, item.gross])} currency={currency} gross={menu.gross}
          label={key => {
            const preset = menu.kind === 'coffee' && coffeeMenu.find(item => item.name[0] === key);
            return preset ? translate(lang, preset.name) : key;
          }}
          detail={(_, index) => number.format(menu.items[index].quantity) + ' ' + unitLabel(menu.kind)}
          drill={key => {
            const target = reportPath({ ...scope, kind: menu.kind }, 'ledger');
            go(target + '&item=' + encodeURIComponent(key));
          }}/>}
        {showLocations && <ReportBreakdown key="site" group="site" title={t('locationBreak')} values={report.locationSales} gross={sums.gross} currency={currency}
          icon={() => <MapPin aria-hidden="true"/>} label={key => <LocationName id={key}/>} drill={location => go(reportPath({ ...scope, location }, 'ledger'))}/>}
      </> : <Empty message={t('noReportSales')}/>}
    </>}
  </div>;
}

function ReportBreakdown<K extends string>({ group, title, action, values, icon, gross, currency, label, drill, detail }: {
  group: string; title: string; action?: ReactNode; values: readonly (readonly [K, number])[]; icon?: (key: K) => ReactNode; gross: number; currency: Currency;
  label: (key: K) => ReactNode; drill: (key: K) => void; detail?: (key: K, index: number) => string;
}) {
  const { t, lang } = useApp();
  const [limit, setLimit] = useScreenState('limit-' + group, 4);
  const percent = new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 1 });
  return <Section title={title} action={action}><div className="card pad stack compact breakdown-group">
    {values.slice(0, limit).map(([key, amount], index) => <button type="button" className={icon ? "report-breakdown-row with-symbol" : "report-breakdown-row"} key={key} onClick={() => drill(key)}>
      {icon && <span className="report-symbol">{icon(key)}</span>}
      <span className="breakdown-content">
        <span>{label(key)}{detail && <small>{detail(key, index)}</small>}</span>
        <span><strong>{formatMoney(amount, currency)}</strong><small>{percent.format(amount / Math.max(1, gross))}</small></span>
      </span>
      <span className="progress" aria-hidden="true"><span style={{ width: amount / Math.max(1, gross) * 100 + '%' }}/></span>
      <ChevronRight size={16}/>
    </button>)}
    {values.length > 4 && <button className="text-button" type="button" aria-expanded={limit > 4}
      onClick={() => setLimit(limit >= values.length ? 4 : limit + 10)}>
      {t(limit >= values.length ? 'reportShowLess' : 'more')}{limit < values.length && ' (' + (values.length - limit) + ')'}
    </button>}
  </div></Section>;
}
