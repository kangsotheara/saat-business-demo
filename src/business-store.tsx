import {
  sendConsultation,
  agentInbox,
  consultationsForOwner,
  personalAgent,
  reviewConsultation,
} from './sales-agent';
import { Recipient, Delivery, AgentCard } from './sales-agent-screen';
import { translate, tr } from './i18n';
import { lessonText } from './lessons';
import { LessonList } from './lessons-screen';
import {
  ChooseBusiness,
  SetupEntry,
  PlanSummary,
  Setup,
  Planner,
  StoreBusinesses,
  Switcher,
  Settings,
} from './owner';
import { words } from './owner-copy';
import { planBusiness } from './setup-plan';
import { templates } from './portfolio';
import { isUnit } from './workspaces';
import { equipmentRequest, hardware, products, productText } from './equipment';
import { useRef, useState, type FormEvent } from 'react';
import {
  ChartNoAxesColumnIncreasing,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileText,
  Headphones,
  LayoutGrid,
  PlugZap,
  Settings2,
  ShoppingBag,
  ShoppingCart,
  Store,
  Users,
  Wallet,
  WashingMachine,
  Wrench,
  Play,
  MapPin,
  ClipboardCheck,
  ChartColumn,
  X,
  Landmark,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './context';
import { ProductArt, IconTile } from './ui';
import { artByKind } from './data';
import { displayDay } from './i18n';
import { markets } from './markets';
import { storeText } from './store-copy';
import {
  businesses,
  configure,
  isBusiness,
  preferences,
  type Equipment,
  type Business,
  type Inquiry,
} from './workspaces';
import { useScreenState } from './screen-state';
import type { Lang } from './models';

const related: Record<Business, Equipment[]> = {
  home: ['water', 'ice', 'coffee', 'detergent'],
  wash: ['wash', 'detergent'],
  ev: ['ev'],
};
export function storeTitle(section: string, lang: Lang) {
  if (section === 'order' || section === 'equipment') return translate(lang, productText.details);
  if (section === 'agent-inbox') return tr(lang, 'salesInbox');
  if (section === 'learn') return translate(lang, lessonText.lessons);
  const l = storeText(lang);
  if (['plan', 'branch', 'link', 'create', 'settings'].includes(section))
    return section === 'settings'
      ? l('configure')
      : words(lang)(
          ({ plan: 'plan', link: 'link', create: 'new', branch: 'branch' } as Record<string, string>)[section],
        );
  if (isBusiness(section)) return l(section);
  if (section === 'consult') return words(lang)('plan');
  if (section === 'requests' || section === 'manage') return l(section);
  return l('store');
}
function useStore() {
  const app = useApp(),
    { lang, state, t } = app;
  const l = storeText(lang);
  const prefs = preferences(state);
  const requests = consultationsForOwner(state).filter(
    ({ product }) =>
      isBusiness(product) || templates.some((k) => k === product) || hardware.some((k) => k === product),
  );
  const productLabel = (id: Inquiry['product']) =>
    isBusiness(id) || id === 'powerMeter' || id === 'waterMeter'
      ? l(id)
      : templates.some((k) => k === id)
        ? words(lang)(id)
        : t(id);
  return { ...app, ...prefs, l, requests, productLabel };
}
export function StoreAccess() {
  const { l, go, enabled } = useStore();
  return (
    <div className="store-list card">
      <button className="store-row" onClick={() => go('store/manage')}>
        <IconTile icon={LayoutGrid} />
        <strong>{l('manage')}</strong>
        <small>{enabled.length}</small>
        <ChevronRight size={16} />
      </button>
      <button className="store-row" onClick={() => go('store')}>
        <IconTile icon={ShoppingBag} color="mint" />
        <strong>{l('store')}</strong>
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
function EquipmentGrid({ items }: { items: Equipment[] }) {
  const { l, go, lang } = useStore();
  return (
    <div className="equipment-grid">
      {items.map((id) => (
        <button key={id} onClick={() => go('store/equipment/' + id)}>
          <span className="equipment-picture">
            <img src={'./showcase/' + id + '.webp'} alt="" />
            <span>
              <Play size={12} fill="currentColor" />
              0:15
            </span>
            {products[id].business === 'custom' && <small>{l('pilot')}</small>}
          </span>
          <strong>{translate(lang, products[id].name)}</strong>
          <ChevronRight size={17} />
        </button>
      ))}
    </div>
  );
}
function Tools() {
  const { l, t, go, state, enabled } = useStore();
  const machine = enabled[0];
  const path = (to: string) => (machine === 'home' ? to : machine + '/' + to);
  const tools: [LucideIcon, string, string][] = [];
  if (machine) {
    tools.push(
      [ChartNoAxesColumnIncreasing, t('reportsTab'), path('analytics')],
      [Users, t('team'), path('team')],
      [Wrench, t('serviceCenter'), path('service')],
      [ShoppingCart, t('supplies'), path('supplies')],
    );
    tools.push([Wallet, t('prepaid'), path('prepaid')]);
    if (markets[state.market].wallet) tools.push([Landmark, t('payouts'), path('payouts')]);
    if (markets[state.market].paymentGateways)
      tools.push([Landmark, t('paymentGateway'), path('payment-gateway')]);
    if (state.market === 'VN') tools.push([FileText, t('taxReporting'), path('tax-reporting')]);
  }
  return (
    <>
      <h2>{l('activeTools')}</h2>
      <div className="store-list card">
        {tools.map(([Icon, text, url]) => (
          <button className="store-row" key={url} onClick={() => go('/' + url)}>
            <IconTile icon={Icon} />
            <strong>{text}</strong>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
    </>
  );
}
function Catalog({ equipment = false }: { equipment?: boolean }) {
  const { go, l, requests } = useStore();
  const [tab, select] = useScreenState<'businesses' | 'equipment' | 'tools'>(
    'catalog',
    equipment ? 'equipment' : 'businesses',
  );

  return (
    <>
      <div className="segmented-tabs" role="group" aria-label={l('store')}>
        {(['businesses', 'equipment', 'tools'] as const).map((item) => (
          <button type="button" key={item} aria-pressed={item === tab} onClick={() => select(item)}>
            {l(item)}
          </button>
        ))}
      </div>
      {tab === 'businesses' && <StoreBusinesses />}
      {tab === 'equipment' && (
        <>
          <SetupEntry />
          <EquipmentGrid items={hardware} />
        </>
      )}
      {tab === 'tools' && <Tools />}
      <button className="store-row card" onClick={() => go('store/requests')}>
        <IconTile icon={ClipboardList} color="blue" />
        <strong>{l('requests')}</strong>
        <small>{requests.filter((r) => !r.closed).length}</small>
        <ChevronRight size={16} />
      </button>
    </>
  );
}

function ModuleDetails({ id }: { id: Business }) {
  const { state, l, t, lang, enabled, primary, go, set, toast } = useStore();
  const installed = enabled.includes(id);
  const [confirming, confirm] = useState(false);
  const features = [t('overview'), t('reportsTab'), t('saleCount'), t('serviceCenter')];
  const isPrimary = primary === id;
  const demoUrl = '?trial=1&market=' + state.market + '&lang=' + lang + '&try=' + id + '#/' + id;
  function change(action: 'activate' | 'disable' | 'primary') {
    set((old) => configure(old, id, action));
    go(action === 'activate' ? '/' + id : 'store/manage', { replace: true });
    toast(action === 'activate' ? l(id) + ' · ' + l('activated') : t('saved'));
  }
  return (
    <>
      <div className={'shop-intro ' + id}>
        <ProductArt art={artByKind[id === 'home' ? 'water' : id]} alt={l(id)} />
        <div>
          <strong>{l(`${id}Title`)}</strong>
          <p>{l(`${id}Desc`)}</p>
        </div>
      </div>
      <div className="shop-pair">
        {installed ? (
          <button className="primary" onClick={() => go('/' + id)}>
            {l('open')}
          </button>
        ) : (
          <button className="primary" onClick={() => change('activate')}>
            {l('activate')}
          </button>
        )}
        <a href={demoUrl} className="secondary" target="_blank" rel="noopener">
          {l('preview')}
        </a>
      </div>
      {installed ? (
        <div className="card shop-block">
          {isPrimary ? (
            <div className="store-note">
              <b>{l('primary')}</b> · {l('primaryHelp')}
            </div>
          ) : (
            <>
              <button className="secondary" onClick={() => change('primary')}>
                {l('makePrimary')}
              </button>
              {confirming ? (
                <>
                  <p>{l('restore')}</p>
                  <div className="shop-pair">
                    <button className="secondary" onClick={() => confirm(false)}>
                      {t('cancel')}
                    </button>
                    <button className="secondary danger-button" onClick={() => change('disable')}>
                      {l('turnOff')}
                    </button>
                  </div>
                </>
              ) : (
                <button className="shop-link" onClick={() => confirm(true)}>
                  {l('turnOff')}
                </button>
              )}
            </>
          )}
        </div>
      ) : null}
      <div className="card shop-block">
        <h2>{l('features')}</h2>
        <div className="shop-features">
          {features.map((feature) => (
            <span key={feature}>
              <Check size={16} />
              {feature}
            </span>
          ))}
        </div>
        <p>{l('shared')}</p>
        <small>
          {Object.values(markets)
            .map((m) => t(m.name))
            .join(' · ')}
        </small>
      </div>
      <div className="card shop-block">{l('free')}</div>
      <h2>{l('equipment')}</h2>
      <EquipmentGrid items={related[id]} />
      <button className="secondary" onClick={() => go('store/plan/' + planBusiness(id))}>
        <Headphones size={18} />
        {l('support')}
      </button>
    </>
  );
}
function EquipmentDetail({ id }: { id: Equipment }) {
  const { l, t, lang, state, set, go, today, toast } = useStore();
  const p = products[id];
  const meter = p.business === 'custom';
  const title = translate(lang, p.name);
  const movie = useRef<HTMLVideoElement>(null);
  const form = useRef<HTMLDialogElement>(null);
  const [watching, watch] = useState(false);
  const [failed, fail] = useState(false);
  const [scene, change] = useState(0);
  const captions = [p.pitch, p.site, p.value];
  const rows = [
    [MapPin, productText.site, p.site],
    [ClipboardCheck, productText.setup, p.setup],
    [ChartColumn, meter ? productText.saving : productText.value, p.value],
  ] as const;
  function play() {
    const v = movie.current;
    if (!v) return;
    watch(true);
    change(0);
    v.play().catch(() => {
      if (v.error) fail(true);
    });
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form.current?.open) return;
    const data = new FormData(e.currentTarget);
    // The store and the setup planner share a request format. No purchase or installation occurs here.
    const request = equipmentRequest(id, Number(data.get('quantity')), String(data.get('note') ?? ''), today);
    form.current.close();
    const now = Date.now();
    set((old) => sendConsultation(old, request, now));
    go('store/requests', { replace: true });
    toast(t('saved'));
  }
  return (
    <>
      <section className="product-feature card">
        <div className="product-movie">
          <video
            ref={movie}
            controls={watching}
            playsInline
            muted
            preload="none"
            poster={'./showcase/' + id + '.webp'}
            aria-label={title}
            src={'./showcase/' + id + '.mp4'}
            onTimeUpdate={(e) => change(Math.min(2, Math.floor(e.currentTarget.currentTime / 5)))}
            onEnded={(e) => {
              watch(false);
              e.currentTarget.load();
            }}
            onError={() => fail(true)}
          />
          {(!watching || failed) && (
            <button className="product-cover" disabled={failed} onClick={play}>
              <span className="product-brand">SAAT {meter && '· ' + l('pilot')}</span>
              <strong>{title}</strong>
              <span className="product-watch">
                {failed ? (
                  translate(lang, lessonText.error)
                ) : (
                  <>
                    <Play size={15} fill="currentColor" />
                    {translate(lang, productText.watch)} · 0:15
                  </>
                )}
              </span>
            </button>
          )}
        </div>
        <div className="product-caption">
          {watching && !failed && <strong>{title}</strong>}
          <p>{translate(lang, watching && !failed ? captions[scene] : p.pitch)}</p>
        </div>
      </section>
      <div className="product-guide card">
        {rows.map(([Icon, label, info]) => (
          <div key={label[0]}>
            <i>
              <Icon size={19} />
            </i>
            <div>
              <strong>{translate(lang, label)}</strong>
              <p>{translate(lang, info)}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="plan-footer product-footer">
        <button
          className="primary"
          onClick={() => {
            movie.current?.pause();
            form.current?.showModal();
          }}
        >
          <Headphones size={20} />
          {l('support')}
        </button>
      </div>
      <dialog ref={form} className="plan-review" aria-labelledby="equipment-request">
        <form onSubmit={save} className="shop-block">
          <div className="plan-heading">
            <h2 id="equipment-request">{l('support')}</h2>
            <button type="button" onClick={() => form.current?.close()} aria-label={t('cancel')}>
              <X size={20} />
            </button>
          </div>
          <div className="product-confirm">
            <img src={'./showcase/' + id + '.webp'} alt="" />
            <strong>{title}</strong>
          </div>
          <label>
            {l('quantity')}
            <input
              required
              type="number"
              min="1"
              max="100"
              step="1"
              name="quantity"
              defaultValue={1}
              inputMode="numeric"
            />
          </label>
          <label>
            {l('note')}
            <textarea name="note" maxLength={300} />
          </label>
          <Recipient />
          <small>{l('draft')}</small>
          <button className="primary">{t('salesSend')}</button>
        </form>
      </dialog>
    </>
  );
}
function Requests({ inbox = false }: { inbox?: boolean }) {
  const { l, lang, state, set, requests: history, productLabel, t } = useStore();
  const requests = inbox ? agentInbox(state) : history;
  const agent = personalAgent(state);
  return (
    <>
      {inbox && agent ? (
        <div className="card shop-block">
          <strong>{agent.name}</strong>
          <small>{t('salesDemo')}</small>
        </div>
      ) : (
        <>
          <AgentCard />
          <p>{l('draft')}</p>
        </>
      )}
      {!requests.length && <div className="card shop-block">{l('noRequests')}</div>}
      {requests.map((request) => (
        <div key={request.id} className="card shop-block">
          <h2>
            {request.machines ? words(lang)(request.product) : productLabel(request.product)}
            {request.type === 'order' ? ' × ' + request.quantity : ''}
          </h2>
          <small>
            {l(request.type === 'order' ? 'order' : 'support')} · {displayDay(lang, request.day, true)}
          </small>
          {inbox && (
            <strong>
              {state.ownerName || t('defaultName')} · {state.businessName}
              {state.ownerPhone && ' · ' + state.ownerPhone}
            </strong>
          )}
          {request.machines && <PlanSummary lines={request.machines} />}
          {request.note && <p>{request.note}</p>}
          {!inbox && <Delivery request={request} />}
          {inbox ? (
            request.routing?.reviewed ? (
              <small>{t('salesReviewed')}</small>
            ) : (
              <button className="secondary" onClick={() => set((old) => reviewConsultation(old, request.id))}>
                {t('salesReview')}
              </button>
            )
          ) : request.closed ? (
            <small>{l('closed')}</small>
          ) : (
            <button
              className="secondary"
              onClick={() =>
                set((old) => ({
                  ...old,
                  inquiries: {
                    ...old.inquiries,
                    [state.market]: old.inquiries?.[state.market]?.map((item) =>
                      item.id === request.id ? { ...item, closed: true } : item,
                    ),
                  },
                }))
              }
            >
              {l('close')}
            </button>
          )}
        </div>
      ))}
    </>
  );
}
export function BusinessStore({ path }: { path: string }) {
  const [, section = '', id = '', scope = ''] = path.split('/');
  const item = hardware.find((item) => item === id);
  function content() {
    if (section === 'learn') return <LessonList />;
    if (section === 'plan' || section === 'consult') {
      const key = planBusiness(id);
      return key ? <Planner template={key} /> : <ChooseBusiness />;
    }
    if (section === 'wash' || section === 'ev') return <Planner template={section} />;
    if (section === 'settings' && isUnit(id)) return <Settings id={id} />;
    if (['branch', 'create', 'link'].includes(section)) return <Setup mode={section} initial={id} scope={scope} />;
    if (isBusiness(section)) return <ModuleDetails id={section} />;
    if (section === 'manage') return <Switcher />;
    if (section === 'agent-inbox') return <Requests inbox />;
    if (section === 'requests') return <Requests />;
    if (section === 'order' || section === 'equipment')
      return item ? <EquipmentDetail id={item} /> : <Catalog equipment />;
    return <Catalog />;
  }
  return <div className="shop">{content()}</div>;
}
