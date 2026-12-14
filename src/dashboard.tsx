import { BusinessPulse, Recommendation } from './owner';
import { useMemo } from 'react';
import { ArrowUpRight, ChartNoAxesColumnIncreasing, CreditCard, Truck } from 'lucide-react';
import { readReportScope, reportPath } from './business-report';
import { useApp } from './context';
import { formatMoney, offsetDay, selectTransactions, total } from './data';
import { displayDay, locale } from './i18n';
import { ownerTransactions } from './machine-access';
import { orderTotal } from './supply-orders';
import { markets } from './markets';
import { useScreenState } from './screen-state';
import { serviceCategoryLabel } from './service-workflow';
import {
  Action, Badge, ChevronRight, CircleAlert, CurrencyPicker, Empty, Headphones, IconTile, LinkButton, Section, ShoppingCart,
  Sparkles, TransactionRow, Wallet, Wifi, WifiOff, Wrench,
} from './ui';

type DaySales = { day: string; gross: number };

function WeekChart({ days, selected, choose }: { days: DaySales[]; selected: string; choose: (day: string) => void }) {
  const { lang, t, state } = useApp();
  const min = Math.min(...days.map(item => item.gross));
  const max = Math.max(1, ...days.map(item => item.gross));
  const floor = Math.min(min, max * .65);
  const points = days.map(({ gross }, index) => ({
    x: index * 50 + 25, y: 65 - 54 * (gross - floor) / (max - floor),
  }));
  const line = points.map(({ x, y }, i) => i
    ? 'C' + (x - 26) + ' ' + points[i-1].y + ' ' + (x - 24) + ' ' + y + ' ' + x + ' ' + y
    : 'M' + x + ' ' + y).join(' ');
  return <div className="week-trace" role="group" aria-label={t('week')}>
    <svg viewBox="0 0 350 76" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="week-gradient" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stopColor="#54f8d0" stopOpacity=".4"/><stop offset="100%" stopColor="#54f8d0" stopOpacity=".01"/>
      </linearGradient></defs>
      {[12, 38, 64].map(y => <path key={y} d={'M10 ' + y + 'h330'} stroke="#ffffff29" strokeDasharray="3 4"/>)}
      <path d={line + 'V76H25Z'} fill="url(#week-gradient)"/>
      <path d={line} fill="none" stroke="#67efd2" strokeWidth="2.6" vectorEffect="non-scaling-stroke"/>
    </svg>
    {days.map(({ day, gross }, index) => {
      const label = displayDay(lang, day) + ' · ' + formatMoney(gross, state.currency);
      return <button key={day} type="button" aria-pressed={day === selected} aria-label={label} title={label}
        onClick={() => choose(day)}>
        <i style={{ top: points[index].y / 76 * 100 + '%' }}/><span>{Number(day.slice(-2))}</span>
      </button>;
    })}
  </div>;
}

