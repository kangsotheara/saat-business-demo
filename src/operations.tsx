import { useScreenState } from './screen-state';
import { Filter, TriangleAlert } from 'lucide-react';
import { useApp } from './context';
import { displayDay } from './i18n';
import { Bell, ChevronRight, CreditCard, Droplet, Empty, FilterBar, IconTile, MachineName, Package, Wrench } from './ui';

export function Notifications() {
  const { data, state, set, t, lang, go } = useApp();
  const [filter,setFilter] = useScreenState('alerts','all');
  const alerts = data.alerts.filter(alert=>filter==='all'||(filter==='unread'?!state.read.includes(alert.id):alert.category===filter));
  const view = (id:string,destination:string) => {set(old=>({...old,read:[...new Set([...old.read,id])]}));go(destination);};
  return <>
    <div className="toolbar"><span className="section-note">{data.alerts.filter(alert=>!state.read.includes(alert.id)).length} {t('unread')}</span><button className="plain-link" onClick={()=>set(old=>({...old,read:[...new Set([...old.read,...data.alerts.map(alert=>alert.id)])]}))}>{t('markAll')}</button></div>
    <FilterBar value={filter} onChange={setFilter} options={['all','unread','machines','service','payments','orders','news'].map(value=>({value,label:t(value)}))}/>
    {alerts.length ? <div className="card grouped">{alerts.map(alert=>{
      const icon = alert.code==='stockAlert'?Droplet:alert.code==='filterAlert'||alert.code==='waterServiceAlert'?Filter:alert.category==='machines'?TriangleAlert:alert.category==='payments'?CreditCard:alert.category==='orders'?Package:alert.category==='service'?Wrench:Bell;
      const machine = data.machines.find(item=>item.id===alert.context);
      const unread = !state.read.includes(alert.id);
      return <button key={alert.id} className={'row alert-row '+ (unread?'unread':'')} onClick={()=>view(alert.id,alert.destination)}><IconTile icon={icon} color={unread?'cyan':'blue'}/><span className="row-content"><strong>{t(alert.code)}</strong><small>{machine?<><MachineName machine={machine}/> · {machine.id} · </>:alert.context ? alert.context + ' · ' : null}{displayDay(lang,alert.day)}</small></span>{unread&&<span className="unread-dot" aria-label={t('unread')}/>}<ChevronRight size={15}/></button>;
    })}</div> : <Empty/>}
  </>;
}
