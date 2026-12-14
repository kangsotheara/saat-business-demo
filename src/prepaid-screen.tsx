import { useEffect, useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowDownLeft, ArrowUpRight, Check, Clock3, Plus, QrCode, ReceiptText, WalletCards } from 'lucide-react';
import { useApp } from './context';
import { formatMoney } from './data';
import { displaySync } from './i18n';
import {
  balanceOf,
  currency,
  demoPayload,
  expires,
  parseAmount,
  post,
  prepaidFor,
  presets,
  provider,
  type Charge,
} from './prepaid';
import './prepaid.css';

export function PrepaidCard({ compact = false }: { compact?: boolean }) {
  const { state, t, go } = useApp();
  const book = prepaidFor(state);
  const code = currency(book.market);
  const amount = formatMoney(balanceOf(book), code);
  const pending = book.pending && expires(book.pending) > Date.now();
  const content = (
    <>
      <div className="pp-head">
        <WalletCards size={19} />
        {t('prepaid')}
        <span>{code}</span>
      </div>
      <div className="pp-sum">
        <strong>{amount}</strong>
        {compact && (
          <span>
            {pending ? <QrCode size={16} /> : <Plus size={16} />}
            {t(pending ? 'feeResume' : 'topUp')}
          </span>
        )}
      </div>
      {!compact && <p>{t('feeUse')}</p>}
    </>
  );
  return compact ? (
    <button className="pp-card pp-mini" onClick={() => go('prepaid')}>
      {content}
    </button>
  ) : (
    <div className="pp-card">{content}</div>
  );
}

