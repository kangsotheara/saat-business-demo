import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { LocateFixed, MapPin, Minus, Plus } from 'lucide-react';
import { useApp } from './context';
import type { DeliveryAddress, MapPoint } from './models';
import { demoService } from './service';
import { googleMapsPin, parseDeliveryPin, supplyDepots, validMapPoint } from './supply-orders';
import { Empty, Field, Notice } from './ui';
import './supply-orders.css';

export function DeliveryAddressBook() {
  const { state, t } = useApp();
  const [editing, setEditing] = useState<DeliveryAddress | 'new'>();
  return <>
    {editing ? <AddressEditor key={editing === 'new' ? editing : editing.id} address={editing === 'new' ? undefined : editing}
      onSaved={() => setEditing(undefined)} onCancel={() => setEditing(undefined)}/>
      : <button type="button" className="primary full" onClick={() => setEditing('new')}><Plus size={17}/>{t('newDeliveryAddress')}</button>}
    {state.deliveryAddresses.length ? <ul className="card pad address-book-list">
      {state.deliveryAddresses.map(item => <li key={item.id}><div><strong>{item.name}</strong><small>{item.address}</small></div>
        <button type="button" className="text-button" aria-label={t('edit') + ' ' + item.name} onClick={() => setEditing(item)}>{t('edit')}</button></li>)}
    </ul> : !editing && <Empty message={t('noDeliveryAddresses')}/>}
  </>;
}

export function DeliveryAddressPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { state, t } = useApp();
  const [creating, setCreating] = useState(false);
  const addresses = state.deliveryAddresses;
  const selected = addresses.find(item => item.id === value);
  return <div className="stack compact">
    {addresses.length > 0 && <Field label={t('deliveryAddress')}>
      <select value={creating ? 'new' : value} onChange={event => {
        setCreating(event.target.value === 'new');
        if (event.target.value !== 'new') onChange(event.target.value);
      }}>
        <option value="">{t('selectDeliveryAddress')}</option>
        {addresses.map(item => <option key={item.id} value={item.id}>{item.name} · {item.address}</option>)}
        <option value="new">{t('newDeliveryAddress')}</option>
      </select>
    </Field>}
    {!creating && selected && <small>{selected.address}</small>}
    {(creating || !addresses.length) && <AddressEditor onSaved={id => {
      onChange(id);
      setCreating(false);
    }} onCancel={addresses.length ? () => setCreating(false) : undefined}/>}
  </div>;
}

function AddressEditor({ address, onSaved, onCancel }: { address?: DeliveryAddress; onSaved: (id: string) => void; onCancel?: () => void }) {
  const { state, set, t } = useApp();
  const [name, setName] = useState(address?.name ?? '');
  const [details, setDetails] = useState(address?.address ?? '');
  const [pin, setPin] = useState<MapPoint | undefined>(address?.pin);
  const [center, setCenter] = useState(address?.pin ?? supplyDepots[state.market]);
  const [pasted, setPasted] = useState('');
  const [error, setError] = useState(false);
  const [pinError, setPinError] = useState(false);
  const [locationError, setLocationError] = useState(false);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || details.trim().length < 6 || !pin || !validMapPoint(pin)) {
      setError(true);
      return;
    }
    const item = { id: address?.id ?? demoService.makeId('ADDR'), name: name.trim(), address: details.trim(), pin: { ...pin } };
    set(old => old.market !== state.market ? old : {
      ...old, deliveryAddresses: address ? old.deliveryAddresses.map(entry => entry.id === address.id ? item : entry)
        : [...old.deliveryAddresses, item],
    });
    onSaved(item.id);
  }

  return <form onSubmit={save} className="card pad stack delivery-address-editor">
    <Field label={t('deliveryAddressName')}><input required maxLength={50} value={name} onChange={event => setName(event.target.value)} placeholder={t('addressNameExample')}/></Field>
    <Field label={t('address')}><textarea required minLength={6} maxLength={200} value={details} onChange={event => setDetails(event.target.value)}/></Field>
    <DeliveryPinMap center={center} onMove={setCenter}/>
    <div className="order-inline-actions">
      <button type="button" className="secondary" onClick={() => { setPin(center); setError(false); }}><MapPin size={16}/>{t('useMapPin')}</button>
      <button type="button" className="secondary" onClick={() => {
        if (!navigator.geolocation) { setLocationError(true); return; }
        navigator.geolocation.getCurrentPosition(result => {
          setLocationError(false);
          setCenter({ lat: result.coords.latitude, lng: result.coords.longitude });
        }, () => setLocationError(true), { enableHighAccuracy: true, timeout: 10000 });
      }}><LocateFixed size={16}/>{t('myMapLocation')}</button>
    </div>
    {locationError && <Notice>{t('cannotReadLocation')}</Notice>}
    <a className="plain-link" href={googleMapsPin(center)} target="_blank" rel="noreferrer">{t('openGoogleMaps')}</a>
    <details>
      <summary>{t('pasteMapsLocation')}</summary>
      <div className="stack compact">
        <Field label={t('googleMapsCoordinates')}><input value={pasted} onChange={event => { setPasted(event.target.value); setPinError(false); }}/></Field>
        <button className="secondary" type="button" onClick={() => {
          const next = parseDeliveryPin(pasted);
          if (!next) { setPinError(true); return; }
          setPinError(false);
          setCenter(next);
          setPin(next);
          setError(false);
        }}>{t('useMapPin')}</button>
        {pinError && <Notice tone="danger">{t('deliveryPinInvalid')}</Notice>}
      </div>
    </details>
    <small className="section-note">{pin ? t('selectedDeliveryPin') + ' · ' + pin.lat.toFixed(6) + ', ' + pin.lng.toFixed(6) : t('deliveryPinHint')}</small>
    {error && <Notice tone="danger">{t('deliveryAddressInvalid')}</Notice>}
    <div className="order-inline-actions">
      {onCancel && <button type="button" className="secondary" onClick={onCancel}>{t('cancel')}</button>}
      <button type="submit" className="primary">{t('saveDeliveryAddress')}</button>
    </div>
  </form>;
}

