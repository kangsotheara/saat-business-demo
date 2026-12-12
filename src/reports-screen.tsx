import { useMemo, type ReactNode } from 'react';
import { CalendarDays, ChevronRight, Download, FileText, SlidersHorizontal, TrendingDown, TrendingUp } from 'lucide-react';
import {
  matchesReportScope, oldestReportDate, readReportScope, reportCsv, reportPath, reportPeriods, summarizeReport, type ReportScope,
} from './business-report';
import { useScreenState } from './screen-state';
import { useApp } from './context';
import { formatMoney, kinds } from './data';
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
  const [showFilters, setShowFilters] = useScreenState('showFilters', false);
  const inScope = owned.filter(machine => matchesReportScope(machine, { ...scope, machine: 'all' }));
  const machineOptions = inScope.filter(machine => machine.id === scope.machine ||
    [machine.id, machine.name, t(machine.kind)].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const quantities = new Map<string, number>(report.quantities);
  const units = (kind: string) => number.format(quantities.get(kind) ?? 0) + ' ' + t('unit' + kind[0].toUpperCase() + kind.slice(1));
  const selectedKind = kinds.find(kind => kind === scope.kind);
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

  return <>
    <div className="card pad stack compact report-controls">
      <div className="toolbar">
        <span className="report-date"><CalendarDays size={16}/>{dateLabel || t('reportPeriod')}</span>
        <CurrencyPicker value={currency} onChange={value => update({ currency: value })}/>
      </div>
      <div className="period-picker" role="group" aria-label={t('reportPeriod')}>
        {reportPeriods.map(value => <button key={value} type="button" aria-pressed={value === period}
          onClick={() => update({ period: value })}>{t(value)}</button>)}
      </div>
      {period === 'custom' && <div className="split-actions report-dates">
        <Field label={t('from')}><input type="date" min={oldest} max={today} value={scope.custom[0]} onChange={event => update({ custom: [event.target.value, scope.custom[1]] })}/></Field>
        <Field label={t('to')}><input type="date" min={oldest} max={today} value={scope.custom[1]} onChange={event => update({ custom: [scope.custom[0], event.target.value] })}/></Field>
      </div>}
      <details className="report-scope" open={showFilters} onToggle={event => setShowFilters(event.currentTarget.open)}>
        <summary><SlidersHorizontal size={15}/>{t('reportFilters')}{activeFilters > 0 && <b>{activeFilters}</b>}</summary>
        <div className="report-fields">
          <Field label={t('typeFilter')}><select value={scope.kind} onChange={event => update({ kind: event.target.value, machine: 'all' })}>
            <option value="all">{t('allTypes')}</option>
            {selectedKind === undefined && scope.kind !== 'all' && <option value={scope.kind}>{t('unavailable')}</option>}
            {kinds.filter(kind => owned.some(machine => machine.kind === kind) || kind === selectedKind)
              .map(kind => <option value={kind} key={kind}>{t(kind)}</option>)}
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
        <button className="secondary full" type="button" onClick={() => setShowFilters(false)}>{t('showReport')}</button>
      </details>
      {activeFilters > 0 && <div className="report-filter-tags">
        {scope.kind !== 'all' && <span>{selectedKind ? t(selectedKind) : t('unavailable')}</span>}
        {scope.location !== 'all' && <span><LocationName id={scope.location}/></span>}
        {scope.machine !== 'all' && <span>{selectedMachine ? <MachineName machine={selectedMachine}/> : t('unavailable')}</span>}
      </div>}
    </div>
    {!dates ? <Notice>{t('invalidRange')}</Notice> : <>
      <div className="sales-summary card">
        <div className="sales-summary-main">
          <span>{t('gross')}</span>
          <strong>{currencyLabel(sums.gross)}</strong>
          {comparison}
        </div>
        <div className="sales-summary-side">
          {wallet && <div><span>{t('earnings')}</span><strong>{currencyLabel(sums.owner)}</strong></div>}
          <div><span>{t('saleCount')}</span><strong>{number.format(sums.count)}</strong></div>
        </div>
        {report.comparison && <div className="previous-period">
          <span>{displayDay(lang, report.comparison.dates[0])}{report.comparison.dates[0] !== report.comparison.dates[1] &&
            ' – ' + displayDay(lang, report.comparison.dates[1])}{report.comparison.until && ' · ' + report.comparison.until}</span>
          <b>{currencyLabel(report.comparison.amount)}</b>
        </div>}
      </div>
      <div className="report-file-actions">
        <button className="primary" onClick={() => go(reportPath(scope, 'ledger'))}><ReceiptText size={17}/>{t('ledger')}</button>
        <button className="secondary" disabled={!rows.length} onClick={() => downloadFile(
          reportCsv(rows, scope), 'text/csv;charset=utf-8', 'SAAT-sales-' + currency + '-' + dates.join('_') + '.csv',
        )}><Download size={17}/>{t('exportCsv')}</button>
      </div>
      {market === 'VN' && <button className="row card report-tax-link" onClick={() => go('tax-reporting')}><FileText size={18}/>
        <span className="row-content"><strong>{t('taxReporting')}</strong></span><ChevronRight size={16}/>
      </button>}
      {rows.length ? <>
        <Section title={t('trend')}><TrendChart key={dates.join('/') + currency} rows={rows} currency={currency} start={dates[0]} end={dates[1]}/></Section>
        <Section title={t('paymentMix')}>
          <div className="card stack compact pad payment-card">
            <div className="payment-meter" aria-hidden="true"><span style={{ width: share(sums.cash) * 100 + '%' }}/></div>
            {([['cash', sums.cash], ['digital', sums.digital]] as const).map(([method, amount]) =>
              <button type="button" className={'payment-line ' + method} key={method} onClick={() => go(reportPath(scope, 'ledger', method))}>
                <span className="payment-dot"/>
                <span>{t(method)}<small>{number.format(report.byPayment[method].count)} · {percent.format(share(amount))}</small></span>
                <span><strong>{currencyLabel(amount)}</strong>{wallet && <small>{t('earnings')} · {currencyLabel(report.byPayment[method].owner)}</small>}</span>
                <ChevronRight size={15}/>
              </button>)}
            {!wallet && <p className="section-note">{t('directPayments')}</p>}
          </div>
        </Section>
        <ReportBreakdown group="kind" title={t('typeBreak')} values={report.kindSales} gross={sums.gross} currency={currency}
          label={t} detail={units} drill={kind => go(reportPath({ ...scope, kind }, 'ledger'))}/>
        {report.menu.length > 0 && <ReportBreakdown group="coffee" title={t('coffee') + ' · ' + t('menuSales')}
          values={report.menu.map(item => [item.name, item.gross])} currency={currency}
          gross={report.menu.reduce((sum, drink) => sum + drink.gross, 0)}
          label={key => {
            const preset = coffeeMenu.find(item => item.name[0] === key);
            return preset ? translate(lang, preset.name) : key;
          }}
          detail={(_, index) => number.format(report.menu[index].quantity) + ' ' + t('unitCoffee')}
          drill={key => {
            const target = reportPath({ ...scope, kind: 'coffee' }, 'ledger');
            go(target + '&item=' + encodeURIComponent(key));
          }}/>}
        <ReportBreakdown group="site" title={t('locationBreak')} values={report.locationSales} gross={sums.gross} currency={currency}
          label={key => <LocationName id={key}/>} drill={location => go(reportPath({ ...scope, location }, 'ledger'))}/>
      </> : <Empty message={t('noReportSales')}/>}
    </>}
  </>;
}