function Amount({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const { state, t } = useApp();
  return (
    <label className="pp-amount">
      {t('amount')}
      <span>
        <b>{currency(state.market)}</b>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          maxLength={15}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
        />
      </span>
    </label>
  );
}

function FeeTest() {
  const { state, set, t, toast } = useApp();
  const [kind, choose] = useState<Charge>('transactionFee');
  const [raw, input] = useState('');
  const [error, fail] = useState('');
  const book = prepaidFor(state);
  function submit(e: FormEvent) {
    e.preventDefault();
    const amount = parseAmount(raw);
    if (!amount) return fail('feeValue');
    if (amount > balanceOf(book)) return fail('feeLow');
    const action = {
      type: kind,
      amount,
      id: 'FEE-' + crypto.randomUUID().slice(0, 12).toUpperCase(),
      at: Date.now(),
    };
    set((old) => post(old, book, action));
    input('');
    fail('');
    toast(t('feeCharged'));
  }
  return (
    <details className="card pp-test">
      <summary>{t('feeTry')}</summary>
      <form onSubmit={submit} onChange={() => fail('')}>
        <div className="pp-types">
          {(['transactionFee', 'subscriptionFee'] as const).map((v) => (
            <label key={v}>
              <input type="radio" name="fee" checked={kind === v} onChange={() => choose(v)} />
              {t(v)}
            </label>
          ))}
        </div>
        <Amount value={raw} onChange={input} />
        {error && <p role="alert">{t(error)}</p>}
        <button className="secondary full">{t('feeCharge')}</button>
      </form>
    </details>
  );
}

function History() {
  const { state, t, lang } = useApp();
  const { entries, market } = prepaidFor(state);
  const [limit, more] = useState(6);
  return (
    <section className="pp-history">
      <h2>{t('history')}</h2>
      {entries.length === 0 ? (
        <div className="card pp-empty">
          <ReceiptText size={20} />
          {t('feeEmpty')}
        </div>
      ) : (
        <div className="card grouped">
          {entries.slice(0, limit).map((row) => {
            const credit = row.kind === 'topUp';
            return (
              <details key={row.id}>
                <summary className={credit ? 'pp-in' : ''}>
                  <i>{credit ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}</i>
                  <span>
                    <strong>{t(row.kind)}</strong>
                    <small>{displaySync(lang, new Date(row.at).toISOString(), false, true)}</small>
                  </span>
                  <b>
                    {credit ? '+' : '−'}
                    {formatMoney(row.amount, currency(market))}
                  </b>
                </summary>
                <p>
                  {credit ? provider(market) + ' · ' : ''}SAAT · {t('paymentId')} <strong>{row.id}</strong>
                </p>
              </details>
            );
          })}
          {limit < entries.length && (
            <button className="text-button full" onClick={() => more(entries.length)}>
              {t('seeAll')}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export default function PrepaidScreen() {
  const { state, t, set } = useApp();
  const book = prepaidFor(state);
  const { pending, market } = book;
  const code = currency(market),
    network = provider(market);
  const [raw, input] = useState('');
  const [invalid, fail] = useState(false);
  const [time, tick] = useState(Date.now);
  const [receipt, show] = useState('');
  const completed = book.entries.find((x) => x.id === receipt && x.kind === 'topUp');
  const seconds = pending ? Math.max(0, Math.ceil((expires(pending) - time) / 1000)) : 0;
  useEffect(() => {
    if (!pending || !seconds) return;
    const timer = window.setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pending?.id, seconds > 0]);
  function start(e: FormEvent) {
    e.preventDefault();
    const amount = parseAmount(raw);
    if (!amount || !Number.isSafeInteger(balanceOf(book) + amount)) return fail(true);
    const action = {
      type: 'start' as const,
      at: Date.now(),
      amount,
      id: 'PP-' + crypto.randomUUID().slice(0, 12).toUpperCase(),
    };
    set((old) => post(old, book, action));
    tick(action.at);
    show('');
    fail(false);
  }
  function finish(type: 'confirm' | 'cancel') {
    if (!pending) return;
    const { id } = pending,
      at = Date.now();
    set((old) => post(old, book, { id, type, at }));
    tick(at);
    if (type === 'confirm' && at < expires(pending)) {
      input('');
      show(id);
    } else {
      input(String(pending.amount));
      show('');
    }
  }
  const edit = (s: string) => {
    input(s);
    fail(false);
    show('');
  };
  return (
    <div className="pp-page">
      <PrepaidCard />
      {completed && (
        <div className="pp-success" role="status">
          <Check size={18} />
          {t('feeAdded')} · +{formatMoney(completed.amount, code)}
        </div>
      )}
      {pending && seconds > 0 ? (
        <section className="card pp-pay">
          <div className="pp-provider">
            <strong>{network}</strong>
            <span>
              <Clock3 size={15} />
              {t('feeStatus')} · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </span>
          </div>
          <div className="pp-payee">
            {t('feePayee')} · <b>SAAT</b>
          </div>
          <strong className="pp-total">{formatMoney(pending.amount, code)}</strong>
          <QRCodeSVG
            value={demoPayload(market, pending)}
            title={network + ' · SAAT · ' + t('feeDemo')}
            size={216}
            marginSize={4}
            level="M"
            fgColor="#092b3d"
          />
          <small>
            {t('paymentId')} · {pending.id}
          </small>
          <p>{t('feeDemo')}</p>
          <button className="primary full" onClick={() => finish('confirm')}>
            {t('feeConfirm')}
          </button>
          <button className="text-button full" onClick={() => finish('cancel')}>
            {t('cancel')}
          </button>
        </section>
      ) : (
        <form className="card pp-form" onSubmit={start}>
          <div className="pp-provider">
            <h2>{t('topUp')}</h2>
            <span>
              <QrCode size={16} />
              {network}
            </span>
          </div>
          {pending && <p role="alert">{t('feeExpired')}</p>}
          <Amount value={raw} onChange={edit} />
          <div className="pp-presets">
            {presets[market].map((n) => (
              <button type="button" key={n} aria-pressed={parseAmount(raw) === n} onClick={() => edit(String(n))}>
                {formatMoney(n, code).split(' ')[0]}
              </button>
            ))}
          </div>
          {invalid && <p role="alert">{t('feeValue')}</p>}
          <div className="pp-label">
            <span>{t('feePayee')}</span>
            <b>SAAT</b>
          </div>
          <button type="submit" className="primary full">
            <QrCode size={19} />
            {t('feeGenerate')}
          </button>
          <small>{t('feeDemo')}</small>
        </form>
      )}
      <History />
      {!seconds && <FeeTest />}
    </div>
  );
}
