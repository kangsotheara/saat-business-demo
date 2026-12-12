import { useState, type FormEvent } from 'react';
import { useApp } from './context';
import { canManageMachine } from './machine-access';
import { formatMoney } from './data';
import { locale } from './i18n';
import { hasCambodiaBillAcceptor } from './markets';
import { vendingChannelNumbers, saveChannelProduct, setChannelStock, type VendingChannel, type ChannelInventory } from './channel-vending';
import type { Machine } from './models';
import { Field, LinkButton, Notice, Section } from './ui';
import { useVending } from './use-vending';
import { MenuEditor } from './vending-menu-editor';
import { parseFixedValue } from './water';
import './channel-vending.css';

type ChannelEditor = { channel: number; type: 'menu' | 'stock' };

export function ChannelVendingPanel({ machine }: { machine: Machine }) {
  const { t } = useApp();
  const { activity } = useVending();
  const channels = vendingChannelNumbers(machine);
  if (!channels.length) return <Notice>{t('vendingNoHardwareProfile')}</Notice>;
  const saved = activity.channelInventory?.[machine.id];
  return <Section title={t('vendingStockByChannel')} action={canManageMachine(machine) && <LinkButton label={t('manageMenu')} to={'machine-settings/' + machine.id}/>}>
    <ChannelHardware machine={machine}/>
    <ul className="vending-slots channel-inventory">
      {channels.map(channel => <li className="card pad stack compact" key={channel}>
        <ChannelTitle channel={channel} value={saved?.[channel]}/>
        <ChannelProduct value={saved?.[channel]} machine={machine}/>
      </li>)}
    </ul>
  </Section>;
}

export function ChannelVendingSettings({ machine }: { machine: Machine }) {
  const { t, toast } = useApp();
  const { activity, update } = useVending();
  const [editing, setEditing] = useState<ChannelEditor>();
  const channels = vendingChannelNumbers(machine);
  const saved = activity.channelInventory?.[machine.id];
  if (!channels.length) return <Notice>{t('vendingNoHardwareProfile')}</Notice>;

  function updateChannels(edit: (current: ChannelInventory) => ChannelInventory) {
    update(activity => {
      const current = activity.channelInventory?.[machine.id] ?? {};
      const next = edit(current);
      return next === current ? activity : {
        ...activity, channelInventory: { ...activity.channelInventory, [machine.id]: next },
      };
    });
  }

  return <Section title={t('manageMenu')}>
    <ChannelHardware machine={machine}/>
    <ul className="vending-slots channel-inventory">
      {channels.map(channel => {
        const value = saved?.[channel];
        const active = editing?.channel === channel ? editing.type : undefined;
        const channelLabel = t('channel') + ' ' + channel;
        return <li className={'card pad stack compact' + (active ? ' channel-editing' : '')} key={channel}>
          <ChannelTitle channel={channel} value={value}/>
          {active === 'menu' ? <>
            <MenuEditor item={value?.product} machine={machine} allowDiscount onCancel={() => setEditing(undefined)} onSave={product => {
              updateChannels(current => saveChannelProduct(machine, current, channel, product));
              setEditing(undefined);
              toast(t('vendingMenuSaved'));
            }}/>
            {value?.product && <button type="button" className="text-button" disabled={value.stock > 0} onClick={() => {
              updateChannels(current => saveChannelProduct(machine, current, channel, null));
              setEditing(undefined);
            }}>{t('vendingClearChannel')}</button>}
            {!!value?.stock && <small className="section-note">{t('vendingClearStockFirst')}</small>}
          </> : active === 'stock' ? <ChannelStockEditor stock={value?.stock ?? 0} onCancel={() => setEditing(undefined)} onSave={stock => {
            updateChannels(current => setChannelStock(machine, current, channel, stock));
            setEditing(undefined);
            toast(t('vendingStockSaved'));
          }}/> : <>
            <ChannelProduct value={value} machine={machine}/>
            <div className="vending-slot-actions">
              <button className="secondary" aria-label={t(value?.product ? 'edit' : 'addMenuItem') + ' · ' + channelLabel}
                onClick={() => setEditing({ channel, type: 'menu' })}>{t(value?.product ? 'edit' : 'addMenuItem')}</button>
              {value?.product && <button className="secondary" aria-label={t('vendingSetStock') + ' · ' + channelLabel}
                onClick={() => setEditing({ channel, type: 'stock' })}>{t('vendingSetStock')}</button>}
            </div>
          </>}
        </li>;
      })}
    </ul>
  </Section>;
}

function ChannelHardware({ machine }: { machine: Machine }) {
  const { t } = useApp();
  return <div className="card pad channel-hardware">
    <strong>{vendingChannelNumbers(machine).length} {t('vendingChannelCount')}</strong>
    <small>{t(hasCambodiaBillAcceptor(machine) ? 'miniBillAcceptor' : 'miniCashless')} · {machine.currency}</small>
  </div>;
}

function ChannelTitle({ channel, value }: { channel: number; value?: VendingChannel }) {
  const { t, lang } = useApp();
  return <div className="vending-slot-title">
    <strong>{t('channel')} {channel}</strong>
    <small className={value?.stock ? 'in-stock' : ''}>
      {new Intl.NumberFormat(locale(lang)).format(value?.stock ?? 0)} {t('vendingUnitsInStock')}
    </small>
  </div>;
}

function ChannelProduct({ value, machine }: { value?: VendingChannel; machine: Machine }) {
  const { t } = useApp();
  const product = value?.product;
  if (!product) return <small className="section-note">{t('noMenuAssigned')}</small>;
  return <div className="menu-row channel-product">
    {product.image && <img className="menu-thumb" src={product.image} alt=""/>}
    <div><strong>{product.name}</strong>
      <small>{product.price === null ? t('priceRequired') : formatMoney(product.price, machine.currency)}</small>
      {product.discountPrice !== undefined && <small>{t('discountPrice')} · {formatMoney(product.discountPrice, machine.currency)}</small>}
    </div>
  </div>;
}

function ChannelStockEditor({ stock, onSave, onCancel }: { stock: number; onSave: (stock: number) => void; onCancel: () => void }) {
  const { t } = useApp();
  const [value, setValue] = useState(String(stock));
  const [invalid, setInvalid] = useState(false);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const quantity = parseFixedValue(value, 0);
    if (quantity === null) { setInvalid(true); return; }
    onSave(quantity);
  }
  return <form className="stack compact" onSubmit={save}>
    <Field label={t('vendingStockCount')}><input required inputMode="numeric" value={value}
      onChange={event => { setValue(event.target.value); setInvalid(false); }}/></Field>
    {invalid && <Notice>{t('vendingInvalidStock')}</Notice>}
    <div className="split-actions">
      <button className="secondary" type="button" onClick={onCancel}>{t('cancel')}</button>
      <button className="primary" type="submit">{t('save')}</button>
    </div>
  </form>;
}