type MapProps = { center: MapPoint; onMove: (center: MapPoint) => void };
const googleMapsKey = import.meta.env.VITE_GOOGLE_MAPS_KEY?.trim();

function DeliveryPinMap(props: MapProps) {
  const { t } = useApp();
  const [google, setGoogle] = useState(Boolean(googleMapsKey));
  return <div className="stack compact">
    {google ? <GooglePinMap {...props} onError={() => setGoogle(false)}/> : <StreetPinMap {...props}/>}
    {google && <button className="text-button" type="button" onClick={() => setGoogle(false)}>{t('alternateDeliveryMap')}</button>}
  </div>;
}

interface GoogleLatLng { lat(): number; lng(): number }
interface GoogleMap {
  getCenter(): GoogleLatLng | undefined;
  setCenter(center: MapPoint): void;
  addListener(event: 'idle' | 'click', listener: (event?: { latLng?: GoogleLatLng }) => void): { remove(): void };
}
type GoogleMapClass = new (element: HTMLElement, options: {
  center: MapPoint; zoom: number; mapTypeControl: boolean; streetViewControl: boolean; fullscreenControl: boolean;
}) => GoogleMap;
let googleLoader: Promise<GoogleMapClass> | undefined;

function loadGoogleMaps() {
  googleLoader ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const root = window as Window & {
      google?: { maps?: { Map?: GoogleMapClass } };
      __saatDeliveryMapsReady?: () => void;
    };
    root.__saatDeliveryMapsReady = () => {
      delete root.__saatDeliveryMapsReady;
      const constructor = root.google?.maps?.Map;
      if (constructor) resolve(constructor);
      else reject(new Error('Google Maps is unavailable'));
    };
    if (root.google?.maps?.Map) { root.__saatDeliveryMapsReady(); return; }
    script.async = true;
    script.src = 'https://maps.googleapis.com/maps/api/js?' + new URLSearchParams({
      key: googleMapsKey ?? '', loading: 'async', callback: '__saatDeliveryMapsReady',
    });
    script.onerror = () => { delete root.__saatDeliveryMapsReady; reject(new Error('Google Maps could not load')); };
    document.head.append(script);
  });
  return googleLoader;
}

