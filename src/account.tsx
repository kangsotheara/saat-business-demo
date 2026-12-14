import { BrandLogo } from './brand';
import { authWords } from './auth-copy';
import { PrepaidCard } from './prepaid-screen';
import { AgentCard } from './sales-agent-screen';
import { BusinessVideos } from './lessons-screen';
import { useState, type FormEvent } from 'react';
import { StoreAccess } from './business-store';
import { version } from '../package.json';
import { CircleHelp, FileText, Package, Globe2, Info, Landmark, LogOut, Shield, UsersRound } from 'lucide-react';
import { useApp } from './context';
import { ownerTransactions } from './machine-access';
import { displayDay } from './i18n';
import { formatMoney, offsetDay, selectTransactions, total } from './data';
import type { Scenario } from './models';
import { normalizeDeliveryPhone } from './supply-orders';
import { paymentGateways } from './payment-gateways';
import { languageForMarket, languages, languagesForMarket, markets } from './markets';
import { Bell, Building2, ChevronRight, DataList, Empty, Field, Headphones, IconTile, LinkButton, MapPin, Notice, ShoppingCart,
  Section, Settings2, Sparkles, Wallet } from './ui';

export function Profile() {
  const { state, logout, t, go } = useApp();
  const count = Object.values(state.cart).reduce((sum, item) => sum + item, 0);
  const groups = [
    { title: 'payments', color: 'mint', items: [
      ...(markets[state.market].wallet ? [{ code:'payouts', icon:Wallet, path:'payouts' }] : []),
      ...(state.market === 'VN' ? [{ code:'taxReporting', icon:FileText, path:'tax-reporting' }] : []),
      ...(markets[state.market].paymentGateways ? [{ code:'paymentGateway', icon:Landmark, path:'payment-gateway', value: paymentGateways[state.paymentGatewaySettings.defaultGateway] }] : []),
      ...(markets[state.market].wallet ? [{ code:'bank', icon:Landmark, path:'banks' }] : []),
    ] },
    { title: 'orders', color: 'blue', items: [
      { code:'supplies', icon:ShoppingCart, path:'supplies' },
      { code:'cart', icon:ShoppingCart, path:'cart', value: String(count) },
      { code:'historyOrders', icon:Package, path:'supplies/orders' },
      { code:'addressBook', icon:MapPin, path:'delivery-addresses' },
    ] },
    { title: 'myBusiness', color: 'cyan', items: [
      { code:'account', icon:Building2, path:'business-info' },
      { code:'locations', icon:MapPin, path:'locations' },
      { code:'team', icon:UsersRound, path:'team' },
      { code:'serviceCenter', icon:Headphones, path:'support' },
    ] },
    { title: 'settings', color: 'blue', items: [
      { code:'preferences', icon:Bell, path:'preferences' },
      { code:'security',icon:Shield,path:'security' },
      { code:'help',icon:CircleHelp,path:'help' }, { code:'terms',icon:Info,path:'terms' },
      { code:'scenario',icon:Settings2,path:'scenario' },
    ] },
  ];
  return <>
    <div className="card profile-card">
      <BrandLogo className="brand-mark" />
      <div><h2>{state.businessName}</h2><p>{state.ownerName || t('defaultName')} · {t('owner')}</p>
        <span className="badge online">{t(markets[state.market].name)} · {t('marketPreview')}</span>
      </div>
      <button type="button" className="text-button" onClick={() => go('language')} aria-label={t('language') + ' · ' + languages[state.lang]}>
        <Globe2 size={16}/>{languages[state.lang]}
      </button>
    </div>
    <PrepaidCard compact/>
    <AgentCard/>
    <StoreAccess/>
    <BusinessVideos/>
    {groups.map(group => <Section key={group.title} title={t(group.title)}>
      <div className="card grouped profile-options">
        {group.items.map(item => <button className="row" key={item.path} onClick={() => go(item.path)}>
          <IconTile icon={item.icon} color={group.color}/><span className="row-content"><strong>{t(item.code)}</strong></span>
          {'value' in item && item.value && <small>{item.value}</small>}<ChevronRight size={16}/>
        </button>)}
      </div>
    </Section>)}
    <div className="toolbar version"><span>{t('version')}</span><b>v{version}</b></div>
    <button className="secondary danger-button full" onClick={()=>logout()}><LogOut size={16}/>{t('logout')}</button>
  </>;
}

