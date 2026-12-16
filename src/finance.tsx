import './receipt-history.css';
import { asset } from './assets';
import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react';
import { ArrowDownLeft, CalendarDays, ChartNoAxesColumn, Check, Copy, CreditCard, Landmark, MinusCircle, Send, WalletCards } from 'lucide-react';
import { machineCategory } from './fleet';
import { categoryIcons } from './machine-icons';
import { useScreenState } from './screen-state';
import { readReportScope, reportDates, reportItem, reportKindLabel, reportPath, reportPayment, reportRows, searchReceipts } from './business-report';
import { useApp } from './context';
import { formatMoney, offsetDay, selectTransactions, total, walletBalances } from './data';
import { displayDay } from './i18n';
import { demoService } from './service';
import { canManageMachine, ownsMachine, ownerTransactions } from './machine-access';
import { markets } from './markets';
import { machineTransactions } from './machine-sales';
import { MachineReportDownload, MonthlyMachineChart, paymentFilters, type PaymentFilter } from './machine-sales-screen';
import { Badge, ChevronRight, CurrencyPicker, DataList, Empty, Field, FilterBar, IconTile, LinkButton, LocationName, MachineName,
  Notice, QrCode, ReceiptText, Search, Section, TransactionRow, Wallet } from './ui';

export function WalletScreen() {
  const { data, today, state, t, lang, go } = useApp();
  const [tab, setTab] = useScreenState('tab','ledger');
  const cash = state.currency;
  const { revenueSplit: canSplitRevenue, khqr } = markets[state.market];
  const owned = ownerTransactions(data.transactions, data.machines);
  const funds = walletBalances(owned,today,cash,state.withdrawals);
  const rows = owned.filter(row => row.currency === cash && row.day <= today && row.payment === 'digital');
  const [visibleDays, showDays] = useScreenState('visibleDays', 8);
  const settlements = new Map<string, number>();
  for (const row of funds.settledRows) settlements.set(row.day, (settlements.get(row.day) ?? 0) + row.owner);
  const grouped = [...settlements.keys()].sort().reverse();
  return <>
    <div className="balance">
      <div><span>{t('available')}</span><CurrencyPicker/></div>
      <strong>{formatMoney(funds.available,cash)}</strong>
      <button onClick={() => go('withdraw')}><ArrowDownLeft size={18}/>{t('withdraw')}</button>
    </div>
    <div className={'card grouped quick-grid wallet-actions' + (khqr ? '' : ' wallet-actions-single')}>
      {khqr && <button className="quick-action" onClick={()=>go('khqr')}><IconTile icon={QrCode}/>{t('khqr')}</button>}
      <button className="quick-action" onClick={()=>go('banks')}><IconTile icon={Landmark} color="blue"/>{t('bank')}</button>
      {canSplitRevenue && <button className="quick-action" onClick={()=>go('share')}><IconTile icon={WalletCards} color="mint"/>{t('share')}</button>}
    </div>
    <div className="card pad stack compact"><DataList entries={[[t('totalEarnings'),formatMoney(funds.earnings,cash)],[t('cashEarnings'),formatMoney(funds.earnings - funds.pending - funds.settled,cash)],[t('digitalEarnings'),formatMoney(funds.pending + funds.settled,cash)],[t('pendingSettlement'),formatMoney(funds.pending,cash)],[t('settled'),formatMoney(funds.settled,cash)],[t('reserved'),formatMoney(funds.reserved,cash)]]}/><p className="section-note">{t('cashWallet')}</p>
      <LinkButton label={t('reportsTab')} to="analytics"/>
    </div>
    <FilterBar value={tab} onChange={setTab} options={['ledger','settlements','withdrawals'].map(value=>({value,label:t(value)}))}/>
    {tab==='ledger' && <Section title={t('digital')} action={<LinkButton label={t('seeAll')} to="ledger/wallet"/>}>{rows.length ? <div className="card grouped">{rows.slice(0,7).map(row=><TransactionRow row={row} key={row.id} earnings/>)}</div> : <Empty/>}</Section>}
    {tab==='settlements' && <Section title={t('settlements')}>{grouped.length ? <div className="card grouped">{grouped.slice(0,visibleDays).map(day => {
      const amount = settlements.get(day)!;
      return <button className="row" onClick={()=>go('settlement/'+day)} key={day}><IconTile icon={Landmark} color="mint"/><span className="row-content"><strong>{t('settled')}</strong><small>{displayDay(lang,offsetDay(day,1))}</small></span><strong>{formatMoney(amount,cash)}</strong><ChevronRight size={15}/></button>;
    })}</div> : <Empty/>}
      {grouped.length > visibleDays && <button className="secondary full" onClick={() => showDays(visibleDays+14)}>{t('more')}</button>}
    </Section>}
    {tab==='withdrawals' && <Section title={t('withdrawals')}>{state.withdrawals.some(item=>item.currency===cash) ? <div className="card grouped">{state.withdrawals.filter(item=>item.currency===cash).map(item=><div className="row" key={item.id}><IconTile icon={Send} color="blue"/><span className="row-content"><strong>{item.id}</strong><small>{item.bank} · {displayDay(lang,item.day)}</small></span><span className="row-right"><strong>{formatMoney(item.amount,cash)}</strong><Badge code="pending"/></span></div>)}</div> : <Empty/>}</Section>}
  </>;
}

