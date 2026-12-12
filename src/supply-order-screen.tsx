import { useRef, useState } from 'react';
import { CheckCircle2, ChevronRight, Clock, MapPin, Minus, Phone, Plus, Truck } from 'lucide-react';
import { asset } from './assets';
import { useApp } from './context';
import { formatMoney, kinds } from './data';
import { DeliveryAddressPicker } from './delivery-address-screen';
import { displayDay, locale, translate } from './i18n';
import { currencyForMarket, markets } from './markets';
import type { Currency, Order, OrderLine, Supply } from './models';
import { demoService } from './service';
import {
  canEditSupplyDelivery, changeSupplyDelivery, googleMapsPin, normalizeDeliveryPhone, quoteSupplyDelivery,
  snapshotSupplyLine, supplyLinePrice, supplyOrderStages, supplyOrderSubtotal, supplyPaymentProviders, supplyPrice,
} from './supply-orders';
import { Badge, DataList, Empty, Field, FilterBar, IconTile, LinkButton, Notice, ProductArt, Section, ShoppingCart } from './ui';
import './supply-orders.css';

function useSupplyCurrency() {
  const { state, set } = useApp();
  const currency = currencyForMarket(state.market, state.supplyCurrency ?? state.currency);
  return { currency, setCurrency: (value: Currency) => set(old => old.market === state.market
    ? { ...old, supplyCurrency: currencyForMarket(old.market, value) } : old) };
}

function SupplyCurrencyPicker() {
  const { state, t } = useApp();
  const { currency, setCurrency } = useSupplyCurrency();
  const options: readonly Currency[] = markets[state.market].currencies;
  return <div className="currency" role="group" aria-label={t('currency')}>
    {options.length === 1 ? <span className="currency-single">{currency}</span> : options.map(value =>
      <button type="button" key={value} aria-pressed={currency === value} className={currency === value ? 'selected' : ''}
        onClick={() => setCurrency(value)}>{value}</button>)}
  </div>;
}

function OrderRow({ order }: { order: Order }) {
  const { data, lang, state, t, go } = useApp();
  const currency = order.currency ?? (state.market === 'KH' ? 'USD' : state.currency);
  const total = supplyOrderSubtotal(order.lines, currency, data.supplies) + (order.deliveryFee ?? 0);
  return <button className="row card" onClick={() => go('order/' + order.id)}>
    <IconTile icon={order.status === 'delivered' ? CheckCircle2 : Truck} color={order.status === 'delivered' ? 'mint' : 'blue'}/>
    <span className="row-content"><strong>{order.id}</strong><small>{displayDay(lang, order.day, true)}</small></span>
    <span className="row-right"><strong>{formatMoney(total, currency)}</strong><Badge code={order.status}/></span>
    <ChevronRight size={15} aria-label={t('orderDetails')}/>
  </button>;
}

function SupplyCartButton({ compact = false }: { compact?: boolean }) {
  const { state, t, go } = useApp();
  const count = Object.values(state.cart).reduce((sum, quantity) => sum + quantity, 0);
  const label = t('cart') + ' · ' + count;
  return <button type="button" className={compact ? 'icon-button cart-button' : 'secondary supply-cart-button'}
    onClick={() => go('cart')} aria-label={label}>
    <ShoppingCart size={compact ? 21 : 18}/>
    {!compact && t('cart')}
    {(count > 0 || !compact) && <b aria-hidden="true">{count}</b>}
  </button>;
}

export function SupplyCatalog({ history = false }: { history?: boolean }) {
  const { data, state, t, lang, go } = useApp();
  const { currency } = useSupplyCurrency();
  const [tab, setTab] = useState(history ? 'historyOrders' : 'shop');
  const [kind, setKind] = useState('all');
  const items = data.supplies.filter(supply => kind === 'all' || supply.kinds.includes(kind as Supply['kinds'][number]));
  return <>
    <div className="toolbar"><FilterBar value={tab} onChange={setTab} options={['shop', 'historyOrders'].map(value => ({ value, label: t(value) }))}/>
      <SupplyCartButton compact/>
    </div>
    {tab === 'historyOrders' ? data.orders.length ?
      <div className="stack compact">{data.orders.map(order => <OrderRow order={order} key={order.id}/>)}</div> : <Empty/> : <>
      <div className="toolbar supply-toolbar">
        <select className="full" value={kind} aria-label={t('typeFilter')} onChange={event => setKind(event.target.value)}>
          <option value="all">{t('allTypes')}</option>{kinds.map(kind => <option key={kind} value={kind}>{t(kind)}</option>)}
        </select>
        <SupplyCurrencyPicker/>
      </div>
      <div className="supply-grid">{items.map(item => {
        const price = supplyPrice(item, currency);
        return <button className="card supply" key={item.id} onClick={() => go('supply/' + item.id)}>
          <ProductArt alt={translate(lang, item.name)} art={item.art}/>
          <div><strong>{translate(lang, item.name)}</strong><small>{item.kinds.slice(0, 2).map(t).join(' · ')}</small>
            <span>{price === undefined ? t('unavailable') : formatMoney(price, currency)}<ChevronRight size={15}/></span></div>
        </button>;
      })}</div>
    </>}
  </>;
}

