import {Scan} from './scan';
import PrepaidScreen from './prepaid-screen';
import { BrandLogo } from './brand';
import {AuthScreen, type Entry} from './auth-screen';
import {DemoAuth} from './auth';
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
import { AgentProfile, useDemoAppointment } from './sales-agent-screen';
import { LocationMap } from './location-map';
import { activeLockerCurrency, emptyVendingActivity } from './coffee-noodle';
import { PaymentGatewayDefault } from './payment-gateway-screen';
import { RecipientNotifications } from './revenue-share-screen';
import { Banks, KHQR, Ledger, RevenueShare, SettlementDetail, TransactionDetail, WalletScreen, Withdraw } from './finance';
import { Notifications } from './operations';
import { ServiceCenter, ServiceRequest, ServiceStaff, TicketDetail } from './service-screen';
import { mergeOrders } from './supply-orders';
import { mergeServiceTickets } from './service-workflow';
import { Assistant, BusinessInfo, Help, Language, Preferences, Profile, Scenarios, Security } from './account';
import { Bell, Building2, Check, CircleAlert, Empty, House, IconTile, UserRound, Wallet } from './ui';
import './styles.css';
import './owner-workspace.css';
import { WorkspaceBar, Combined, Profit, MonthlyPerformance, AddExpense } from './owner';
import { register, expandFleet, markedSales, narrow, unitSites, type Area } from './portfolio';
import './owner.css';
import './monthly.css';
import { words } from './owner-copy';
import { BusinessStore, storeTitle } from './business-store';
import { preferences, resolveRoute, scopedPath, isUnit } from './workspaces';
import { storeText } from './store-copy';
import './business-store.css';
import './segmented-tabs.css';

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
    return (decodeURIComponent(path)) + (query ? '?' + query : '');
  } catch {
    return 'home';
  }
}
function page(path:string, market: Market):Screen {
  const [address, query = ''] = path.split('?', 2);
  const [name='', part='', tail=''] = address.split('/');
  const ledgerBack = 'analytics';
  if (name === 'analytics' && part === 'monthly') {
    return { title:'result', content:<MonthlyPerformance query={query}/>, back:'analytics' };
  }
  if (name === 'analytics' && part === 'expense') {
    return { title:'expense', content:<AddExpense query={query}/>, back:'analytics/monthly?' + query };
  }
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
    prepaid: { title:part==='top-up'?'topUp':'prepaid',content:<PrepaidScreen topUp={part==='top-up'} query={query}/>,back:part==='top-up'?'prepaid':'profile' },
    payouts: { title:'payouts',content:<WalletScreen/>,back:'profile' },
    ledger: { title:'ledger',content:<Ledger view={part} id={tail} query={query}/>,
      back:part==='machine' ? 'machine/'+tail : part==='report' ? 'analytics?' + query : part==='wallet' ? 'payouts' : ledgerBack },
    transaction: { title:'receipt',content:<TransactionDetail id={part}/>,back:'ledger' },
    settlement: { title:'settlements',content:<SettlementDetail day={part}/>,back:'payouts' },
    share: { title:'share',content:<RevenueShare/>,back:'payouts' },
    withdraw: { title:'withdraw',content:<Withdraw/>,back:'payouts' },
    banks: { title:'bank',content:<Banks/>,back:'profile' },
    khqr: { title:'khqr',content:<KHQR/>,back:'payouts' },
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
    'sales-agent': { title:'salesAgent',content:<AgentProfile/>,back:'profile' },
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
  if (['prepaid','payouts','settlement','share','khqr','withdraw'].includes(root)) return 'profile';
  if (root === 'analytics') return 'analytics';
  if (root === 'ledger' && subroute === 'machine') return 'machines';
  if (root === 'ledger' && subroute === 'wallet') return 'profile';
  if (['ledger','transaction'].includes(root)) return 'analytics';
  if (['profile','sales-agent','delivery-addresses','business-info','tax-reporting','payment-gateway','language','preferences','scenario','security','team','banks','help','terms'].includes(root)) return 'profile';
  if (root==='scan') return root;
  return 'home';
};
function App({entry,logout}:{entry:Entry & {restored?:boolean};logout:(recover?:boolean)=>void}) {
  const [savedState,setState] = useState(()=>{
    const saved=demoService.read(entry.account);
    return temporaryDemo || entry.restored ? saved : {...switchMarket(saved,entry.market),lang:entry.lang};
  });
  useDemoAppointment(savedState, setState);
  const state = useMemo(() => applyPreviewAccount(savedState), [savedState]);
  const [developerOpen, setDeveloperOpen] = useState(false);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 60000) * 60000);
  const today = businessDay(new Date(now));
  const [path,setPath] = useState(route);
  const [message,setMessage] = useState('');
  const scroll = useRef<HTMLElement>(null);
  const noticeTimer = useRef<number | undefined>(undefined);

  const prefs = useMemo(() => preferences(state), [state]);
  const fullPath = resolveRoute(path, prefs);
  const [workspace, section = workspace === 'store' ? '' : 'home'] = fullPath.split('?')[0].split('/');
  const focus = workspace === 'wash' || workspace === 'ev' || workspace.startsWith('unit-') || workspace==='overview';
  const area:Area = workspace==='overview'?'overview':isUnit(workspace)?workspace:'home';
  const registry=useMemo(()=>register(state),[state]);
  const inner = focus ? fullPath.slice(workspace.length + 1) || 'home' : fullPath;
  const screenPath = marketRoute(inner, state.market);
  const store = workspace === 'store';
  const overview = workspace === 'overview' && screenPath === 'home';
  const l = storeText(state.lang);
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
  const base = useMemo(() => {
    const demo=demoService.business(state.scenario,today,market);
    if (state.firstWater!==market) return demo;
    const machines=demo.machines.filter(m=>m.id==='SW-TK001');
    return {...demo,machines,transactions:demo.transactions.filter(row=>row.machineId==='SW-TK001'),tickets:[],orders:[],alerts:[]};
  },[state.firstWater,state.scenario,today,market]);
  const vending = state.vendingByMarket[market] ?? emptyVendingActivity;
  const baseData = useMemo(()=>{
    const empty=state.scenario==='empty';
    const sources=(empty||state.firstWater===market)&&registry.added.length?demoService.business('normal',today,market):base;
    const expanded=expandFleet(state,sources.machines,sources.transactions,today);
    const locations = [...(empty?[]:marketLocations(state.market)), ...state.customLocations];
    const locationIds = new Set(locations.map(location => location.id));
    const machines = [...expanded.machines.filter(m=>m.device||(!empty&&(state.firstWater!==market||m.id==='SW-TK001'))), ...empty?[]:vending.machines].map(demoMachine => {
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
      ...base, locations, machines, supplies, transactions:empty?[]:state.firstWater===market?expanded.transactions.filter(row=>row.machineId==='SW-TK001'||registry.added.some(item=>item.id===row.machineId)):expanded.transactions,
      orders: mergeOrders(state.orders, base.orders),
      tickets: mergeServiceTickets(state.tickets, base.tickets),
      alerts: [...state.alerts, ...base.alerts],
    };
  },[base,registry,today,state.scenario,market,state.orders,state.tickets,state.alerts,state.customLocations,state.machineLocations,vending]);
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
  const allData = useMemo(() => {
    const time = minuteLabel(operationTime.minute);
    const machines = preview.machines.map(machine => {
      if (previewPatch(developerPreviews, market, 'machines', machine.id)?.lastSync) return machine;
      const lastSync = machine.status === 'online' ? today + 'T' + time + ':00+07:00'
        : time > '07:38' ? today + 'T07:38:00+07:00'
        : time >= '06:12' ? today + 'T' + time + ':00+07:00' : offsetDay(today, -1) + 'T16:40:00+07:00';
      return { ...machine, lastSync };
    });
    return { ...preview, machines, transactions: markedSales(registry,machines,recordedSales(preview.transactions, today, operationTime.minute)) };
  }, [preview, developerPreviews, market, today, operationTime.minute]);
  const selectedSite=registry.filters[area]??'';
  const site=selectedSite&&unitSites(registry,prefs.enabled,area,allData).some(l=>l.id===selectedSite)?selectedSite:'';
  // Business and location filters limit display. The API must independently scope every read and write.
  const data = useMemo(() => {
    const page=screenAddress.split('/')[0];
    if(page==='transaction'&&['payouts','settlement'].includes(window.history.state?.previous?.split('/').at(-1)))return allData;
    if(store || (area==='overview'&&screenAddress.startsWith('machine/')) || ['payouts','withdraw','banks','settlement','scan','payment-gateway','tax-reporting','team'].includes(page)||screenAddress==='ledger/wallet')return allData;
    const report=['analytics','ledger','transaction'].includes(page);
    return narrow(allData,registry,prefs.enabled,area,site,report);
  }, [allData, prefs, store, screenAddress, area, site,registry]);
  const fleet = useMemo(() => fleetSummary(data.machines, data.tickets, vending, data.transactions, today), [data, vending, today]);
  const go = useCallback((destination: string, options?: import('./context').ScreenNavigation) => {
    destination = scopedPath(destination,workspace);
    const previous = route() || prefs.primary;
    if (previous === destination) {
      scroll.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (options?.replace) {
      window.history.replaceState({ ...window.history.state, market }, '', '#/' + destination);
    } else {
      const history = window.history;
      history.replaceState({ ...history.state, market, scrollTop: scroll.current?.scrollTop ?? 0 }, '');
      history.pushState({ market, previous, controls: options?.controls }, '', '#/' + destination);
    }
    setPath(destination);
  }, [market, workspace, prefs.primary]);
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
        history.replaceState({ market }, '', '#/' + prefs.primary);
      }
      setPath(route());
    }
    window.addEventListener('hashchange',listener);
    window.addEventListener('popstate',listener);
    return () => {
      window.removeEventListener('hashchange',listener);
      window.removeEventListener('popstate',listener);
    };
  },[market,prefs.primary]);
  useEffect(()=>{document.documentElement.lang=state.lang;},[state.lang]);
  useEffect(()=>{
    if(!demoService.persist(savedState,entry.account))toast(tr(savedState.lang, 'demoSaveError'));
  },[savedState,toast,entry.account]);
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
  }, [fullPath, market]);

  const equipmentDetail = store && ['equipment','order'].includes(section) && !!screenAddress.split('/')[2];
  const storeBack = section === 'agent-inbox' ? 'sales-agent' : section === 'learn' ? 'profile' : equipmentDetail ? 'store/equipment' : section ? 'store' : '/' + prefs.primary;
  const screen: Screen = store
    ? { title: section, content:<BusinessStore path={screenAddress}/>, back: storeBack }
    : overview ? {title:'overview',content:<Combined/>} : page(screenPath, state.market);
  const current = machineRouteAllowed(screenPath, data.machines)
    ? screen : { ...screen, content: <Empty message={t('machineAccessRestricted')}/> };
  const top=['home','overview'].includes(screenPath);
  const isExpense = screenAddress === 'analytics/expense';
  const monthlyPage = screenAddress === 'analytics/monthly' || isExpense;
  const title=monthlyPage ? words(lang)(current.title) : store ? storeTitle(section === 'equipment' && !equipmentDetail ? '' : section,lang) : t(current.title);

  const unread=data.alerts.filter(item=>!state.read.includes(item.id)).length;
  const blocked=state.scenario==='error' && !['profile','scenario','language','preferences','terms','help','support'].includes(path);
  const back=()=>{
    if(window.history.state?.previous){window.history.back();return;}
    go(current.back??'home', { replace: true });
  };
  return <Context.Provider value={{state,lang:state.lang,t,set,data,area,all:allData,site,fleet,sampleOrders:base.orders,sampleTickets:base.tickets,today,operationTime,toast,go,logout}}>
    <div className={'app-stage' + (developerOpen ? ' with-developer' : '')}>
    <div className={'app-shell'+(screenAddress==='scan'&&!blocked?' uq-shell':'')+(monthlyPage?' monthly-shell':'')}>
        {(screenAddress!=='scan'||blocked)&&<header className={'app-header '+(top?'home-header':'')}>
          {top ? <><BrandLogo className="app-brand" /><div className="head-copy"><h1>{state.businessName}</h1><span>{state.ownerName||t('defaultName')} · {t(temporaryDemo ? 'trialMode' : 'demo')}</span></div></> :
            <>{current.back&&<button className="icon-button back-button" onClick={back} aria-label={t('back')}><ArrowLeft size={22}/></button>}<div className="head-copy"><h1>{title}</h1></div></>}
          {store && section!=='manage' && <button className="icon-button store-manage" aria-label={l('manage')} onClick={()=>go('store/manage')}><Building2 size={18}/></button>}
          <label className="market-switch">
            <span aria-hidden="true">{market}<ChevronDown size={13}/></span>
            <select aria-label={t('developerMarket')} value={market} onChange={event => {
              const next = event.target.value;
              if (!isMarket(next) || next === market) return;
              const nextPrefs = preferences(state,next);
              const target = store ? 'store' : !focus && nextPrefs.enabled.includes('home') &&
                ['machines','profile','sales-agent','analytics','prepaid','payouts','scan','supplies','service','language'].includes(screenAddress)
                ? marketRoute(screenAddress, next) : nextPrefs.primary;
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
          {!store && <button className="icon-button notification-button"  onClick={()=>go('notifications')} aria-label={(t('notifications'))+(unread?' · '+unread:'')}><Bell size={22}/>{unread>0&&<b>{unread}</b>}</button>}
          <button className="icon-button preview-trigger" type="button" aria-label={tr(lang, 'developerPreview')} title={tr(lang, 'developerPreview')}
            aria-expanded={developerOpen} aria-controls="developer-preview" onClick={() => setDeveloperOpen(open => !open)}>
            <SlidersHorizontal size={19}/>
          </button>
        </header>}
        {screenAddress!=='scan' && temporaryDemo && new URLSearchParams(location.search).has('try') && <div className="trial-ribbon"><span>{t('trialMode')}</span><button onClick={()=>{ window.location.replace(location.pathname+'#/store'); }}>{l('exit')}</button></div>}
        <main ref={scroll} className="screen-scroll">
          <div key={state.market + '/' + site + '/' + (screenAddress === 'analytics' ? workspace : fullPath)} className="screen">
            {(top || screenAddress==='analytics' || screenAddress.split('/')[0]==='machines') && <WorkspaceBar/>}
            {screenAddress==='analytics'&&<Profit query={screenPath.split('?')[1] ?? ''}/>}
            {blocked?<div className="blank card error-card"><IconTile icon={CircleAlert} color="amber"/><h2>{t('errorTitle')}</h2><p>{t('errorText')}</p><button className="primary" onClick={()=>set(old=>({...old,scenario:'normal'}))}>{t('retry')}</button></div>:
              <Suspense fallback={<div className="skeleton" aria-busy="true" aria-label={t('loading')}><span/><span/><span/></div>}>{current.content}</Suspense>}
          </div>
        </main>
        {store || isExpense || (screenAddress==='scan'&&!blocked) ? null : <nav className="bottom-nav"  aria-label={t('dashboard')}>
          {nav.map(item=>{
            const {path:destination,label,icon:Icon} = item;
            const selected=family(screenPath, market)===destination;
            return <button key={destination} className={(selected?'selected ':'')+(destination==='scan'?'scan-nav':'')} aria-current={selected?'page':undefined} onClick={()=>go(destination)}><span className="nav-icon"><Icon size={23} strokeWidth={selected?2.4:1.85}/></span><span>{t(label)}</span></button>;
          })}
        </nav>}
      {message&&<div className="toast" role="status"><Check size={17}/>{message}</div>}
    </div>
    {developerOpen && <Suspense fallback={<p role="status" className="section-note">{t('loading')}</p>}>
      <DeveloperPanel key={market + '/' + screenAddress} path={screenAddress} titleKey={current.title}
        onClose={() => setDeveloperOpen(false)}/>
    </Suspense>}
    </div>
  </Context.Provider>;
}
const tabKey='saat-business-super-session';
const initialEntry:Entry={lang:'en',market:'KH'};
function resume(): (Entry & {restored?:boolean}) | undefined {
  // Isolated preview URLs always use disposable sample data, even in a signed-in tab.
  if(temporaryDemo)return initialEntry;
  try {
    const record=JSON.parse(sessionStorage.getItem(tabKey)??'null');
    if(!record)return;
    if(record.guest===true)return {...initialEntry,restored:true};
    const account=new DemoAuth(localStorage).restore(record.phone);
    if(account && account.id===record.id)return {...initialEntry,market:account.market,account,restored:true};
  }catch{ /* The demo remains available without persistent storage. */ }
}
function Session(){
  const [entry,setEntry]=useState(resume);
  const [initial,setInitial]=useState<Entry & {recover?:boolean}>(initialEntry);
  function enter(next:Entry){
    try{sessionStorage.setItem(tabKey,JSON.stringify(next.account??{guest:true}))}catch{}
    setEntry(next);
  }
  function logout(recover=false){
    if(temporaryDemo){window.location.replace(location.pathname);return}
    try{sessionStorage.removeItem(tabKey)}catch{}
    history.replaceState(null,'',location.pathname);
    const saved=demoService.read(entry?.account);
    const market=entry?.account?.market??saved.market;
    setInitial({recover,market,lang:saved.market===market?saved.lang:'en',account:recover?entry?.account:undefined});
    setEntry(undefined);
  }
  return entry?<App entry={entry} logout={logout}/>:<AuthScreen initial={initial} onEnter={enter}/>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><Session/></StrictMode>);