function GooglePinMap({ center, onMove, onError }: MapProps & { onError: () => void }) {
  const { t } = useApp();
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<GoogleMap>(undefined);
  const current = useRef(center);
  const callbacks = useRef({ onMove, onError });
  callbacks.current = { onMove, onError };
  current.current = center;
  useEffect(() => {
    let active = true;
    const subscriptions: { remove(): void }[] = [];
    loadGoogleMaps().then(Map => {
      if (!active || !host.current) return;
      const instance = new Map(host.current, {
        center: current.current, zoom: 16, mapTypeControl: false, streetViewControl: false, fullscreenControl: false,
      });
      map.current = instance;
      subscriptions.push(instance.addListener('click', event => {
        if (!event?.latLng) return;
        const next = { lat: event.latLng.lat(), lng: event.latLng.lng() };
        instance.setCenter(next);
        callbacks.current.onMove(next);
      }), instance.addListener('idle', () => {
        const pin = instance.getCenter();
        if (pin && (Math.abs(pin.lat() - current.current.lat) > 0.000001 || Math.abs(pin.lng() - current.current.lng) > 0.000001)) {
          callbacks.current.onMove({ lat: pin.lat(), lng: pin.lng() });
        }
      }));
    }).catch(() => { if (active) callbacks.current.onError(); });
    return () => {
      active = false;
      subscriptions.forEach(item => item.remove());
      map.current = undefined;
    };
  }, []);
  useEffect(() => {
    const pin = map.current?.getCenter();
    if (pin && (Math.abs(pin.lat() - center.lat) > 0.000001 || Math.abs(pin.lng() - center.lng) > 0.000001)) map.current?.setCenter(center);
  }, [center]);
  return <div className="delivery-pin-map"><div className="delivery-google-map" ref={host} aria-label={t('chooseDeliveryPin')}/><MapReticle/></div>;
}

const tileSize = 256;
const tileSteps = [-1, 0, 1];
function project(point: MapPoint, z: number) {
  const scale = tileSize * 2 ** z;
  const r = Math.max(-85, Math.min(85, point.lat)) * Math.PI / 180;
  return { x: (point.lng + 180) / 360 * scale, y: (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * scale };
}

function unproject(x: number, y: number, z: number): MapPoint {
  const scale = tileSize * 2 ** z;
  return {
    lng: ((x % scale + scale) % scale) / scale * 360 - 180,
    lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * Math.max(0, Math.min(scale, y)) / scale))) * 180 / Math.PI,
  };
}

function StreetPinMap({ center, onMove }: MapProps) {
  const { t } = useApp();
  const [zoom, setZoom] = useState(15);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const start = useRef<{ x: number; y: number } | undefined>(undefined);
  const position = project(center, zoom);
  const tileX = Math.floor(position.x / tileSize);
  const tileY = Math.floor(position.y / tileSize);
  const edge = 2 ** zoom;
  function release(event: PointerEvent<HTMLDivElement>) {
    if (!start.current) return;
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;
    const box = event.currentTarget.getBoundingClientRect();
    const tapped = Math.hypot(dx, dy) < 5;
    onMove(unproject(position.x + (tapped ? event.clientX - box.left - box.width / 2 : -dx),
      position.y + (tapped ? event.clientY - box.top - box.height / 2 : -dy), zoom));
    start.current = undefined;
    setDrag({ x: 0, y: 0 });
  }
  return <div className="delivery-pin-map">
    <div className="delivery-tile-map" tabIndex={0} aria-label={t('chooseDeliveryPin')}
      onPointerDown={event => { start.current = { x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={event => {
        if (start.current) setDrag({ x: event.clientX - start.current.x, y: event.clientY - start.current.y });
      }}
      onPointerUp={release} onPointerCancel={() => { start.current = undefined; setDrag({ x: 0, y: 0 }); }}
      onKeyDown={event => {
        const delta = { ArrowLeft: [-50, 0], ArrowRight: [50, 0], ArrowUp: [0, -50], ArrowDown: [0, 50] }[event.key];
        if (delta) { event.preventDefault(); onMove(unproject(position.x + delta[0], position.y + delta[1], zoom)); }
      }}>
      {tileSteps.flatMap(dy => tileSteps.map(dx => {
        const x = tileX + dx, y = tileY + dy;
        if (y < 0 || y >= edge) return null;
        return <img alt="" draggable={false} key={zoom + '/' + x + '/' + y}
          src={'https://tile.openstreetmap.org/' + zoom + '/' + ((x % edge + edge) % edge) + '/' + y + '.png'}
          style={{ left: 'calc(50% + ' + (x * tileSize - position.x + drag.x) + 'px)', top: 'calc(50% + ' + (y * tileSize - position.y + drag.y) + 'px)' }}/>;
      }))}
    </div>
    <MapReticle/>
    <div className="delivery-map-zoom">
      <button type="button" className="icon-button" aria-label={t('mapZoomIn')} disabled={zoom >= 19} onClick={() => setZoom(zoom + 1)}><Plus size={16}/></button>
      <button type="button" className="icon-button" aria-label={t('mapZoomOut')} disabled={zoom <= 3} onClick={() => setZoom(zoom - 1)}><Minus size={16}/></button>
    </div>
    <a className="delivery-map-attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
  </div>;
}

function MapReticle() {
  return <MapPin className="delivery-map-reticle" size={30} aria-hidden="true"/>;
}