function Quantity({ value, setValue }: { value: number; setValue: (value: number) => void }) {
  const { t } = useApp();
  return <div className="quantity-control">
    <button type="button" disabled={value <= 1} aria-label={t('remove') + ' 1'} onClick={() => setValue(value - 1)}><Minus size={16}/></button>
    <b>{value}</b><button type="button" disabled={value >= 99} aria-label={t('add') + ' 1'} onClick={() => setValue(value + 1)}><Plus size={16}/></button>
  </div>;
}

export function SupplyDetail({ id }: { id: string }) {
  const { data, lang, t, set, toast } = useApp();
  const { currency } = useSupplyCurrency();
  const [quantity, setQuantity] = useState(1);
  const item = data.supplies.find(supply => supply.id === id);
  if (!item) return <Empty/>;
  const unit = supplyPrice(item, currency);
  const price = unit === undefined ? t('unavailable') : formatMoney(unit, currency);
  return <>
    <div className="card supply-hero pad"><ProductArt art={item.art} alt={translate(lang, item.name)}/>
      <div><h2>{translate(lang, item.name)}</h2><p>{translate(lang, item.description)}</p><strong>{price}</strong></div></div>
    <div className="card pad stack"><SupplyCurrencyPicker/>
      <DataList entries={[[t('compatible'), item.kinds.map(t).join(' · ')], [t('unitPrice'), price]]}/>
      <div className="toolbar"><span>{t('quantity')}</span><Quantity value={quantity} setValue={setQuantity}/></div>
    </div>
    <div className="split-actions">
      <button className="primary" disabled={unit === undefined} onClick={() => {
        set(old => ({ ...old, cart: { ...old.cart, [id]: Math.min(99, (old.cart[id] ?? 0) + quantity) } }));
        toast(t('added'));
      }}>{t('add')}</button>
      <SupplyCartButton/>
    </div>
  </>;
}

