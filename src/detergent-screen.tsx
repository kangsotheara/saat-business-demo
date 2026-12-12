import { useState } from 'react';
import { ChartNoAxesColumnIncreasing, Droplet, Settings2 } from 'lucide-react';
import { useApp } from './context';
import { canManageMachine } from './machine-access';
import { dateRange, formatMoney, offsetDay } from './data';
import {
  defaultDetergentSettings, detergentChannels, detergentChannelSales, detergentTank, platformDetergentMenu,
  platformDetergentPrice, saveDetergentProduct, type DetergentChannel,
} from './detergent';
import { displayDay, locale, translate } from './i18n';
import type { Machine } from './models';
import { FilterBar, LinkButton, MachineName, Metric, Notice, ProductArt, Section } from './ui';
import { useVending } from './use-vending';
import { MenuEditor } from './vending-menu-editor';
import './detergent.css';

const tankLabels = {
  available: 'detergentLiquidDetected',
  empty: 'detergentTankEmpty',
  unknown: 'detergentNoReading',
} as const;

export function DetergentMachinePanel({ machine }: { machine: Machine }) {
  const { t } = useApp();
  const { activity } = useVending();
  const settings = activity.detergent?.[machine.id] ?? defaultDetergentSettings;
  return <Section title={t('detergentTanks')} action={<LinkButton label={t('menuSales')} to={'machine-menu-report/' + machine.id}/>}>
    <ul className="card pad detergent-channels">
      {detergentChannels.map(channel => {
        const reading = detergentTank(machine, channel);
        return <li key={channel}>
          <div className="detergent-channel-title">
            <strong>{t('channel')} {channel}</strong>
            <span className={'detergent-tank-state ' + reading}>{t(tankLabels[reading])}</span>
          </div>
          <DetergentItem machine={machine} channel={channel}/>
        </li>;
      })}
    </ul>
    {canManageMachine(machine) && <LinkButton label={t(settings.mode === 'platform' ? 'detergentViewPlatformMenu' : 'manageMenu')} to={'machine-settings/' + machine.id}/>}
  </Section>;
}

export function DetergentMenuSettings({ machine }: { machine: Machine }) {
  const { t, toast } = useApp();
  const { activity, update } = useVending();
  const [editing, setEditing] = useState<DetergentChannel>();
  const settings = activity.detergent?.[machine.id] ?? defaultDetergentSettings;
  return <Section title={t('manageMenu')}>
    <div className="card pad stack compact">
      <FilterBar value={settings.mode} options={[
        { value: 'platform', label: t('detergentPlatformMenu') },
        { value: 'custom', label: t('detergentCustomMenu') },
      ]} onChange={mode => {
        if (mode !== 'platform' && mode !== 'custom') return;
        setEditing(undefined);
        update(activity => {
          const current = activity.detergent?.[machine.id] ?? defaultDetergentSettings;
          return { ...activity, detergent: { ...activity.detergent, [machine.id]: { ...current, mode } } };
        });
      }}/>
      <p className="section-note">{t(settings.mode === 'platform' ? 'detergentPlatformLocked' : 'detergentCustomHint')}</p>
    </div>
    <ul className="card pad detergent-channels">
      {detergentChannels.map(channel => {
        const item = settings.custom[channel];
        return <li key={channel}>
          <div className="detergent-channel-title">
            <strong>{t('channel')} {channel}</strong>
            {settings.mode === 'custom' && editing !== channel && <button className="text-button" aria-label={t(item ? 'edit' : 'detergentSetMenu') + ' · ' + t('channel') + ' ' + channel} onClick={() => setEditing(channel)}>
              <Settings2 size={15} aria-hidden="true"/>{t(item ? 'edit' : 'detergentSetMenu')}
            </button>}
          </div>
          {editing === channel && settings.mode === 'custom' ?
            <MenuEditor key={channel} item={item && { ...item, id: channel }} machine={machine} priceUnit={t('unitDetergent')} onCancel={() => setEditing(undefined)} onSave={saved => {
              if (saved.price === null) return;
              const product = { name: saved.name, price: saved.price, image: saved.image };
              update(activity => {
                const current = activity.detergent?.[machine.id] ?? defaultDetergentSettings;
                const next = saveDetergentProduct(current, channel, product);
                return next === current ? activity : { ...activity, detergent: { ...activity.detergent, [machine.id]: next } };
              });
              setEditing(undefined);
              toast(t('detergentMenuSaved'));
            }}/>: <DetergentItem machine={machine} channel={channel}/>}
        </li>;
      })}
    </ul>
  </Section>;
}