export function Dashboard() {
  const { data, all, today, t, state, lang, go, fleet } = useApp();
  const { market, currency } = state;
  const [selected, select] = useScreenState('day', '');
  const [expanded, expand] = useScreenState('showWork', false);
  const days = useMemo(() => {
    const from = offsetDay(today, -6);
    const sales = selectTransactions(ownerTransactions(data.transactions, all.machines), currency, [from, today]);
    return Array.from({ length: 7 }, (_, index) => {
      const day = offsetDay(from, index);
      const rows = sales.filter(row => row.day === day);
      return { day, rows, ...total(rows) };
    });
  }, [data.transactions, data.machines, currency, today]);
  const current = days.find(day => day.day === selected) ?? days[6];
  const { rows, day } = current;
  const wallet = markets[market].wallet;
  const scope = readReportScope(day === today ? 'period=today' : 'period=custom&from=' + day + '&to=' + day, market, currency, today);
  const online = data.machines.filter(machine => machine.status === 'online').length;
  const work = [
    ...data.orders.filter(order => order.status !== 'delivered').map(order => ({
      id: order.id, status: order.status, icon: Truck, color: 'blue', path: 'order/' + order.id, title: t('orderDetails'),
      label: order.currency && orderTotal(order) !== undefined ? formatMoney(orderTotal(order)!, order.currency) : '',
    })),
    ...fleet.active.map(ticket => ({
      id: ticket.id, status: ticket.status, icon: Wrench, color: 'amber', path: 'ticket/' + ticket.id,
      title: t(serviceCategoryLabel(ticket.category)), label: ticket.machineId ?? t('serviceBusiness'),
    })),
  ].sort((a,b) => Number(b.status === 'awaitingPayment') - Number(a.status === 'awaitingPayment'));
  const number = new Intl.NumberFormat(locale(lang));
  const EarnIcon = wallet ? Wallet : CreditCard;
  const dayLabel = day === today ? t('todaySales') : t('gross');

  return <>
    <section className="daily-sales" aria-labelledby="daily-sales-heading">
      <div className="daily-sales-top">
        <div><h2 id="daily-sales-heading">{dayLabel}</h2><span>{displayDay(lang, day, true)}</span></div>
        <CurrencyPicker/>
      </div>
      <button className="daily-sales-amount" onClick={() => go(reportPath(scope))} aria-live="polite">
        <strong>{formatMoney(current.gross, currency)}</strong><ArrowUpRight size={20}/>
      </button>
      <WeekChart days={days} selected={day} choose={date => select(date === today ? '' : date)}/>
      <div className="daily-sales-detail">
        <button onClick={() => go(wallet ? 'payouts' : reportPath(scope, 'ledger', 'digital'))}>
          <span><EarnIcon size={15}/>{t(wallet ? 'earnings' : 'digital')}</span>
          <strong>{formatMoney(wallet ? current.owner : current.digital, currency)}</strong>
        </button>
        <button onClick={() => go(reportPath(scope, 'ledger'))}>
          <span>{t('saleCount')}</span><strong>{number.format(current.count)}</strong>
        </button>
      </div>
    </section>

    <BusinessPulse day={day}/>
    <Section title={t('overview')} action={<LinkButton label={t('seeAll') + ' (' + number.format(data.machines.length) + ')'} to="machines"/>}>
      <div className="status-grid card">
        <button onClick={() => go('machines/online')}><Wifi size={18}/><strong>{number.format(online)}</strong><span>{t('online')}</span></button>
        <button onClick={() => go('machines/offline')}><WifiOff size={18}/><strong>{number.format(data.machines.length - online)}</strong><span>{t('offline')}</span></button>
        <button onClick={() => go('machines/attention')}><CircleAlert size={18}/><strong>{number.format(fleet.issues.size)}</strong><span>{t('attention')}</span></button>
      </div>
    </Section>

    <section className="quick-grid owner-quick" aria-label={t('quick')}>
      <Action icon={ShoppingCart} label={t('supplies')} to="supplies" color="mint"/>
      <Action icon={Wrench} label={t('serviceCenter')} to="service" color="amber"/>
      <Action icon={ChartNoAxesColumnIncreasing} label={t('reportsTab')} to="analytics" color="blue"/>
      <Action icon={Headphones} label={t('serviceBusiness')} to="service/new/business"/>
    </section>

    <Recommendation/>
    {work.length > 0 && <Section title={t('openWork') + ' (' + number.format(work.length) + ')'} action={work.length > 2 &&
      <button className="text-button" type="button" aria-expanded={expanded} onClick={() => expand(!expanded)}>{t(expanded ? 'reportShowLess' : 'seeAll')}</button>}>
      <div className="card grouped work-list">
        {work.slice(0, expanded ? work.length : 2).map(item => <button type="button" className="row" key={item.path} onClick={() => go(item.path)}>
          <IconTile icon={item.icon} color={item.color}/><span className="row-content"><strong>{item.title}</strong>
            <small>{item.id}{item.label && ' · ' + item.label}</small></span>
          <Badge code={item.status}/><ChevronRight size={15}/>
        </button>)}
      </div>
    </Section>}
    <Section title={day === today ? t('recent') : displayDay(lang, day)} action={<LinkButton label={t('seeAll')} to={reportPath(scope, 'ledger')}/>}>
      {rows.length ? <div className="card grouped">{rows.slice(0, 5).map(row => <TransactionRow key={row.id} row={row}/>)}</div> : <Empty message={t('noReportSales')}/>}
    </Section>
    <button className="row card ai-link" onClick={() => go('assistant')}>
      <IconTile icon={Sparkles} color="blue"/><span className="row-content"><strong>{t('assistantShort')}</strong><small>{t('assistantDemo')}</small></span><ChevronRight size={18}/>
    </button>
  </>;
}