export function Cart() {
  const { data, state, set, t, lang, toast, go, today } = useApp();
  const { currency } = useSupplyCurrency();
  const [addressId, setAddressId] = useState(state.deliveryAddresses[0]?.id ?? '');
  const defaultPhone = normalizeDeliveryPhone(state.ownerPhone);
  const [phoneMode, setPhoneMode] = useState(defaultPhone ? 'default' : 'other');
  const [newPhone, setNewPhone] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const submitted = useRef(false);
  const lines = Object.entries(state.cart).filter(([, quantity]) => Number.isInteger(quantity) && quantity > 0);
  const snapshots = lines.flatMap(([id, quantity]) => {
    const item = data.supplies.find(item => item.id === id);
    const line = item && snapshotSupplyLine(item, quantity, currency);
    return line ? [line] : [];
  });
  const address = state.deliveryAddresses.find(item => item.id === addressId);
  const priced = snapshots.length === lines.length;
  const delivery = address && priced ? quoteSupplyDelivery(snapshots, address.pin, state.market, currency) : undefined;
  const subtotal = supplyOrderSubtotal(snapshots, currency, data.supplies);
  const phone = phoneMode === 'default' ? defaultPhone : normalizeDeliveryPhone(newPhone);

  function checkout() {
    if (submitted.current) return;
    const validation = !address ? 'selectDeliveryAddress' : !phone ? 'deliveryPhoneInvalid' :
      !priced || delivery === undefined ? 'deliveryQuoteUnavailable' : '';
    if (validation || !address || !phone || delivery === undefined) { setError(validation); return; }
    submitted.current = true;
    const order: Order = {
      id: demoService.makeId('ORD'), day: today, market: state.market, status: 'awaitingPayment',
      address: address.address, deliveryAddress: { ...address, pin: { ...address.pin } }, phone, currency,
      deliveryFee: delivery, lines: snapshots, events: [{ status: 'awaitingPayment', at: new Date().toISOString() }],
    };
    set(old => old.market !== state.market ? old : {
      ...old, cart: {}, orders: [order, ...old.orders],
      ownerPhone: phoneMode === 'other' && remember ? phone : old.ownerPhone,
      alerts: old.preferences.noticeOrder ? [{
        id: demoService.makeId('A'), category: 'orders', code: 'awaitingPayment', day: today, destination: 'order/' + order.id,
      }, ...old.alerts] : old.alerts,
    });
    toast(t('orderPlaced'));
    go('order-payment/' + order.id);
  }

  if (!lines.length) return <Empty message={t('emptyCart')} action={<LinkButton label={t('shop')} to="supplies"/>}/>;
  return <>
    <div className="toolbar"><SupplyCurrencyPicker/></div>
    <div className="card grouped">{lines.map(([id, quantity]) => {
      const item = data.supplies.find(supply => supply.id === id);
      const price = item && supplyPrice(item, currency);
      return <div key={id} className="row cart-row">
        {item && <ProductArt art={item.art} alt=""/>}
        <span className="row-content"><strong>{item ? translate(lang, item.name) : id}</strong>
          <small>{price === undefined ? t('unavailable') : formatMoney(price * quantity, currency)}</small>
          <button className="plain-link" onClick={() => set(old => ({
            ...old, cart: Object.fromEntries(Object.entries(old.cart).filter(([itemId]) => itemId !== id)),
          }))}>{t('remove')}</button></span>
        <Quantity value={quantity} setValue={quantity => set(old => ({ ...old, cart: { ...old.cart, [id]: quantity } }))}/>
      </div>;
    })}</div>
    <Section title={t('deliveryAddress')}><div className="card pad stack">
      <DeliveryAddressPicker value={addressId} onChange={id => { setAddressId(id); setError(''); }}/>
    </div></Section>
    <Section title={t('deliveryPhone')}><div className="card pad stack">
      {defaultPhone && <Field label={t('deliveryPhone')}>
        <select value={phoneMode} onChange={event => { setPhoneMode(event.target.value); setError(''); }}>
          <option value="default">{t('defaultPhone')} · {defaultPhone}</option>
          <option value="other">{t('otherDeliveryPhone')}</option>
        </select>
      </Field>}
      {phoneMode === 'other' && <>
        <Field label={t('phoneNumber')}><input type="tel" inputMode="tel" autoComplete="tel" maxLength={25} value={newPhone}
          onChange={event => { setNewPhone(event.target.value); setError(''); }}/></Field>
        <label className="delivery-check"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)}/>{t('saveDefaultPhone')}</label>
      </>}
    </div></Section>
    <div className="card pad stack supply-total">
      <DataList entries={[
        [t('supplySubtotal'), priced ? formatMoney(subtotal, currency) : t('unavailable')],
        [t('deliveryFee'), delivery === undefined ? t('deliveryFeePending') : formatMoney(delivery, currency)],
        [t('totalToPay'), delivery === undefined ? '—' : <strong>{formatMoney(subtotal + delivery, currency)}</strong>],
      ]}/>
      <p className="section-note">{t('deliveryQuoteHint')}</p>
      {error && <Notice tone="danger">{t(error)}</Notice>}
      <button type="button" className="primary" onClick={checkout}>{t('placeSupplyOrder')}</button>
    </div>
  </>;
}

export function OrderPayment({ id }: { id: string }) {
  const { data, state, t } = useApp();
  const order = data.orders.find(item => item.id === id);
  if (!order || order.status !== 'awaitingPayment' || !order.currency) return <Empty/>;
  const currency = order.currency;
  const provider = supplyPaymentProviders[order.market ?? state.market];
  const total = supplyOrderSubtotal(order.lines, currency, data.supplies) + (order.deliveryFee ?? 0);
  return <div className="card pad center order-payment">
    <Badge code={order.status}/>
    <h2>{provider.title}</h2>
    <strong className="order-payment-total">{formatMoney(total, currency)}</strong><small>{order.id} · {currency}</small>
    <img className="qr-image" src={asset('/media/qr/' + provider.qr + '.png')} alt={provider.title + ' ' + t('demoQrImage')}/>
    <Notice tone="info">{t('demoSupplyPayment')}</Notice>
    <LinkButton to={'order/' + id} label={t('orderDetails')}/>
  </div>;
}