const receiptPageSize = 20;

// Observe the app's scrolling pane. Recheck after each page in case the pane is still underfilled.
function ReceiptPageEnd({ limit, onNext }: { limit: number; onNext: () => void }) {
  const marker = useRef<HTMLDivElement>(null);
  const advance = useEffectEvent(onNext);
  useEffect(() => {
    const element = marker.current;
    if (!element) return;
    const root = element.closest('main');
    if (!root) return;
    if (typeof IntersectionObserver === 'undefined') {
      const check = () => {
        if (element.getBoundingClientRect().top <= root.getBoundingClientRect().bottom + 280) advance();
      };
      check();
      root.addEventListener('scroll', check, { passive: true });
      window.addEventListener('resize', check);
      return () => {
        root.removeEventListener('scroll', check);
        window.removeEventListener('resize', check);
      };
    }
    let active = true;
    const observer = new IntersectionObserver(entries => {
      if (active && entries.some(entry => entry.isIntersecting)) {
        active = false;
        observer.disconnect();
        advance();
      }
    }, { root, rootMargin: '0px 0px 280px' });
    observer.observe(element);
    return () => { active = false; observer.disconnect(); };
  }, [limit]);
  return <div className="receipt-page-end" ref={marker} aria-hidden="true"/>;
}

export function Ledger({ view, id, query = '' }: { view?: string; id?: string; query?: string }) {
  const { data, today, t, state, lang, set, go } = useApp();
  const machine = data.machines.find(item => item.id===id);
  const [payment, setPayment] = useScreenState<PaymentFilter>('method', view === 'wallet' ? 'digital' : reportPayment(query, state.market));
  const [limit, setLimit] = useScreenState('limit', receiptPageSize);
  const [search, setSearch] = useScreenState('receipt', '');
  const scope = view === 'report' ? readReportScope(query, state.market, state.currency, today) : undefined;
  const dates = scope && reportDates(scope, today);
  const item = reportItem(query, state.market, scope);
  const currency = scope?.currency ?? state.currency;
  const walletLedger = view === 'wallet';
  if ((view === 'machine' || view === 'performance') && !machine) return <Empty/>;
  if (machine && (view === 'performance' || !canManageMachine(machine))) return <>
    <div className="card pad"><strong><MachineName machine={machine}/></strong></div>
    <MonthlyMachineChart machine={machine} rows={machineTransactions(data.transactions, machine, today)} payment="all"/>
  </>;
  if (scope && !dates) return <><Notice>{t('invalidRange')}</Notice><LinkButton label={t('reportsTab')} to={reportPath(scope)}/></>;
  const history = machine ? machineTransactions(data.transactions, machine, today) : scope && dates
    ? reportRows(data.transactions, data.machines, scope, dates)
    : ownerTransactions(data.transactions, data.machines).filter(row => row.currency === currency && row.day <= today &&
      (!walletLedger || row.payment === 'digital'));
  const rows = searchReceipts(history.filter(row => (!item || row.itemName === item) && (view !== 'today' || row.day === today) && (payment === 'all' || row.payment === payment)), search);
  const sums = total(rows);
  const methods = !walletLedger && <FilterBar label={t('payment')}
    options={paymentFilters.map(value => ({ value, label: t(machine && value === 'all' ? 'allSales' : value) }))}
    value={payment} onChange={value => {
      const next = paymentFilters.find(method => method === value);
      if (next && next !== payment) { setPayment(next); setLimit(receiptPageSize); }
    }}/>;
  return <>
    {scope && dates ? <>
      <section className="receipt-summary" aria-label={t('gross')}>
        <div className="receipt-summary-top">
          <div>{t('gross')} <span>{currency}</span></div>
          <button type="button" onClick={() => go(reportPath(scope))}>
            <ChartNoAxesColumn size={17} aria-hidden="true"/>{t('reportsTab')}
          </button>
        </div>
        <strong className="receipt-total">{formatMoney(sums.gross, currency)}</strong>
        <div className="receipt-period">
          <CalendarDays size={16} aria-hidden="true"/>
          <span>{displayDay(lang, dates[0], true)}{dates[0] !== dates[1] && ' – ' + displayDay(lang, dates[1], true)}</span>
        </div>
        <div className="report-filter-tags">
          {scope.kind !== 'all' && <span>{reportKindLabel(scope.kind, t)}</span>}
          {scope.location !== 'all' && <span><LocationName id={scope.location}/></span>}
          {scope.machine !== 'all' && <span>{scope.machine}</span>}
          {item && <span>{item}</span>}
        </div>
      </section>
      <div className="receipt-methods">{methods}</div>
    </> : <div className="card pad stack compact">
      <div className="toolbar"><strong>{machine ? <MachineName machine={machine}/> : formatMoney(walletLedger ? sums.owner : sums.gross, currency)}</strong>
        {!machine && <CurrencyPicker onChange={next => {
          set(old => ({ ...old, currency: next }));
          setLimit(receiptPageSize);
        }}/>}</div>
      {!machine && <span className="section-note">{t(walletLedger ? 'digitalEarnings' : 'gross')}</span>}
      {methods}
    </div>}
    {machine && <MonthlyMachineChart machine={machine} rows={history} payment={payment}/>}
    {machine && ownsMachine(machine) && <MachineReportDownload machine={machine} rows={history}/>}
    <label className="search-field"><Search size={18}/><input type="search" value={search} placeholder={t('receiptSearch')}
      aria-label={t('receiptSearch')} onChange={event => { setSearch(event.target.value); setLimit(receiptPageSize); }}/></label>
    <p className="section-note" role="status">{rows.length} {t('saleCount')} · {view==='today' ? t('today') : t('history')}</p>
    {rows.length ? <div className="card grouped">{rows.slice(0,limit).map(row=><TransactionRow row={row} key={row.id} earnings={walletLedger}/>)}</div> : <Empty/>}
    {limit < rows.length && <ReceiptPageEnd limit={limit} onNext={() => setLimit(limit + receiptPageSize)}/>}
  </>;
}
export function TransactionDetail({ id }: { id: string }) {
  const { data, t, toast, lang, go, state } = useApp();
  const row = data.transactions.find(item=>item.id===id);
  if (!row) return <Empty/>;
  const machine = data.machines.find(item=>item.id===row.machineId);
  if (!machine || !canManageMachine(machine)) return <Empty message={t('machineAccessRestricted')}/>;
  const wallet = markets[state.market].wallet;
  const MachineIcon = categoryIcons[machineCategory(machine)];
  const PaymentIcon = row.payment === 'cash' ? Wallet : CreditCard;
  async function copyReference(reference: string) {
    try {
      await navigator.clipboard.writeText(reference);
      toast(t('copied'));
    } catch {
      toast(reference);
    }
  }
  return <>
    <article className="receipt-paper" aria-label={t('receipt')}>
      <header className="receipt-banner">
        <div className="receipt-banner-line">
          <span><ReceiptText size={18} aria-hidden="true"/>{t('gross')}</span>
          <span className="receipt-recorded"><Check size={15} aria-hidden="true"/>{t('recorded')}</span>
        </div>
        <h2 className="receipt-total">{formatMoney(row.gross, row.currency)}</h2>
        <div className="receipt-period">
          <CalendarDays size={16} aria-hidden="true"/>
          <time dateTime={row.day} aria-label={t('date') + ' ' + displayDay(lang, row.day, true) + ' ' + row.time}>
            {displayDay(lang, row.day, true)} · {row.time}
          </time>
        </div>
      </header>
      <div className="receipt-machine">
        <MachineIcon size={23} aria-hidden="true"/>
        <div>
          <span>{t('machine')}</span>
          <strong><MachineName machine={machine}/></strong>
          <span>{row.machineId}</span>
        </div>
      </div>
      <dl className="receipt-lines">
        {row.itemName && <div><dt>{t('menuItem')}</dt><dd>{row.itemName}</dd></div>}
        <div><dt>{t('quantity')}</dt><dd>{row.quantity}</dd></div>
        <div><dt>{t('payment')}</dt><dd><PaymentIcon size={16} aria-hidden="true"/>{t(row.payment)}</dd></div>
        <div><dt>{t('currency')}</dt><dd>{row.currency}</dd></div>
        {wallet && ownsMachine(machine) && <div className="receipt-earnings">
          <dt>{t('earnings')}</dt><dd>{formatMoney(row.owner, row.currency)}</dd>
        </div>}
      </dl>
      <div className="receipt-tear" aria-hidden="true"/>
      <dl className="receipt-lines receipt-reference">
        <div><dt>{t('paymentId')}</dt><dd>{row.id}</dd></div>
      </dl>
    </article>
    {ownsMachine(machine) && !wallet && row.payment === 'digital' && <Notice tone="info">{t('directPaymentDestination')}</Notice>}
    <div className="split-actions receipt-actions">
      <button type="button" className="secondary" onClick={() => copyReference(row.id)}>
        <Copy size={17} aria-hidden="true"/>{t('copy')}
      </button>
      <button type="button" className="primary" onClick={() => go('machine/' + row.machineId)}>
        <MachineIcon size={18} aria-hidden="true"/>{t('openMachine')}
      </button>
    </div>
  </>;
}

