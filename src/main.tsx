import { StrictMode, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ChartNoAxesColumnIncreasing, ChevronDown, ScanLine, SlidersHorizontal } from 'lucide-react';
import { Dashboard } from './dashboard';
import { Context } from './context';
import { businessDay, marketLocations, minuteLabel, offsetDay, recordedSales, supplies } from './data';
import { fleetSummary } from './fleet';
import { tr } from './i18n';
import { localOperationTime } from './operation-schedule';
import { applyPreviewAccount, demoService, switchMarket, temporaryDemo, type DemoState } from './service';
import { applyPreviewRecords, machinePreviewFields, previewPatch, previewText } from './developer-preview';
import { cambodiaMachineCurrency, isMarket, marketRoute, markets } from './markets';
import type { Market } from './models';
import { machineRouteAllowed } from './machine-access';
import { LocationMap } from './location-map';
import { activeLockerCurrency, emptyVendingActivity } from './coffee-noodle';
import { PaymentGatewayDefault } from './payment-gateway-screen';
import { RecipientNotifications } from './revenue-share-screen';
import { Banks, KHQR, Ledger, RevenueShare, SettlementDetail, TransactionDetail, WalletScreen, Withdraw } from './finance';
import { Notifications } from './operations';
import { ServiceCenter, ServiceRequest, ServiceStaff, TicketDetail } from './service-screen';
import { mergeOrders } from './supply-orders';
import { mergeServiceTickets } from './service-workflow';
import { Assistant, BusinessInfo, Help, Language, Preferences, Profile, Scan, Scenarios, Security } from './account';
import { Bell, Building2, Check, CircleAlert, Empty, House, IconTile, UserRound, Wallet } from './ui';
import './styles.css';
import './owner-workspace.css';

const VietnamTaxScreen = lazy(() => import('./vietnam-tax-screen').then(module => ({ default: module.VietnamTaxScreen })));
const DeveloperPanel = lazy(() => import('./developer-preview-screen').then(module => ({ default: module.DeveloperPanel })));
const Reports = lazy(() => import('./reports-screen').then(module => ({ default: module.Reports })));
const Machines = lazy(() => import('./business').then(module => ({ default: module.Machines })));
const MachineDetail = lazy(() => import('./business').then(module => ({ default: module.MachineDetail })));
const MachineExtra = lazy(() => import('./business').then(module => ({ default: module.MachineExtra })));
const Team = lazy(() => import('./machine-team-screen').then(module => ({ default: module.Team })));
const MachineMenuReport = lazy(() => import('./coffee-noodle-screen').then(module => ({ default: module.MachineMenuReport })));
const NoodleLockerSettings = lazy(() => import('./coffee-noodle-screen').then(module => ({ default: module.NoodleLockerSettings })));
const VendingCoolingSchedule = lazy(() => import('./vending-cooling-screen').then(module => ({ default: module.VendingCoolingSchedule })));
const SupplyCatalog = lazy(() => import('./supply-order-screen').then(module => ({ default: module.SupplyCatalog })));
const SupplyDetail = lazy(() => import('./supply-order-screen').then(module => ({ default: module.SupplyDetail })));
const Cart = lazy(() => import('./supply-order-screen').then(module => ({ default: module.Cart })));
const OrderDetail = lazy(() => import('./supply-order-screen').then(module => ({ default: module.OrderDetail })));
const OrderPayment = lazy(() => import('./supply-order-screen').then(module => ({ default: module.OrderPayment })));
const DeliveryAddressBook = lazy(() => import('./delivery-address-screen').then(module => ({ default: module.DeliveryAddressBook })));