export function OrderDetail({ id }: { id: string }) {
  const { data, lang, state, t, set, toast } = useApp();
  const order = data.orders.find(item => item.id === id);
  const [editing, setEditing] = useState(false);
  const [addressId, setAddressId] = useState(order?.deliveryAddress?.id ?? '');
  if (!order) return <Empty/>;
  const currency = order.currency ?? (state.market === 'KH' ? 'USD' : state.currency);
  const subtotal = supplyOrderSubtotal(order.lines, currency, data.supplies);
  const selected = state.deliveryAddresses.find(item => item.id === addressId);
  const canEdit = canEditSupplyDelivery(order) && state.orders.some(item => item.id === id);
  const quote = selected && quoteSupplyDelivery(order.lines, selected.pin, order.market ?? state.market, currency);
  const proof = order.status === 'delivered' ? safeProofUrl(order.deliveryProof) : undefined;
  return <>
    <div className="card pad stack compact order-summary-head">
      <div className="toolbar"><strong>{order.id}</strong><Badge code={order.status}/></div>
      <small>{displayDay(lang, order.day, true)} · {currency}</small>
      {order.status === 'awaitingPayment' && <LinkButton to={'order-payment/' + id} label={t('payOrderQr')}/>}
    </div>
    <Section title={t('deliveryAddress')} action={canEdit && !editing &&
      <button className="text-button" onClick={() => setEditing(true)}>{t('editDeliveryAddress')}</button>}>
      <div className="card pad stack compact">
        {editing && canEdit ? <>
          <DeliveryAddressPicker value={addressId} onChange={setAddressId}/>
          {quote !== undefined && <p className="section-note">{t('deliveryFee')} · {formatMoney(quote, currency)}</p>}
          <div className="order-inline-actions">
            <button className="secondary" type="button" onClick={() => setEditing(false)}>{t('cancel')}</button>
            <button className="primary" type="button" disabled={!selected || quote === undefined} onClick={() => {
              if (!selected) return;
              set(old => old.market === state.market ? { ...old, orders: old.orders.map(item =>
                item.id === id ? changeSupplyDelivery(item, selected, state.market) : item) } : old);
              setEditing(false);
              toast(t('saved'));
            }}>{t('saveDeliveryAddress')}</button>
          </div>
        </> : <>
          {order.deliveryAddress?.name && <strong>{order.deliveryAddress.name}</strong>}
          <span>{order.address}</span>
          {order.deliveryAddress && <a className="plain-link" href={googleMapsPin(order.deliveryAddress.pin)} target="_blank" rel="noreferrer">
            <MapPin size={15}/>{t('openGoogleMaps')}</a>}
        </>}
        {order.phone && <small className="order-phone"><Phone size={15}/>{order.phone}</small>}
      </div>
    </Section>
    <Section title={t('orderItems')}>
      <ul className="card pad order-products">
        {order.lines.map(line => <OrderProduct key={line.id} line={line} currency={currency}/>)}
      </ul>
      <div className="card pad supply-total">
        <DataList entries={[
          [t('supplySubtotal'), formatMoney(subtotal, currency)],
          [t('deliveryFee'), order.deliveryFee === undefined ? t('unavailable') : formatMoney(order.deliveryFee, currency)],
          [t('totalToPay'), <strong>{formatMoney(subtotal + (order.deliveryFee ?? 0), currency)}</strong>],
        ]}/>
      </div>
    </Section>
    <Section title={t('timeline')}>
      <OrderTimeline order={order}/>
    </Section>
    {proof && <Section title={t('deliveryProof')}>
      <div className="card pad"><a href={proof} target="_blank" rel="noreferrer"><img className="order-proof" src={proof} alt={t('deliveryProof')}/></a></div>
    </Section>}
  </>;
}

function OrderProduct({ line, currency }: { line: OrderLine; currency: Currency }) {
  const { data, lang, t } = useApp();
  const supply = data.supplies.find(item => item.id === line.id);
  const name = translate(lang, line.name ?? supply?.name ?? [line.id, line.id]);
  const art = line.art ?? supply?.art;
  const price = supplyLinePrice(line, currency, data.supplies);
  return <li>
    {art !== undefined && <ProductArt art={art} alt="" className="order-thumb"/>}
    <div><strong>{name}</strong><small>{line.quantity} × {price === undefined ? t('unavailable') : formatMoney(price, currency)}</small></div>
    {price !== undefined && <strong>{formatMoney(price * line.quantity, currency)}</strong>}
  </li>;
}

function OrderTimeline({ order }: { order: Order }) {
  const { lang, t } = useApp();
  const current = supplyOrderStages.indexOf(order.status);
  const formatter = new Intl.DateTimeFormat(locale(lang), {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Phnom_Penh',
  });
  return <ol className="card pad order-timeline">
    {supplyOrderStages.map((stage, index) => {
      const timestamp = order.events?.find(item => item.status === stage)?.at;
      const timed = timestamp && Number.isFinite(Date.parse(timestamp));
      return <li key={stage} className={index <= current ? 'is-complete' : ''} aria-current={index === current ? 'step' : undefined}>
        {index <= current ? <CheckCircle2 size={18} aria-hidden="true"/> : <Clock size={18} aria-hidden="true"/>}
        <div><strong>{t(stage)}</strong>{timed
          ? <time dateTime={timestamp}>{formatter.format(new Date(timestamp))}</time>
          : index <= current && <small>{t('orderTimeNotRecorded')}</small>}</div>
      </li>;
    })}
  </ol>;
}

function safeProofUrl(url?: string) {
  if (url?.startsWith('/media/')) return asset(url);
  return url && URL.parse(url)?.protocol === 'https:' ? url : undefined;
}
