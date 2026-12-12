import { useEffect, useRef, useState } from 'react';
import { useApp } from './context';
import { formatMoney } from './data';
import { demoService } from './service';
import type { Machine } from './models';
import type { LockerMenuItem } from './coffee-noodle';
import { Field, Notice } from './ui';
import { parseFixedValue } from './water';
import './coffee-noodle.css';

export function MenuEditor({ item, machine, defaultPrice, fallback, allowDiscount = false, priceUnit, onSave, onCancel }: {
  item?: LockerMenuItem; machine: Machine; defaultPrice?: number; fallback?: string; allowDiscount?: boolean; priceUnit?: string; onSave: (item: LockerMenuItem) => void; onCancel: () => void;
}) {
  const { t } = useApp();
  const places = machine.currency === 'USD' ? 2 : 0;
  const moneyField = (amount?: number | null) => amount == null ? '' : (amount / 10 ** places).toFixed(places);
  const [name, setName] = useState(item?.name ?? '');
  const [price, setPrice] = useState(moneyField(item?.price));
  const [discount, setDiscount] = useState(moneyField(item?.discountPrice));
  const [image, setImage] = useState(item?.image);
  const [cropping, setCropping] = useState(false);
  const [error, setError] = useState(false);
  return <form className="card pad stack compact" onSubmit={event => {
    event.preventDefault();
    if (cropping) return;
    const amount = parseFixedValue(price, places);
    const discountAmount = allowDiscount && discount.trim() ? parseFixedValue(discount, places) : undefined;
    if (!name.trim() || amount === null || amount < 1 || amount > 100000000 ||
        discountAmount === null || (discountAmount !== undefined && (discountAmount < 1 || discountAmount >= amount))) {
      setError(true); return;
    }
    onSave({ id: item?.id ?? demoService.makeId('MENU'), name, price: amount, discountPrice: discountAmount, image });
  }}>
    <Field label={t('menuItem')}><input required maxLength={60} value={name} onChange={event => setName(event.target.value)}/></Field>
    <Field label={t('menuPrice') + ' (' + machine.currency + (priceUnit ? ' / ' + priceUnit : '') + ')' }><input required inputMode={places ? 'decimal' : 'numeric'} value={price} onChange={event => setPrice(event.target.value)}/></Field>
    {defaultPrice !== undefined
      ? <button type="button" className="text-button" onClick={() => setPrice(moneyField(defaultPrice))}>{t('usePlatformPrice')} · {formatMoney(defaultPrice, machine.currency)}</button>
      : allowDiscount && <Field label={t('discountPrice') + ' (' + machine.currency + ')'}><input inputMode={places ? 'decimal' : 'numeric'} value={discount} onChange={event => setDiscount(event.target.value)}/></Field>}
    <SquarePhoto image={image} fallback={fallback} onChange={setImage} onCropping={setCropping}/>
    {error && <Notice>{t('invalidMenuPrices')}</Notice>}
    <div className="split-actions"><button type="button" className="secondary" onClick={onCancel}>{t('cancel')}</button><button type="submit" className="primary" disabled={cropping}>{t('save')}</button></div>
  </form>;
}

function SquarePhoto({ image, fallback, onChange, onCropping }: {
  image?: string; fallback?: string; onChange: (image?: string) => void; onCropping: (cropping: boolean) => void;
}) {
  const { t } = useApp();
  const [file, setFile] = useState<File>();
  const [decoded, setDecoded] = useState<HTMLImageElement>();
  const [crop, setCrop] = useState({ x: 50, y: 50, zoom: 100 });
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    setDecoded(undefined);
    if (!file) return;
    const url = URL.createObjectURL(file);
    const photo = new Image();
    photo.onload = () => setDecoded(photo);
    photo.onerror = () => { setFailed(true); setFile(undefined); onCropping(false); };
    photo.src = url;
    return () => {
      photo.onload = null;
      photo.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file, onCropping]);
  useEffect(() => {
    if (!decoded || !canvas.current) return;
    const context = canvas.current.getContext('2d');
    if (!context) return;
    const side = Math.min(decoded.naturalWidth, decoded.naturalHeight) * 100 / crop.zoom;
    const x = (decoded.naturalWidth - side) * crop.x / 100;
    const y = (decoded.naturalHeight - side) * crop.y / 100;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 320, 320);
    context.drawImage(decoded, x, y, side, side, 0, 0, 320, 320);
  }, [decoded, crop]);
  function closeCrop() {
    setFile(undefined);
    onCropping(false);
  }
  return <div className="stack compact">
    {(image || fallback) && !file && <div className="menu-row">
      <img className="menu-thumb" src={image ?? fallback} alt=""/>
      {image && <button className="text-button" type="button" onClick={() => onChange(undefined)}>{t('removeMenuPhoto')}</button>}
    </div>}
    <Field label={t('menuPhoto')}><input type="file" accept="image/*" onChange={event => {
      const selected = event.target.files?.[0];
      event.target.value = '';
      if (!selected) return;
      setFailed(false);
      if (!selected.type.startsWith('image/') || selected.size > 15 * 1024 * 1024) { setFailed(true); return; }
      setCrop({ x: 50, y: 50, zoom: 100 });
      onCropping(true);
      setFile(selected);
    }}/></Field>
    {file && <div className="photo-crop stack compact">
      <canvas hidden={!decoded} ref={canvas} width={320} height={320} role="img" aria-label={t('cropSquare')}/>
      {decoded ? <>
        {(['zoom', 'x', 'y'] as const).map(key => <Field key={key} label={t({ zoom: 'cropZoom', x: 'cropHorizontal', y: 'cropVertical' }[key])}>
          <input type="range" min={key === 'zoom' ? 100 : 0} max={key === 'zoom' ? 300 : 100}
            value={crop[key]} onChange={event => setCrop(old => ({ ...old, [key]: Number(event.target.value) }))}/>
        </Field>)}
        <div className="split-actions"><button className="secondary" type="button" onClick={closeCrop}>{t('cancel')}</button>
          <button className="secondary" type="button" onClick={() => {
            if (!canvas.current) return;
            onChange(canvas.current.toDataURL('image/jpeg', 0.82));
            closeCrop();
          }}>{t('cropSquare')}</button></div>
      </> : <small>{t('loading')}</small>}
    </div>}
    {failed && <Notice>{t('menuPhotoError')}</Notice>}
  </div>;
}