type Screen = { title:string; content:ReactNode; back?:string };
function route() {
  const [path, query] = window.location.hash.replace(/^#\/?/, '').split('?', 2);
  try {
    return (decodeURIComponent(path) || 'home') + (query ? '?' + query : '');
  } catch {
    return 'home';
  }
}
function page(path:string, market: Market):Screen {
  const [address, query = ''] = path.split('?', 2);
  const [name='', part='', tail=''] = address.split('/');
  const ledgerBack = market === 'LA' ? 'wallet' : 'analytics';
  const entries: Record<string, Screen> = {
    home: { title:'dashboard', content:<Dashboard/> },
    machines: { title:'machines', content:<Machines initial={part}/>, back: part ? 'home' : undefined },
    machine: { title:'machineDetails', content:<MachineDetail id={part}/>, back:'machines' },
    'machine-settings': { title:'machineSettings', content:<MachineExtra id={part} viewerId={tail || undefined}/>, back:(tail ? 'machine-settings/' : 'machine/')+part },
    'machine-cooling': { title:'coolingSchedule', content:<VendingCoolingSchedule key={part + '/' + market} id={part}/>, back:'machine-settings/'+part },
    'machine-performance': { title:'machinePerformance',content:<Ledger view="performance" id={part}/>,back:'machine/'+part },
    'machine-menu-report': { title:'menuSales',content:<MachineMenuReport id={part}/>,back:'machine/'+part },
    'machine-noodle': { title:'manageLocker',content:<NoodleLockerSettings id={part}/>,back:'machine/'+part },
    locations: { title:'locations',content:<LocationMap/>,back:'machines' },
    analytics: { title:'reportsTab',content:<Reports query={query}/>,back:market === 'LA' || query ? 'home' : undefined },
    scan: { title:'scan',content:<Scan/> },
    wallet: { title:'wallet',content:<WalletScreen/>,back:market === 'KH' ? 'profile' : undefined },
    ledger: { title:'ledger',content:<Ledger view={part} id={tail} query={query}/>,
      back:part==='machine' ? 'machine/'+tail : part==='report' ? 'analytics?' + query : part==='wallet' ? 'wallet' : ledgerBack },
    transaction: { title:'receipt',content:<TransactionDetail id={part}/>,back:'ledger' },
    settlement: { title:'settlements',content:<SettlementDetail day={part}/>,back:'wallet' },
    share: { title:'share',content:<RevenueShare/>,back:'wallet' },
    withdraw: { title:'withdraw',content:<Withdraw/>,back:'wallet' },
    banks: { title:'bank',content:<Banks/>,back:'profile' },
    khqr: { title:'khqr',content:<KHQR/>,back:'wallet' },
    supplies: { title:'supplies',content:<SupplyCatalog history={part === 'orders'}/>,back:'home' },
    supply: { title:'details',content:<SupplyDetail id={part}/>,back:'supplies' },
    cart: { title:'cart',content:<Cart/>,back:'supplies' },
    order: { title:'orderDetails',content:<OrderDetail id={part}/>,back:'supplies/orders' },
    'order-payment': { title:'payOrderQr',content:<OrderPayment id={part}/>,back:'order/'+part },
    'delivery-addresses': { title:'addressBook',content:<DeliveryAddressBook/>,back:'profile' },
    service: {
      title: part === 'new' ? 'newRequest' : 'serviceCenter',
      content: part === 'new' ? <ServiceRequest initial={tail} reason={new URLSearchParams(query).get('reason')}/> : <ServiceCenter machineId={part === 'machine' ? tail : undefined} history={['history', 'machine'].includes(part)}/>,
      back: part === 'new' ? 'service' : part === 'machine' ? 'machine/' + tail : 'home',
    },
    'service-staff': { title:'serviceStaff', content:<ServiceStaff view={part} id={tail}/>, back:'service' },
    ticket: { title:'tickets',content:<TicketDetail id={part}/>,back:'service' },
    notifications: { title:'notifications',content:part === 'recipient' ? <RecipientNotifications viewerId={tail}/> : <Notifications/>,back:'home' },
    profile: { title:'profile',content:<Profile/> },
    'business-info': { title:'account',content:<BusinessInfo/>,back:'profile' },
    'tax-reporting': { title:'taxReporting',content:<VietnamTaxScreen/>,back:'analytics' },
    'payment-gateway': { title:'paymentGateway',content:<PaymentGatewayDefault/>,back:'profile' },
    team: { title:'team',content:<Team id={part || undefined}/>,back:part ? 'team' : 'profile' },
    language: { title:'language',content:<Language/>,back:'profile' },
    scenario: { title:'scenario',content:<Scenarios/>,back:'profile' },
    preferences: { title:'preferences',content:<Preferences/>,back:'profile' },
    security: { title:'security',content:<Security/>,back:'profile' },
    support: { title:'serviceCenter',content:<ServiceCenter/>,back:'profile' },
    help: { title:'help',content:<Help type="help"/>,back:'profile' },
    terms: { title:'terms',content:<Help type="terms"/>,back:'profile' },
    announcement: { title:'news',content:<Help type="announcement"/>,back:'notifications' },
    assistant: { title:'assistantShort',content:<Assistant/>,back:'home' },
  };
  return entries[name] ?? {title:'emptyTitle',content:<Empty/>,back:'home'};
}
const nav = [
  { path:'home', label:'dashboard', icon:House },
  { path:'machines', label:'machines', icon:Building2 },
  { path:'scan', label:'scan', icon:ScanLine },
  { path:'analytics', label:'reportsTab', icon:ChartNoAxesColumnIncreasing },
  { path:'profile', label:'profile', icon:UserRound },
];
const family = (path:string, market: Market) => {
  const [root, subroute] = path.split(/[/?]/, 2);
  if (['machine','machines','machine-settings','machine-performance','machine-menu-report','machine-noodle','machine-cooling','locations'].includes(root)) return 'machines';
  if (['wallet','settlement','share','khqr','withdraw'].includes(root)) return market === 'LA' ? 'wallet' : 'profile';
  if (root === 'analytics') return market === 'LA' ? 'home' : 'analytics';
  if (root === 'ledger' && subroute === 'machine') return 'machines';
  if (root === 'ledger' && subroute === 'wallet') return market === 'LA' ? 'wallet' : 'profile';
  if (['ledger','transaction'].includes(root)) return market === 'LA' ? 'wallet' : 'analytics';
  if (['profile','delivery-addresses','business-info','tax-reporting','payment-gateway','language','preferences','scenario','security','team','banks','help','terms'].includes(root)) return 'profile';
  if (root==='scan') return root;
  return 'home';
};
function App() {
  const [savedState,setState] = useState(demoService.read);
  const state = useMemo(() => applyPreviewAccount(savedState), [savedState]);
  const [developerOpen, setDeveloperOpen] = useState(false);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 60000) * 60000);
  const today = businessDay(new Date(now));
  const [path,setPath] = useState(route);
  const [message,setMessage] = useState('');
  const scroll = useRef<HTMLElement>(null);
  const noticeTimer = useRef<number | undefined>(undefined);

  const screenPath = marketRoute(path, state.market);
  const screenAddress = screenPath.split('?')[0];
  const { developerPreviews, lang, market } = state;
  const operationTime = localOperationTime(now, market);
  const t = useCallback((key: string) => {
    const pageText = previewText(developerPreviews, market, lang, screenAddress);
    const globalText = previewText(developerPreviews, market, lang, '*');
    if (Object.hasOwn(pageText, key)) return pageText[key];
    if (Object.hasOwn(globalText, key)) return globalText[key];
    return tr(lang, key);
  }, [developerPreviews, market, lang, screenAddress]);
  const base = useMemo(() => demoService.business(state.scenario, today, market), [state.scenario, today, market]);
  const vending = state.vendingByMarket[market] ?? emptyVendingActivity;
  const baseData = useMemo(()=>{
    if (state.scenario === 'empty') return {
      ...base, orders: state.orders, tickets: state.tickets, alerts: state.alerts, locations: state.customLocations, supplies,
    };

    const locations = [...marketLocations(state.market), ...state.customLocations];
    const locationIds = new Set(locations.map(location => location.id));
    const machines = [...base.machines, ...vending.machines].map(demoMachine => {
      const preferred = demoMachine.kind === 'noodle' ? activeLockerCurrency(vending, demoMachine)
        : vending.machineCurrencies?.[demoMachine.id] ?? demoMachine.currency;
      const currency = market === 'KH' ? cambodiaMachineCurrency(demoMachine, preferred)
        : demoMachine.kind === 'noodle' ? activeLockerCurrency(vending, demoMachine) : demoMachine.currency;
      const machine = machinePreviewFields({ ...demoMachine, currency });
      const assigned = state.machineLocations[machine.id];
      return assigned === null || (assigned !== undefined && locationIds.has(assigned))
        ? { ...machine, location: assigned }
        : machine;
    });
    return {
      ...base, locations, machines, supplies,
      orders: mergeOrders(state.orders, base.orders),
      tickets: mergeServiceTickets(state.tickets, base.tickets),
      alerts: [...state.alerts, ...base.alerts],
    };
  },[base,state.scenario,market,state.orders,state.tickets,state.alerts,state.customLocations,state.machineLocations,vending]);
  const preview = useMemo(() => ({
    machines: applyPreviewRecords(baseData.machines, developerPreviews, market, 'machines').map((machine, index) => ({
      ...machine, delegatedRole: baseData.machines[index].delegatedRole,
      ...(market === 'KH' && { currency: baseData.machines[index].currency }),
    })),
    locations: applyPreviewRecords(baseData.locations, developerPreviews, market, 'locations'),
    transactions: applyPreviewRecords(baseData.transactions, developerPreviews, market, 'transactions'),
    orders: applyPreviewRecords(baseData.orders, developerPreviews, market, 'orders'),
    tickets: applyPreviewRecords(baseData.tickets, developerPreviews, market, 'tickets'),
    alerts: applyPreviewRecords(baseData.alerts, developerPreviews, market, 'alerts'),
    supplies: applyPreviewRecords(baseData.supplies, developerPreviews, market, 'supplies'),
  }), [baseData, developerPreviews, market]);
  const data = useMemo(() => {
    const time = minuteLabel(operationTime.minute);
    const machines = preview.machines.map(machine => {
      if (previewPatch(developerPreviews, market, 'machines', machine.id)?.lastSync) return machine;
      const lastSync = machine.status === 'online' ? today + 'T' + time + ':00+07:00'
        : time > '07:38' ? today + 'T07:38:00+07:00'
        : time >= '06:12' ? today + 'T' + time + ':00+07:00' : offsetDay(today, -1) + 'T16:40:00+07:00';
      return { ...machine, lastSync };
    });
    return { ...preview, machines, transactions: recordedSales(preview.transactions, today, operationTime.minute) };
  }, [preview, developerPreviews, market, today, operationTime.minute]);
  const fleet = useMemo(() => fleetSummary(data.machines, data.tickets, vending, data.transactions, today), [data, vending, today]);
  const go = useCallback((destination: string, options?: { replace?: boolean }) => {
    const previous = route();
    if (previous === destination) return;
    if (options?.replace) {
      window.history.replaceState({ ...window.history.state, market }, '', '#/' + destination);
    } else {
      const history = window.history;
      history.replaceState({ ...history.state, market, scrollTop: scroll.current?.scrollTop ?? 0 }, '');
      history.pushState({ market, previous }, '', '#/' + destination);
    }
    setPath(destination);
  }, [market]);
  const toast = useCallback((text:string)=>{
    clearTimeout(noticeTimer.current);
    setMessage(text);
    noticeTimer.current=window.setTimeout(()=>setMessage(''),3200);
  },[]);
  const set = useCallback((updater:(old:DemoState)=>DemoState)=>setState(updater),[]);
  useEffect(()=>{
    function listener() {
      // Sample IDs can repeat in different markets. Never open a foreign receipt on Back.
      if (history.state?.market && history.state.market !== market) {
        history.replaceState({ market }, '', '#/home');
      }
      setPath(route());
    }
    window.addEventListener('hashchange',listener);
    window.addEventListener('popstate',listener);
    return () => {
      window.removeEventListener('hashchange',listener);
      window.removeEventListener('popstate',listener);
    };
  },[market]);
  useEffect(()=>{document.documentElement.lang=state.lang;},[state.lang]);
  useEffect(()=>{
    if(!demoService.persist(savedState))toast(tr(savedState.lang, 'demoSaveError'));
  },[savedState,toast]);
  useEffect(() => {
    let timer: number;
    function tick() {
      window.clearTimeout(timer);
      const time = Date.now();
      const minuteStart = Math.floor(time / 60000) * 60000;
      setNow(minuteStart);
      timer = window.setTimeout(tick, minuteStart + 60000 - time);
    }
    tick();
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  useLayoutEffect(() => {
    const node = scroll.current;
    if (!node) return;
    const target = window.history.state?.scrollTop ?? 0;
    node.scrollTop = target;
    if (!target || node.scrollTop >= target) return;
    const observer = new ResizeObserver(() => {
      node.scrollTop = target;
      if (node.scrollTop >= target || !node.querySelector('.skeleton')) observer.disconnect();
    });
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    return () => observer.disconnect();
  }, [screenAddress, market]);
  const screen = page(screenPath, state.market);
  const current = machineRouteAllowed(screenPath, data.machines)
    ? screen : { ...screen, content: <Empty message={t('machineAccessRestricted')}/> };
  const top=screenPath==='home';
  const unread=data.alerts.filter(item=>!state.read.includes(item.id)).length;
  const blocked=state.scenario==='error' && !['profile','scenario','language','preferences','terms','help','support'].includes(path);
  const back=()=>{
    if(window.history.state?.previous){window.history.back();return;}
    go(current.back??'home', { replace: true });
  };
  return <Context.Provider value={{state,lang:state.lang,t,set,data,fleet,sampleOrders:base.orders,sampleTickets:base.tickets,today,operationTime,toast,go}}>
    <div className={'app-stage' + (developerOpen ? ' with-developer' : '')}>
    <div className="app-shell">
      {state.signedOut ? <main className="signed-out"><span className="brand-mark">saat<span>.</span></span><h1>{t('appName')}</h1><p>{t('loggedOut')}</p><button className="primary" onClick={()=>{set(old=>({...old,signedOut:false}));go('home');}}>{t('login')}</button></main>:<>
        <header className={'app-header '+(top?'home-header':'')}>
          {top ? <><span className="app-brand" aria-hidden="true">s<span>.</span></span><div className="head-copy"><h1>{state.businessName}</h1><span>{state.ownerName||t('defaultName')} · {t(temporaryDemo ? 'trialMode' : 'demo')}</span></div></> :
            <>{current.back&&<button className="icon-button back-button" onClick={back} aria-label={t('back')}><ArrowLeft size={22}/></button>}<div className="head-copy"><h1>{t(current.title)}</h1></div></>}
          <label className="market-switch">
            <span aria-hidden="true">{market}<ChevronDown size={13}/></span>
            <select aria-label={t('developerMarket')} value={market} onChange={event => {
              const next = event.target.value;
              if (!isMarket(next) || next === market) return;
              const target = ['home','machines','profile','analytics','wallet','scan','supplies','service','language'].includes(screenAddress)
                ? marketRoute(screenAddress, next) : 'home';
              window.history.replaceState({ market: next }, '', '#/' + target);
              setPath(target);
              setMessage('');
              set(old => switchMarket(old,next));
            }}>
              {Object.keys(markets).filter(isMarket).map(item => <option key={item} value={item}>
                {t(markets[item].name)} · {markets[item].currencies.join(' / ')}
              </option>)}
            </select>
          </label>
          <button className="icon-button notification-button"  onClick={()=>go('notifications')} aria-label={t('notifications')+(unread?' · '+unread:'')}><Bell size={22}/>{unread>0&&<b>{unread}</b>}</button>
          <button className="icon-button preview-trigger" type="button" aria-label={tr(lang, 'developerPreview')} title={tr(lang, 'developerPreview')}
            aria-expanded={developerOpen} aria-controls="developer-preview" onClick={() => setDeveloperOpen(open => !open)}>
            <SlidersHorizontal size={19}/>
          </button>
        </header>
        <main ref={scroll} className="screen-scroll">
          <div key={state.market + '/' + (screenAddress === 'analytics' ? screenAddress : path)} className="screen">
            {blocked?<div className="blank card error-card"><IconTile icon={CircleAlert} color="amber"/><h2>{t('errorTitle')}</h2><p>{t('errorText')}</p><button className="primary" onClick={()=>set(old=>({...old,scenario:'normal'}))}>{t('retry')}</button></div>:
              <Suspense fallback={<div className="skeleton" aria-busy="true" aria-label={t('loading')}><span/><span/><span/></div>}>{current.content}</Suspense>}
          </div>
        </main>
        <nav className="bottom-nav" aria-label={t('dashboard')}>
          {nav.map(item=>{
            const {path:destination,label,icon:Icon} = item.path === 'analytics' && market === 'LA'
              ? { path:'wallet', label:'wallet', icon:Wallet } : item;
            const selected=family(screenPath, market)===destination;
            return <button key={destination} className={(selected?'selected ':'')+(destination==='scan'?'scan-nav':'')} aria-current={selected?'page':undefined} onClick={()=>go(destination)}><span className="nav-icon"><Icon size={23} strokeWidth={selected?2.4:1.85}/></span><span>{t(label)}</span></button>;
          })}
        </nav>
      </>}
      {message&&<div className="toast" role="status"><Check size={17}/>{message}</div>}
    </div>
    {developerOpen && <Suspense fallback={<p role="status" className="section-note">{t('loading')}</p>}>
      <DeveloperPanel key={market + '/' + screenAddress} path={screenAddress} titleKey={state.signedOut ? 'appName' : current.title}
        onClose={() => setDeveloperOpen(false)}/>
    </Suspense>}
    </div>
  </Context.Provider>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>);