export function BusinessInfo() {
  const { t, set, state, toast } = useApp();
  const [draftName, setName] = useState<string>();
  const [draftBusiness, setBusiness] = useState<string>();
  const [draftPhone, setPhone] = useState<string>();
  const [phoneError, setPhoneError] = useState(false);
  const name = draftName ?? (state.ownerName || t('defaultName'));
  const business = draftBusiness ?? state.businessName;
  const phone = draftPhone ?? state.ownerPhone;
  return <form className="card pad stack" onSubmit={event => {
    event.preventDefault();
    if (!name.trim() || !business.trim()) return;
    const normalized = phone.trim() ? normalizeDeliveryPhone(phone) : '';
    if (normalized === undefined) { setPhoneError(true); return; }
    set(old => ({ ...old, ownerName: name.trim(), businessName: business.trim(), ownerPhone: normalized }));
    toast(t('saved'));
  }}>
    <Field label={t('name')}><input required value={name} maxLength={60} onChange={event => setName(event.target.value)}/></Field>
    <Field label={t('businessName')}><input required value={business} maxLength={80} onChange={event => setBusiness(event.target.value)}/></Field>
    <Field label={t('defaultPhone')}><input type="tel" autoComplete="tel" maxLength={25} value={phone} onChange={event => { setPhone(event.target.value); setPhoneError(false); }}/></Field>
    {phoneError && <Notice tone="danger">{t('deliveryPhoneInvalid')}</Notice>}
    <button className="primary" type="submit">{t('save')}</button>
  </form>;
}
export function Language() {
  const { state, set, t } = useApp();
  return <div className="card grouped">{languagesForMarket(state.market).map(lang=><label className="row choice" key={lang}><IconTile icon={Globe2}/><span className="row-content"><strong lang={lang}>{languages[lang]}</strong></span><input type="radio" name="language" checked={state.lang===lang} onChange={()=>set(old=>({...old,lang:languageForMarket(old.market,lang)}))}/><span className="sr-only">{t('language')}</span></label>)}</div>;
}
export function Preferences() {
  const { t, state, set } = useApp();
  return <div className="card grouped">{(['noticeMachine','noticePayment','noticeOrder'] as const).map(key=><label className="row choice" key={key}><IconTile icon={Bell}/><span className="row-content"><strong>{t(key)}</strong></span><input className="switch" role="switch" type="checkbox" checked={state.preferences[key]} onChange={event=>{const checked=event.target.checked;set(old=>({...old,preferences:{...old.preferences,[key]:checked}}));}}/></label>)}</div>;
}
export function Scenarios() {
  const { state, set, t } = useApp();
  const options: { value: Scenario; label:string }[] = [{value:'normal',label:'normal'},{value:'offline',label:'offlineScenario'},{value:'empty',label:'emptyScenario'},{value:'error',label:'error'}];
  return <><Notice tone="info">{t('demoMode')}</Notice><div className="card grouped">{options.map(({value,label})=><label className="row choice" key={value}><span className="row-content"><strong>{t(label)}</strong></span><input type="radio" name="scenario" checked={state.scenario===value} onChange={()=>set(old=>({...old,scenario:value}))}/></label>)}</div></>;
}
export function Security() {
  const { lang, logout, t } = useApp();
  const w=authWords(lang);
  return <div className="card pad stack"><p>{w('warning')}</p>
    <button className="primary" onClick={()=>logout(true)}>{t('logout')} · {w('reset')}</button></div>;
}
export function Help({ type }: { type:'help'|'terms'|'announcement' }) {
  const { state, t } = useApp();
  const wallet = markets[state.market].wallet;
  const w=authWords(state.lang);
  if (type==='terms') return <div className="card pad stack"><h2>{w('terms')}</h2><p>{w('termsText')}</p><h2>{w('privacy')}</h2><p>{w('privacyText')}</p><p>{t(wallet ? 'demoFinance' : 'directPayments')}</p><p>{t('orderSimulation')}</p></div>;
  if (type==='announcement') return <div className="card pad"><h2>{t('newsAlert')}</h2><p>{t('announcementBody')}</p><LinkButton to="home" label={t('dashboard')}/></div>;
  return <div className="card pad faq">{[['offlineAlert','offlineNotice'],wallet ? ['available','cashWallet'] : ['digital','directPayments'],['scanTitle','scanText'],['orderDetails','orderSimulation']].map(([label,text])=><details key={label}><summary>{t(label)}</summary><p>{t(text)}</p></details>)}</div>;
}