export function SettlementDetail({ day }: { day: string }) {
  const { data, state, lang, t, today } = useApp();
  if (day >= today) return <Empty/>;
  const rows = selectTransactions(ownerTransactions(data.transactions, data.machines),state.currency,[day,day]).filter(row=>row.payment==='digital');
  if (!rows.length) return <Empty/>;
  return <><div className="card pad"><DataList entries={[[t('recorded'),displayDay(lang,day)],[t('settled'),displayDay(lang,offsetDay(day,1))],[t('earnings'),formatMoney(total(rows).owner,state.currency)],[t('saleCount'),rows.length]]}/></div>
    <div className="card grouped">{rows.map(row=><TransactionRow key={row.id} row={row} earnings/>)}</div></>;
}

export function Withdraw() {
  const { data, state, t, today, set, toast, go } = useApp();
  const [bankId,setBankId] = useState('');
  const [raw,setRaw] = useState('');
  const [error,setError] = useState('');
  const balance = walletBalances(ownerTransactions(data.transactions, data.machines),today,state.currency,state.withdrawals).available;
  function submit(event: FormEvent) {
    event.preventDefault();
    const bank = state.banks.find(item=>item.id===bankId);
    const precision = state.currency==='USD' ? /^\d+(\.\d{1,2})?$/ : /^\d+$/;
    const amount = Math.round(Number(raw) * (state.currency==='USD' ? 100 : 1));
    if (!precision.test(raw) || amount<=0 || amount>balance) {setError(t('badAmount'));return;}
    if (!bank) {setError(t('chooseBank'));return;}
    set(old=>({...old,withdrawals:[{id:demoService.makeId('WD'),day:today,currency:state.currency,amount,bank:bank.name+' • '+bank.suffix},...old.withdrawals]}));
    toast(t('withdrawalSaved'));
    go('payouts');
  }
  return <><Notice tone="info">{t('demoFinance')}</Notice>
    <form onSubmit={submit} className="card pad stack">
      <DataList entries={[[t('available'),formatMoney(balance,state.currency)]]}/>
      <Field label={t('amount')+' ('+state.currency+')'}><input type="text" inputMode="decimal" value={raw} onChange={event=>setRaw(event.target.value)} required/></Field>
      <Field label={t('bank')}><select required value={bankId} onChange={event=>setBankId(event.target.value)}><option value="">{t('chooseBank')}</option>{state.banks.map(bank=><option key={bank.id} value={bank.id}>{bank.name} • {bank.suffix}</option>)}</select></Field>
      {error && <Notice tone="danger">{error}</Notice>}
      <button className="primary" type="submit" disabled={!state.banks.length}>{t('withdraw')}</button>
      {!state.banks.length && <LinkButton label={t('addBank')} to="banks"/>}
    </form>
  </>;
}

