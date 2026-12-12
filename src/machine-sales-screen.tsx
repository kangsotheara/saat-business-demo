import { useState } from 'react';
import { CalendarDays, Download } from 'lucide-react';
import { useApp } from './context';
import { dateRange, formatMoney, offsetDay, total } from './data';
import { displayDay, locale, tr } from './i18n';
import { canManageMachine, ownsMachine } from './machine-access';
import { markets } from './markets';
import { monthStart, monthlyMachineSales, salesReportPeriods, salesReportRange, type SalesReportPeriod } from './machine-sales';
import type { Machine, Transaction } from './models';
import { Field, LinkButton, Metric, Notice, SalesBarChart, Section, Wallet } from './ui';

export const paymentFilters = ['all', 'cash', 'digital'] as const;
export type PaymentFilter = typeof paymentFilters[number];

export function MachineDailySales({ machine, rows, showEarnings = false }: { machine: Machine; rows: Transaction[]; showEarnings?: boolean }) {
  const { t, today, lang } = useApp();
  const [start] = dateRange('week', today);
  const buckets = Array.from({ length: 7 }, (_, index) => {
    const day = offsetDay(start, index);
    const sums = total(rows.filter(row => row.day === day));
    return { key: day, label: displayDay(lang, day, true), shortLabel: day.slice(8), amount: sums.gross, owner: sums.owner };
  });
  const canViewTransactions = canManageMachine(machine);
  return <Section title={t('trend')} action={canViewTransactions
    ? <LinkButton label={t('ledger')} to={'ledger/machine/' + machine.id}/>
    : <LinkButton label={t('machinePerformance')} to={'machine-performance/' + machine.id}/>}>
    <div className="metric-grid machine-sales-metrics">
      <Metric icon={CalendarDays} label={t('todaySales')} value={formatMoney(buckets[6].amount, machine.currency)} color="mint"/>
      <Metric icon={Wallet} label={t('yesterdaySales')} value={formatMoney(buckets[5].amount, machine.currency)} color="blue"/>
    </div>
    {showEarnings && <p className="section-note">{t('earnings')} · {t('today')} · {formatMoney(buckets[6].owner, machine.currency)}</p>}
    <p className="section-note">{t('week')} · {displayDay(lang, start)} – {displayDay(lang, today)}</p>
    <SalesBarChart buckets={buckets} currency={machine.currency} amount={buckets.reduce((sum, day) => sum + day.amount, 0)} label="gross"/>
  </Section>;
}

export function MonthlyMachineChart({ machine, rows, payment }: { machine: Machine; rows: Transaction[]; payment: PaymentFilter }) {
  const { t, today, lang } = useApp();
  const formatter = new Intl.DateTimeFormat(locale(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const amountKey = payment === 'all' ? 'gross' : payment;
  const buckets = monthlyMachineSales(rows, monthStart(today, -6), today).map(month => ({
    key: month.month,
    label: formatter.format(new Date(month.month + 'T12:00:00Z')),
    shortLabel: month.month.slice(5, 7),
    amount: month[amountKey],
  }));
  return <Section title={t('monthlySales')}>
    <p className="section-note">{buckets[0].label} – {buckets.at(-1)?.label} · {t('monthToDate')}</p>
    <SalesBarChart buckets={buckets} currency={machine.currency} amount={buckets.reduce((sum, month) => sum + month.amount, 0)} label={amountKey}/>
  </Section>;
}

export function MachineReportDownload({ machine, rows }: { machine: Machine; rows: Transaction[] }) {
  const { state, today, lang, t } = useApp();
  const [period, setPeriod] = useState<SalesReportPeriod>('month');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [start, end] = salesReportRange(period, today);

  if (!ownsMachine(machine)) return null;

  async function download() {
    setFailed(false);
    setBusy(true);
    try {
      const { downloadMachineReport } = await import('./machine-report-pdf');
      await downloadMachineReport({
        machine, rows: rows.filter(row => row.day >= start && row.day <= end),
        start, end, today, business: state.businessName, owner: state.ownerName,
        country: tr('en', { KH: 'marketCambodia', VN: 'marketVietnam', LA: 'marketLaos' }[state.market]),
        directBankPayments: !markets[state.market].wallet,
      });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return <Section title={t('salesReport')}>
    <div className="card pad stack">
      <Field label={t('reportPeriod')}>
        <select value={period} disabled={busy} onChange={event => {
          const next = salesReportPeriods.find(value => value === event.target.value);
          if (next) setPeriod(next);
        }}>
          {salesReportPeriods.map(value => <option key={value} value={value}>{t(value)}</option>)}
        </select>
      </Field>
      <p className="section-note">{displayDay(lang, start, true)} – {displayDay(lang, end, true)}</p>
      <p className="section-note">{t('demoSalesReport')}</p>
      {failed && <Notice tone="danger">{t('reportDownloadFailed')}</Notice>}
      <button type="button" className="primary" onClick={download} disabled={busy}><Download size={18}/>{t(busy ? 'loading' : 'downloadPdf')}</button>
    </div>
  </Section>;
}