const prompts = ['askToday','askBest','askAttention','askDecrease','askFilter','askImprove'];
export function Assistant() {
  const { data, t, today, lang, state, fleet } = useApp();
  const [draft,setDraft] = useState('');
  const [messages,setMessages] = useState<{question:string;answer:string}[]>([]);
  function send(question:string, prompted?:string){
    const value=question.trim();if(!value)return;
    const lower=value.toLowerCase();
    const key = prompted ?? (/(filter|តម្រង|lõi lọc|ໄສ້ຕອງ)/.test(lower)?'askFilter':/(attention|offline|តាមដាន|theo dõi|mất kết nối|ຕິດຕາມ|ອອບລາຍ)/.test(lower)?'askAttention':/(best|ល្អជាង|tốt nhất|ດີທີ່ສຸດ)/.test(lower)?'askBest':/(decrease|change|ប្រែប្រួល|ធ្លាក់|giảm|thay đổi|ຫຼຸດ|ປ່ຽນແປງ)/.test(lower)?'askDecrease':/(improve|កែលម្អ|cải thiện|ປັບປຸງ)/.test(lower)?'askImprove':/(earn|today|ចំណូល|ថ្ងៃនេះ|doanh thu|thu nhập|hôm nay|ລາຍຮັບ|ມື້ນີ້)/.test(lower)?'askToday':'');
    const sales = ownerTransactions(data.transactions, data.machines);
    const rows=selectTransactions(sales,state.currency,[today,today]);
    const current=total(rows);
    const money=(value:number)=>formatMoney(value,state.currency);
    const label=(id:string)=>{const machine=data.machines.find(item=>item.id===id);return machine?(lang==='en'?machine.name:'SAAT '+t(machine.kind))+' · '+id:id;};
    let answer=t('aiFallback');
    if(key==='askToday') answer=markets[state.market].wallet
      ? t('earnings')+': '+money(current.owner)+' · '+t('gross')+': '+money(current.gross)
      : t('gross')+': '+money(current.gross)+' · '+t('cash')+': '+money(current.cash)+' · '+t('digital')+': '+money(current.digital);
    if(key==='askBest'){
      const amounts=data.machines.filter(machine=>machine.currency===state.currency).map(machine=>({id:machine.id,gross:total(rows.filter(row=>row.machineId===machine.id)).gross})).sort((a,b)=>b.gross-a.gross);
      answer=amounts[0]&&amounts[0].gross>0?label(amounts[0].id)+' — '+money(amounts[0].gross)+' · '+t('gross'):t('emptyTitle');
    }
    if(key==='askAttention'){
      const attention=Array.from(fleet.issues, ([id,issue]) => label(id) + ' · ' + t(issue.reason));
      answer=attention.length?attention.join('\n'):t('aiNoAttention');
    }
    if(key==='askDecrease'){
      const yesterday=offsetDay(today,-1);
      answer=t('today')+': '+money(current.gross)+' · '+t('yesterday')+': '+money(total(selectTransactions(sales,state.currency,[yesterday,yesterday])).gross)+'\n'+t('aiCompare');
    }
    if(key==='askFilter'){
      const dates=data.machines.filter(machine=>(machine.water || machine.ice) && machine.maintenance).sort((a,b)=>a.maintenance!.next.localeCompare(b.maintenance!.next)).map(machine=>label(machine.id)+' — '+displayDay(lang,machine.maintenance!.next));
      answer=dates.length?dates.join('\n'):t('emptyTitle');
    }
    if(key==='askImprove')answer=t('aiImprove');
    setMessages(old=>[...old,{question:value,answer}]);setDraft('');
  }
  const submit=(event:FormEvent)=>{event.preventDefault();send(draft);};
  return <>
    <div className="card pad assistant-card"><IconTile icon={Sparkles} color="blue"/><div><strong>{t('assistant')}</strong><p>{t('assistantDemo')}</p></div></div>
    <div className="assistant-suggestions">{prompts.map(key=><button key={key} className="secondary" onClick={()=>send(t(key),key)}>{t(key)}</button>)}</div>
    {messages.length>0&&<div className="stack" aria-live="polite">{messages.map((message,index)=><div className="chat-pair" key={index}><p className="question">{message.question}</p><p className="answer">{message.answer}</p></div>)}</div>}
    <form className="card pad stack" onSubmit={submit}><Field label={t('ask')}><input value={draft} onChange={event=>setDraft(event.target.value)} required maxLength={280}/></Field><button className="primary">{t('send')}</button></form>
  </>;
}