export function Banks() {
  const { state, t, set, toast } = useApp();
  const [name,setName] = useState('');
  const [suffix,setSuffix] = useState('');
  return <><Notice tone="info">{t('demoFinance')}</Notice>
    <div className="card grouped">{state.banks.map(bank=><div className="row" key={bank.id}><IconTile icon={Landmark} color="blue"/><span className="row-content"><strong>{bank.name}</strong><small>•••• {bank.suffix}</small></span><button className="icon-button" aria-label={t('remove')+' '+bank.name} onClick={()=>set(old=>({...old,banks:old.banks.filter(item=>item.id!==bank.id)}))}><MinusCircle size={19}/></button></div>)}</div>
    <form className="card pad stack" onSubmit={event=>{event.preventDefault();if (name.trim().length<2 || !/^\d{4}$/.test(suffix)) return; set(old=>({...old,banks:[...old.banks,{id:demoService.makeId('bank'),name:name.trim(),suffix}]}));setName('');setSuffix('');toast(t('saved'));}}>
      <Field label={t('bankName')}><input required minLength={2} maxLength={40} value={name} onChange={event=>setName(event.target.value)} placeholder="Demo Bank"/></Field>
      <Field label={t('lastFour')}><input required pattern="[0-9]{4}" inputMode="numeric" maxLength={4} value={suffix} onChange={event=>setSuffix(event.target.value)} placeholder="0000"/></Field>
      <button type="submit" className="primary">{t('addBank')}</button>
    </form>
  </>;
}

export function KHQR() {
  const { state, t, toast } = useApp();
  if (!markets[state.market].khqr) return <Notice tone="info">{t('khqrMarketUnavailable')}</Notice>;
  return <div className="card pad center">
    <strong className="khqr-word">KHQR</strong><img className="qr-image" src={asset('/media/qr/KHQR-DEMO.png')} alt={t('khqr')}/>
    <p>{t('khqrNote')}</p><button className="primary full" onClick={()=>toast(t('simulated'))}>{t('simulate')}</button>
  </div>;
}

export function RevenueShare() {
  const { data, state, t, go } = useApp();
  if (!markets[state.market].revenueSplit) return <Notice tone="info">{t('shareMarketUnavailable')}</Notice>;
  const owned = data.machines.filter(ownsMachine);
  return owned.length ? <div className="card grouped">{owned.map(machine=><button className="row" key={machine.id} onClick={()=>go('machine-settings/'+machine.id)}><IconTile icon={Wallet} color="mint"/><span className="row-content"><strong><MachineName machine={machine}/></strong><small>{machine.id}</small></span><strong>{machine.share}%</strong><ChevronRight size={15}/></button>)}</div> : <Empty/>;
}