function ReportBreakdown({ group, title, values, gross, currency, label, drill, detail }: {
  group: string; title: string; values: readonly (readonly [string, number])[]; gross: number; currency: Currency;
  label: (key: string) => ReactNode; drill: (key: string) => void; detail?: (key: string, index: number) => string;
}) {
  const { t, lang } = useApp();
  const [limit, setLimit] = useScreenState('limit-' + group, 4);
  const percent = new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 1 });
  return <Section title={title}><div className="card pad stack compact breakdown-group">
    {values.slice(0, limit).map(([key, amount], index) => <button type="button" className="report-breakdown-row" key={key} onClick={() => drill(key)}>
      <span className="breakdown-content">
        <span>{label(key)}{detail && <small>{detail(key, index)}</small>}</span>
        <span><strong>{formatMoney(amount, currency)}</strong><small>{percent.format(amount / Math.max(1, gross))}</small></span>
      </span>
      <span className="progress" aria-hidden="true"><span style={{ width: amount / Math.max(1, gross) * 100 + '%' }}/></span>
      <ChevronRight size={15}/>
    </button>)}
    {values.length > 4 && <button className="text-button" type="button" aria-expanded={limit > 4}
      onClick={() => setLimit(limit >= values.length ? 4 : limit + 10)}>
      {t(limit >= values.length ? 'reportShowLess' : 'more')}{limit < values.length && ' (' + (values.length - limit) + ')'}
    </button>}
  </div></Section>;
}
