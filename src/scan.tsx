import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Flashlight,
  Images,
  X,
  ScanLine,
  Check,
  Link2,
  MonitorSmartphone,
  WalletCards,
  Store,
  AlertCircle,
} from 'lucide-react';
import { useApp } from './context';
import { openEquipment } from './owner';
import { formatMoney } from './data';
import { currency } from './prepaid';
import { resolveScan, confirmScan } from './universal-qr';
import copy from './scan-strings.json';
import './scan.css';

type Key = keyof typeof copy;
type Reader = { detect: (input: CanvasImageSource) => Promise<{ rawValue: string }[]> };
const many = '\0multiple';
function detector() {
  const Native = (window as Window & { BarcodeDetector?: new (config: { formats: string[] }) => Reader })
    .BarcodeDetector;
  try {
    return Native ? new Native({ formats: ['qr_code'] }) : null;
  } catch {
    return null;
  }
}
async function decode(input: HTMLVideoElement | HTMLImageElement, reader: Reader | null) {
  if (reader)
    try {
      const values = await reader.detect(input);
      if (values.length > 1) return many;
      if (values.length) return values[0].rawValue;
      if (input instanceof HTMLVideoElement) return '';
    } catch {
      /* Fallback on browsers without QR support. */
    }
  const video = input instanceof HTMLVideoElement;
  const w = video ? input.videoWidth : input.naturalWidth,
    h = video ? input.videoHeight : input.naturalHeight;
  if (!w || !h) return '';
  const ratio = Math.min(1, (video ? 720 : 1700) / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * ratio));
  canvas.height = Math.max(1, Math.round(h * ratio));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(input, 0, 0, canvas.width, canvas.height);
  const { default: read } = await import('jsqr');
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const found = read(pixels.data, pixels.width, pixels.height, {
    inversionAttempts: video ? 'dontInvert' : 'attemptBoth',
  });
  if (found && !video) {
    const a = found.location;
    ctx.beginPath();
    for (const p of [a.topLeftCorner, a.topRightCorner, a.bottomRightCorner, a.bottomLeftCorner])
      ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fillStyle = 'white';
    ctx.fill();
    if (read(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)) return many;
  }
  return found?.data ?? '';
}
export function Scan() {
  const { lang, t, go, state, all, area, set } = useApp();
  const q = (key: Key) => copy[key][{ en: 0, km: 1, vi: 2, lo: 3 }[lang]];
  const [raw, select] = useState('');
  const [mode, change] = useState<'starting' | 'reading' | 'blocked' | 'photo' | 'review'>('starting');
  const [attempt, restart] = useState(0),
    [visible, show] = useState(!document.hidden);
  const [light, lit] = useState(false),
    [flash, enable] = useState(false);
  const [done, finish] = useState<Key | null>(null);
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null);
  const session = useRef(0);
  function reset() {
    finish(null);
    select('');
    change('starting');
    restart((n) => n + 1);
  }
  function review(value: string) {
    session.current++;
    select(value || many);
    change('review');
  }
  function close() {
    if (history.state?.previous) history.back();
    else go('home', { replace: true });
  }
  useEffect(() => {
    function onVisible() {
      show(!document.hidden);
    }
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      session.current++;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  const running = mode === 'starting' || mode === 'reading';
  useEffect(() => {
    if (!running || !visible) return;
    let active = true,
      timer = 0,
      media: MediaStream | undefined;
    const id = ++session.current;
    const valid = () => active && id === session.current;
    function stop() {
      active = false;
      clearTimeout(timer);
      media?.getTracks().forEach((track) => track.stop());
      if (media === stream.current) stream.current = null;
    }
    const reader = detector();
    async function tick() {
      if (!valid()) return;
      try {
        if (video.current && video.current.readyState >= 2) {
          const value = await decode(video.current, reader);
          if (value && valid()) {
            review(value);
            return;
          }
        }
      } catch {
        /* Discard transient camera frames. */
      }
      if (valid()) timer = window.setTimeout(tick, reader ? 115 : 245);
    }
    async function start() {
      lit(false);
      enable(false);
      try {
        media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
          audio: false,
        });
        if (!valid() || !video.current) {
          stop();
          return;
        }
        stream.current = media;
        video.current.srcObject = media;
        await video.current.play();
        if (!valid()) return;
        const track = media.getVideoTracks()[0];
        enable(!!(track.getCapabilities?.() as { torch?: boolean })?.torch);
        track.onended = () => {
          if (valid()) change('blocked');
        };
        change('reading');
        void tick();
      } catch {
        if (valid()) change('blocked');
        stop();
      }
    }
    void start();
    return stop;
  }, [attempt, visible, running]);
  async function torch() {
    try {
      await stream.current
        ?.getVideoTracks()[0]
        .applyConstraints({ advanced: [{ torch: !light } as MediaTrackConstraintSet] });
      lit(!light);
    } catch {
      enable(false);
      lit(false);
    }
  }
  async function upload(file?: File) {
    if (!file) return;
    const id = ++session.current;
    change('photo');
    const url = URL.createObjectURL(file);
    try {
      if (file.size > 25 * 1024 * 1024 || file.type === 'image/svg+xml') throw Error();
      const img = new Image();
      img.src = url;
      await img.decode();
      const result = await decode(img, detector());
      if (id === session.current) review(result);
    } catch {
      if (id === session.current) review(many);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const result = resolveScan(raw, state, all.machines);
  const kind = result.kind;
  const title = done ?? (raw === many ? 'noCode' : result.kind === 'error' ? result.reason : result.kind);
  const Icon = done
    ? Check
    : kind === 'error'
      ? AlertCircle
      : kind === 'connect'
        ? Link2
        : kind === 'pay' || kind === 'prepaid'
          ? WalletCards
          : kind === 'store'
            ? Store
            : MonitorSmartphone;
  const detail =
    result.kind === 'connect'
      ? result.ref + ' · ' + (state.ownerName || state.businessName)
      : result.kind === 'activate'
        ? result.code + ' · ' + (state.ownerName || state.businessName)
        : result.kind === 'pay'
          ? 'SAAT · ' + result.invoice.provider + ' · ' + result.invoice.ref
          : result.kind === 'machine'
            ? result.machine.name + ' · ' + result.machine.id
            : result.kind === 'prepaid'
              ? 'SAAT'
              : result.kind === 'store'
                ? 'SAAT Business'
                : '';
  function proceed() {
    switch (result.kind) {
      case 'activate':
        go('/store/link/' + result.code + '/' + area);
        break;
      case 'machine':
        openEquipment(state, result.machine, go);
        break;
      case 'prepaid':
        go('/prepaid/top-up');
        break;
      case 'store':
        go('/store');
        break;
      case 'connect':
      case 'pay': {
        const at = Date.now();
        set((old) => confirmScan(old, raw, state.salesOwnerId, state.market, at));
        finish(result.kind === 'pay' ? 'paymentDone' : 'connected');
        break;
      }
    }
  }
  const blocked = mode === 'blocked',
    reviewing = mode === 'review';
  return (
    <section className="uq" aria-label={q('scan')}>
      <video ref={video} playsInline muted autoPlay className={mode === 'reading' ? 'ready' : ''} />
      <div className="uq-top" inert={reviewing}>
        <button aria-label={t('back')} onClick={close}>
          <X />
        </button>
        <h1>{q('scan')}</h1>
      </div>
      <div className="uq-aim" inert={reviewing}>
        <div className="uq-frame">
          <i />
          <i />
          <i />
          <i />
          {mode === 'reading' ? (
            <div className="uq-beam" />
          ) : blocked ? (
            <>
              <Camera size={46} strokeWidth={1.5} />
              <strong>{q('blocked')}</strong>
              <button className="uq-enable" onClick={reset}>
                {q('camera')}
              </button>
            </>
          ) : (
            <ScanLine size={60} strokeWidth={1.35} />
          )}
        </div>
        <p aria-live="polite">{blocked ? q('enable') : mode === 'photo' ? t('loading') : q('aim')}</p>
      </div>
      <footer className="uq-bottom" inert={reviewing}>
        <p>{q('purposes')}</p>
        <div>
          {mode === 'reading' && flash && (
            <button aria-pressed={light} onClick={torch}>
              <Flashlight size={22} />
              {q('flash')}
            </button>
          )}
          <label>
            <Images size={22} />
            {q('photo')}
            <input
              type="file"
              accept="image/*"
              disabled={reviewing || mode === 'photo'}
              onChange={(e) => {
                void upload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </footer>
      {reviewing && (
        <div className="uq-layer" onClick={reset}>
          <div
            className="uq-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={q(title)}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') reset();
            }}
          >
            <span>
              <Icon size={30} />
            </span>
            <h2>{q(title)}</h2>
            {detail && <p>{detail}</p>}
            {result.kind === 'pay' && <b>{formatMoney(result.invoice.amount, result.invoice.currency)}</b>}
            {result.kind === 'prepaid' && <b>{formatMoney(result.amount, currency(state.market))}</b>}
            {kind !== 'error' && <small>{q('demo')}</small>}
            {!done && kind !== 'error' && (
              <button className="primary full" onClick={proceed}>
                {q(kind === 'pay' ? 'simulate' : kind === 'connect' ? 'confirm' : 'next')}
              </button>
            )}
            <button autoFocus className="secondary full" onClick={reset}>
              {q('again')}
            </button>
            {kind === 'error' && (
              <label className="uq-retry">
                {q('photo')}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    void upload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
