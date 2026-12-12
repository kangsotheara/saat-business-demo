import { useMemo } from 'react';
import { ArrowUpRight, CalendarDays, CreditCard, Truck } from 'lucide-react';
import { readReportScope, reportPath } from './business-report';
import { useApp } from './context';
import { formatMoney, offsetDay, selectTransactions, total } from './data';
import { displayDay, locale } from './i18n';
import { canManageMachine, ownerTransactions } from './machine-access';
import { markets } from './markets';
import { isServiceClosed } from './service-workflow';
import {
  Action, Badge, ChevronRight, CircleAlert, CurrencyPicker, Empty, Headphones, IconTile, LinkButton, Section, ShoppingCart,
  Sparkles, TransactionRow, TrendChart, Wallet, Wifi, WifiOff, Wrench,
} from './ui';

export function Dashboard() {
  const { data, today, t, state, lang, go } = useApp();
  const { market, currency } = state;
  const from = offsetDay(today, -6);
  const sales = useMemo(() => selectTransactions(ownerTransactions(data.transactions, data.machines), currency, [from, today]),
    [data.transactions, data.machines, currency, from, today]);
  const rows = sales.filter(row => row.day === today);
  const current = total(rows);
  const wallet = markets[market].wallet;
  const todayScope = readReportScope('period=today', market, currency, today);
  const online = data.machines.filter(machine => machine.status === 'online').length;
  const attention = data.machines.filter(machine => machine.attention).length;
  const manageable = new Set(data.machines.filter(canManageMachine).map(machine => machine.id));
  const tickets = data.tickets.filter(ticket => !isServiceClosed(ticket) && (!ticket.machineId || manageable.has(ticket.machineId)));
  const activeOrder = data.orders.find(order => order.status !== 'delivered');
  const activeTicket = tickets[0];
  const number = new Intl.NumberFormat(locale(lang));
  const EarnIcon = wallet ? Wallet : CreditCard;

  return <>
    <section className="daily-sales" aria-labelledby="daily-sales-heading">
      <div className="daily-sales-top">
        <div><h2 id="daily-sales-heading">{t('todaySales')}</h2><span><CalendarDays size={13}/>{displayDay(lang, today, true)}</span></div>
        <CurrencyPicker/>
      </div>
      <button className="daily-sales-amount" onClick={() => go(reportPath(todayScope))}>
        <span><small>{t('gross')}</small><strong>{formatMoney(current.gross, currency)}</strong></span>
        <ArrowUpRight size={21}/>
      </button>
      <div className="daily-sales-detail">
        <button onClick={() => go(wallet ? 'wallet' : reportPath(todayScope, 'ledger', 'digital'))}>
          <span><EarnIcon size={15}/>{t(wallet ? 'earnings' : 'digital')}</span>
          <strong>{formatMoney(wallet ? current.owner : current.digital, currency)}</strong>
        </button>
        <button onClick={() => go(reportPath(todayScope, 'ledger'))}>
          <span>{t('saleCount')}</span><strong>{number.format(current.count)}</strong>
        </button>
      </div>
    </section>

    <Section title={t('overview')} action={<LinkButton label={t('seeAll') + ' (' + number.format(data.machines.length) + ')'} to="machines"/>}>
      <div className="status-grid card">
        <button onClick={() => go('machines/online')}><Wifi size={18}/><strong>{number.format(online)}</strong><span>{t('online')}</span></button>
        <button onClick={() => go('machines/offline')}><WifiOff size={18}/><strong>{number.format(data.machines.length - online)}</strong><span>{t('offline')}</span></button>
        <button onClick={() => go('machines/attention')}><CircleAlert size={18}/><strong>{number.format(attention)}</strong><span>{t('attention')}</span></button>
      </div>
    </Section>

    <Section title={t('quick')}>
      <div className="quick-grid card owner-quick">
        <Action icon={ShoppingCart} label={t('supplies')} to="supplies" color="mint"/>
        <Action icon={Wrench} label={t('serviceCenter')} to="service" color="amber"/>
        <Action icon={Headphones} label={t('serviceBusiness')} to="service/new/business" color="blue"/>
      </div>
    </Section>

    {(activeOrder || activeTicket) && <Section title={t('openWork')}>
      <div className="card grouped">
        {activeOrder && <button type="button" className="row" onClick={() => go('order/' + activeOrder.id)}>
          <IconTile icon={Truck} color="blue"/><span className="row-content"><strong>{t('orderDetails')}</strong><small>{activeOrder.id}</small></span>
          <Badge code={activeOrder.status}/><ChevronRight size={15}/>
        </button>}
        {activeTicket && <button type="button" className="row" onClick={() => go('ticket/' + activeTicket.id)}>
          <IconTile icon={Wrench} color="amber"/><span className="row-content"><strong>{t('serviceCenter')}</strong><small>{activeTicket.id}</small></span>
          <Badge code={activeTicket.status}/><ChevronRight size={15}/>
        </button>}
      </div>
    </Section>}

    <Section title={t('trend')} action={<LinkButton label={t('reportsTab')} to="analytics"/>}>
      {sales.length ? <TrendChart rows={sales} start={from} end={today} currency={currency}/> : <Empty message={t('noReportSales')}/>}
    </Section>
    <Section title={t('recent')} action={<LinkButton label={t('seeAll')} to={reportPath(todayScope, 'ledger')}/>}>
      {rows.length ? <div className="card grouped">{rows.slice(0, 5).map(row => <TransactionRow key={row.id} row={row}/>)}</div> : <Empty message={t('noReportSales')}/>}
    </Section>
    <button className="row card ai-link" onClick={() => go('assistant')}>
      <IconTile icon={Sparkles} color="blue"/><span className="row-content"><strong>{t('assistantShort')}</strong><small>{t('assistantDemo')}</small></span><ChevronRight size={18}/>
    </button>
  </>;
}