function DetergentItem({ machine, channel }: { machine: Machine; channel: DetergentChannel }) {
  const { t, lang } = useApp();
  const { activity } = useVending();
  const settings = activity.detergent?.[machine.id] ?? defaultDetergentSettings;
  const platform = platformDetergentMenu[channel];
  const custom = settings.custom[channel];
  if (settings.mode === 'custom' && !custom) return <p className="section-note">{t('noMenuAssigned')}</p>;
  const displayName = settings.mode === 'platform' ? translate(lang, platform.name) : custom?.name;
  const price = settings.mode === 'platform' ? platformDetergentPrice(channel, machine.currency) : custom?.price;
  return <div className="menu-row detergent-item">
    {settings.mode === 'platform'
      ? <ProductArt art={platform.art} alt={displayName ?? ''} className={'menu-thumb detergent-art-' + channel}/>
      : custom?.image && <img className="menu-thumb" src={custom.image} alt=""/>}
    <div><strong>{displayName}</strong><small>{price === undefined ? '' : formatMoney(price, machine.currency) + ' / ' + t('unitDetergent')}</small></div>
  </div>;
}

export function DetergentReport({ machine }: { machine: Machine }) {
  const { data, t, lang, today } = useApp();
  const [period, setPeriod] = useState('week');
  const dates: [string, string] = period === 'last30' ? [offsetDay(today, -29), today] : dateRange(period, today);
  const { channels, unassigned } = detergentChannelSales(data.transactions, machine, dates);
  const litres = channels.reduce((sum, item) => sum + item.litres, unassigned.litres);
  const gross = channels.reduce((sum, item) => sum + item.gross, unassigned.gross);
  const displayLitres = (amount: number) => new Intl.NumberFormat(locale(lang), { maximumFractionDigits: 3 }).format(amount) + ' ' + t('unitDetergent');
  return <>
    <div className="card pad"><strong><MachineName machine={machine}/></strong>
      <p className="section-note">{machine.id} · {machine.currency} · {displayDay(lang, dates[0], true)} – {displayDay(lang, dates[1], true)}</p></div>
    <FilterBar value={period} onChange={setPeriod} options={['today', 'week', 'last30'].map(value => ({ value, label: t(value) }))}/>
    <div className="metric-grid machine-sales-metrics">
      <Metric icon={Droplet} value={displayLitres(litres)} label={t('detergentVolumeSold')} color="mint"/>
      <Metric icon={ChartNoAxesColumnIncreasing} value={formatMoney(gross, machine.currency)} label={t('gross')} color="blue"/>
    </div>
    <Section title={t('detergentChannelSales')}>
      <ul className="card pad detergent-channels">
        {channels.map(item => <li key={item.channel}>
          <div className="detergent-channel-title"><strong>{t('channel')} {item.channel}</strong><strong>{displayLitres(item.litres)}</strong></div>
          <strong>{formatMoney(item.gross, machine.currency)}</strong>
          {item.products.size > 0 && <ul className="detergent-product-sales">
            {[...item.products.entries()].sort((a, b) => b[1].gross - a[1].gross).map(([name, product]) => {
              const preset = platformDetergentMenu[item.channel].name;
              return <li key={name}><span>{name === preset[0] ? translate(lang, preset) : name || t('unidentifiedMenu')}</span>
                <small>{displayLitres(product.litres)} · {formatMoney(product.gross, machine.currency)}</small></li>;
            })}
          </ul>}
        </li>)}
      </ul>
      {(unassigned.litres > 0 || unassigned.gross > 0) && <Notice tone="info">{t('detergentUnassignedSales')} · {displayLitres(unassigned.litres)} · {formatMoney(unassigned.gross, machine.currency)}</Notice>}
      <p className="section-note">{t('vendingReportDemo')}</p>
    </Section>
  </>;
}
