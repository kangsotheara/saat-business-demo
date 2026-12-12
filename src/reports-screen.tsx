import { useMemo, useState, type ReactNode } from 'react';
import { CalendarDays, ChevronRight, Download, FileText, SlidersHorizontal, TrendingDown, TrendingUp } from 'lucide-react';
import {
  matchesReportScope, oldestReportDate, readReportScope, reportCsv, reportPath, reportPeriods, summarizeReport, type ReportScope,
} from './business-report';
import { useApp } from './context';
import { formatMoney, kinds } from './data';
import { downloadFile } from './download';
import { displayDay, locale } from './i18n';
import { ownsMachine } from './machine-access';
import { markets } from './markets';
import type { Currency } from './models';
import {
  CurrencyPicker, DataList, Empty, Field, LocationName, MachineName, Notice, ReceiptText, Section, TrendChart,
} from './ui';

export function Reports({ query }: { query: string }) {
  const { data, state, t, today, lang, go } = useApp();
  const scope = useMemo(() => readReportScope(query, state.market, state.currency, today), [query, state.market, state.currency, today]);
  const { currency, market, period } = scope;
  const wallet = markets[market].wallet;
  const currencyLabel = (amount: number) => formatMoney(amount, currency);
  const number = new Intl.NumberFormat(locale(lang));
  const report = useMemo(() => summarizeReport(data.transactions, data.machines, scope, today),
    [data.transactions, data.machines, scope, today]);
  const { dates, rows, sums, change } = report;
  const oldest = oldestReportDate(today);
  const activeFilters = [scope.kind, scope.location, scope.machine].filter(value => value !== 'all').length;
  const owned = data.machines.filter(ownsMachine);
  const machineOptions = owned.filter(machine => matchesReportScope(machine, { ...scope, machine: 'all' }));
  const selectedKind = kinds.find(kind => kind === scope.kind);
  const selectedMachine = owned.find(machine => machine.id === scope.machine);
  const dateLabel = dates && (displayDay(lang, dates[0], true) + (dates[0] === dates[1] ? '' : ' – ' + displayDay(lang, dates[1], true)));
  const share = (amount: number) => sums.gross > 0 ? amount / sums.gross : 0;
  const percent = new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 1 });
  const delta = new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  const update = (change: Partial<ReportScope>) => go(reportPath({ ...scope, ...change }), { replace: true });
  const comparison = change === null ? undefined : <span className={'sales-comparison' + (change < 0 ? ' down' : '')}>
    {change < 0 ? <TrendingDown size={15}/> : <TrendingUp size={15}/>}
    {delta.format(change)} {t('comparison')}
  </span>;

  return <>
    <div className="card pad stack compact report-controls">
      <div className="toolbar">
        <span className="report-date"><CalendarDays size={16}/>{dateLabel || t('reportPeriod')}</span>
        <CurrencyPicker value={currency} onChange={value => update({ currency: value })}/>
      </div>
      <Field label={t('reportPeriod')}><select value={period} onChange={event => {
        const next = reportPeriods.find(value => value === event.target.value);
        if (next) update({ period: next });
      }}>{reportPeriods.map(value => <option value={value} key={value}>{t(value)}</option>)}</select></Field>
      {period === 'custom' && <div className="split-actions report-dates">
        <Field label={t('from')}><input type="date" min={oldest} max={today} value={scope.custom[0]} onChange={event => update({ custom: [event.target.value, scope.custom[1]] })}/></Field>
        <Field label={t('to')}><input type="date" min={oldest} max={today} value={scope.custom[1]} onChange={event => update({ custom: [scope.custom[0], event.target.value] })}/></Field>
      </div>}
      <details className="report-scope">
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
          <Field label={t('machine')}><select value={scope.machine} onChange={event => update({ machine: event.target.value })}>
            <option value="all">{t('allMachine')}</option>
            {scope.machine !== 'all' && !machineOptions.some(item => item.id === scope.machine) &&
              <option value={scope.machine}>{t('unavailable')}</option>}
            {machineOptions.map(item => <option key={item.id} value={item.id}><MachineName machine={item}/> · {item.id}</option>)}
          </select></Field>
        </div>
        {activeFilters > 0 && <button type="button" className="text-button" onClick={() => update({ kind: 'all', location: 'all', machine: 'all' })}>{t('clear')}</button>}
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
          <div className="card stack compact pad">
            <div className="payment-meter" aria-hidden="true"><span style={{ width: share(sums.cash) * 100 + '%' }}/></div>
            {([['cash', sums.cash], ['digital', sums.digital]] as const).map(([method, amount]) =>
              <button type="button" className={'payment-line ' + method} key={method} onClick={() => go(reportPath(scope, 'ledger', method))}>
                <span className="payment-dot"/><span>{t(method)}</span><strong>{currencyLabel(amount)}</strong><small>{percent.format(share(amount))}</small><ChevronRight size={15}/>
              </button>)}
            {!wallet && <p className="section-note">{t('directPayments')}</p>}
          </div>
        </Section>
        <ReportBreakdown title={t('typeBreak')} values={report.kindSales} gross={sums.gross} currency={currency} label={t}/>
        <ReportBreakdown title={t('locationBreak')} values={report.locationSales} gross={sums.gross} currency={currency}
          label={key => <LocationName id={key}/>}/>
        <Section title={t('quantity')}><div className="card pad"><DataList entries={report.quantities.map(([kind, quantity]) => [
          t(kind), number.format(quantity) + ' ' + t('unit' + kind[0].toUpperCase() + kind.slice(1)),
        ])}/></div></Section>
      </> : <Empty message={t('noReportSales')}/>}
    </>}
  </>;
}

function ReportBreakdown({ title, values, gross, currency, label }: {
  title: string; values: readonly (readonly [string, number])[]; gross: number; currency: Currency; label: (key: string) => ReactNode;
}) {
  const { t } = useApp();
  const [expanded, setExpanded] = useState(false);
  const limit = 4;
  const shown = expanded ? values : values.slice(0, limit);
  return <Section title={title}><div className="card pad stack compact">
    {shown.map(([key, amount]) => <div className="report-breakdown-row" key={key}>
      <div><span>{label(key)}</span><strong>{formatMoney(amount, currency)}</strong></div>
      <span className="progress" aria-hidden="true"><span style={{ width: amount / Math.max(1, gross) * 100 + '%' }}/></span>
    </div>)}
    {values.length > limit && <button className="text-button" type="button" aria-expanded={expanded}
      onClick={() => setExpanded(open => !open)}>{t(expanded ? 'reportShowLess' : 'seeAll')} {expanded ? '' : '(' + values.length + ')'}</button>}
  </div></Section>;
}
