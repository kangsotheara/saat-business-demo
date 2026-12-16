import { useEffect, useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { activePlans, renewal, saleFees, saleCharge, demoKhrPerDollar } from './fee-plans';
import type { Market } from './models';
import {
  Banknote,
  ChartNoAxesColumn,
  ChevronDown,
  RadioTower,
  CalendarDays,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Clock3,
  Plus,
  QrCode,
  ReceiptText,
  WalletCards,
} from 'lucide-react';
import { useApp } from './context';
import { formatMoney } from './data';
import { displayDay, displaySync } from './i18n';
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
  type Prepaid,
  type SaleCalculation,
} from './prepaid';
import './prepaid.css';

export function PrepaidCard({ compact = false }: { compact?: boolean }) {
  const { state, t, go } = useApp();
  const book = prepaidFor(state);
  const code = currency(book.market);
  const amount = formatMoney(balanceOf(book), code);
  const pending = book.pending && expires(book.pending) > Date.now();
  return (
    <div className={'pp-card' + (compact ? ' pp-mini' : '')}>
      <div className="pp-head">
        <WalletCards size={19} />
        {t('prepaid')}
        <span>{code}</span>
      </div>
      <div className="pp-sum">
        {compact ? (
          <button className="pp-open" onClick={() => go('prepaid')} aria-label={t('prepaid') + ' · ' + amount}>
            <strong>{amount}</strong>
          </button>
        ) : (
          <strong>{amount}</strong>
        )}
        <button className="pp-add" onClick={() => go('prepaid/top-up')}>
          {pending ? <QrCode size={16} /> : <Plus size={16} />}
          {t(pending ? 'feeResume' : 'topUp')}
        </button>
      </div>
      {!compact && <p>{t('feeUse')}</p>}
    </div>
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

function percent(bps: number, lang: string) {
  return new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(bps / 100) + '%';
}
function FeeMath({
  calculation,
  amount,
  market,
}: {
  calculation: SaleCalculation;
  amount: number;
  market: Market;
}) {
  const { t, lang } = useApp();
  const { rate, localGross, originalCurrency, gross, khrPerDollar } = calculation;
  const money = (n: number) => formatMoney(n, currency(market));
  return (
    <span className="pp-math">
      {rate.kind === 'fixed' ? (
        <>
          {t('feeFlat')} · 1 × {money(rate.amount)}
        </>
      ) : (
        <>
          {khrPerDollar && (
            <small>
              {formatMoney(gross, originalCurrency)} · $1 = {money(khrPerDollar)}
            </small>
          )}
          {money(localGross)} × {percent(rate.basisPoints, lang)}
        </>
      )}
      {' = '}
      <strong>{money(amount)}</strong>
    </span>
  );
}

function Billing() {
  const { state, t, lang, all, today, go, set, toast } = useApp();
  const book = prepaidFor(state),
    balance = balanceOf(book);
  const [log, select] = useState(false);
  const plans = activePlans(state, all.machines, today);
  const fees = saleFees(book, all.machines, all.transactions, today);
  const money = (n: number) => formatMoney(n, currency(book.market));
  const first = plans[0];
  const gap = first ? first.amount - balance : 0;
  function topUp(n: number) {
    go('prepaid/top-up' + (n > 0 ? '?amount=' + n : ''));
  }
  function deduction(action: ReturnType<typeof renewal> | ReturnType<typeof saleCharge>) {
    if (!action)
      return (
        <p className="pp-paid">
          <Check size={15} />
          {t('planPaid')}
        </p>
      );
    const short = action.amount - balance;
    return short > 0 ? (
      <button className="secondary full" onClick={() => topUp(short)}>
        {t('topUp')} · {money(short)}
      </button>
    ) : (
      <button
        className="secondary full"
        onClick={() => {
          const charge = { ...action, at: Date.now() };
          set((old) => post(old, book, charge));
          toast(t('feeCharged') + ' · ' + money(action.amount));
        }}
      >
        {t(action.type === 'transactionFee' ? 'feeCharge' : 'planRenew')} · {money(action.amount)}
      </button>
    );
  }
  return (
    <div className="pp-page">
      <PrepaidCard />
      <div className="segmented-tabs" role="group" aria-label={t('prepaid')}>
        {['feeService', 'feeHistory'].map((name, i) => (
          <button type="button" key={name} aria-pressed={log === !!i} onClick={() => select(!!i)}>
            {t(name)}
          </button>
        ))}
      </div>
      {log ? (
        <History />
      ) : (
        <>
          <section className="pp-section">
            <div className="pp-section-title">
              <h2>{t('mySubscriptions')}</h2>
              <small>{t('demoRates')}</small>
            </div>
            {plans.length === 0 ? (
              <div className="card pp-empty">{t('planEmpty')}</div>
            ) : (
              <div className="card pp-box">
                {plans.map((p) => {
                  const reports = p.key === 'reports';
                  return (
                    <details key={p.key}>
                      <summary>
                        <i className={reports ? 'pp-blue' : 'pp-purple'}>
                          {reports ? <ChartNoAxesColumn size={20} /> : <RadioTower size={20} />}
                        </i>
                        <div className="pp-lines">
                          <div>
                            <strong>{t(reports ? 'planReports' : 'planMonitor')}</strong>
                            <b>{money(p.amount)}</b>
                          </div>
                          <div>
                            <span>{p.scope}</span>
                            <em>{t(p.cycle === 'monthly' ? 'planMonthly' : 'planYearly')}</em>
                          </div>
                          <small>
                            <CalendarDays size={13} />
                            {t('planNext')} · {displayDay(lang, p.due, true)}
                          </small>
                        </div>
                        <ChevronDown size={15} />
                      </summary>
                      <div className="pp-expanded">
                        <strong>
                          {t(reports ? 'feeAccount' : 'machine')} · {p.scope}
                        </strong>
                        <p>{t('feeFixed')}</p>
                        {deduction(renewal(p, Date.now()))}
                      </div>
                    </details>
                  );
                })}
                {gap > 0 ? (
                  <button className="pp-short" onClick={() => topUp(gap)}>
                    <CalendarDays size={17} />
                    <span>{t('feeShort')}</span>
                    <strong>+{money(gap)}</strong>
                  </button>
                ) : (
                  <p className="pp-covered">
                    <Check size={17} />
                    {t('feeReady')}
                  </p>
                )}
              </div>
            )}
          </section>
          <section className="pp-section">
            <div className="pp-section-title">
              <h2>{t('feeSales')}</h2>
              <small>{t('demoRates')}</small>
            </div>
            <p className="pp-hint">{t('feeExplain')}</p>
            <div className="card pp-box">
              {fees.map((f) => {
                const charge = f.sample && saleCharge(book.market, f.sample, Date.now(), f.rate);
                return (
                  <details key={f.method}>
                    <summary>
                      <i className={f.method === 'cash' ? 'pp-green' : 'pp-blue'}>
                        {f.method === 'cash' ? <Banknote size={20} /> : <QrCode size={20} />}
                      </i>
                      <div className="pp-lines">
                        <div>
                          <strong>{t(f.method)}</strong>
                          <b>{money(f.estimate)}</b>
                        </div>
                        <div>
                          <span>
                            {f.rate.kind === 'fixed' ? (
                              <>
                                {t('feeFlat')} · {money(f.rate.amount)} {t('feeEach')}
                              </>
                            ) : (
                              <>
                                {percent(f.rate.basisPoints, lang)} {t('feeShare')}
                              </>
                            )}
                          </span>
                          <em>
                            {t('feePurchases')} · {f.count}
                          </em>
                        </div>
                      </div>
                      <ChevronDown size={15} />
                    </summary>
                    <div className="pp-expanded">
                      <p>
                        {f.rate.kind === 'fixed' ? (
                          <>
                            {f.count} × {money(f.rate.amount)} = {money(f.estimate)}
                          </>
                        ) : (
                          t('feeRound')
                        )}
                      </p>
                      {f.converted && (
                        <p>
                          {t('demoRates')} · $1 = {money(demoKhrPerDollar)}
                        </p>
                      )}
                      {f.sample && charge ? (
                        <>
                          <strong>
                            {t('feeSample')} · {f.sample.machineId}
                          </strong>
                          <p>
                            {f.sample.id} · {formatMoney(f.sample.gross, f.sample.currency)} ·{' '}
                            {f.sample.time.slice(0, 5)}
                          </p>
                          {charge.source.calculation && (
                            <FeeMath
                              market={book.market}
                              calculation={charge.source.calculation}
                              amount={charge.amount}
                            />
                          )}
                          {deduction(charge)}
                        </>
                      ) : (
                        <p>{t('noFeeSale')}</p>
                      )}
                    </div>
                  </details>
                );
              })}
              <div className="pp-estimate">
                <span>{t('feeEstimate')}</span>
                <strong>{money(fees[0].estimate + fees[1].estimate)}</strong>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Rail({ market }: { market: Market }) {
  return (
    <strong className={'pp-rail pp-rail-' + market} aria-label={provider(market)}>
      {market === 'KH' ? (
        'KHQR'
      ) : market === 'VN' ? (
        <>
          <span>Viet</span>QR
        </>
      ) : (
        <>
          Lao<span>QR</span>
        </>
      )}
    </strong>
  );
}

function PaymentSlip({ pending, market }: { pending: NonNullable<Prepaid['pending']>; market: Market }) {
  const { t } = useApp();
  const code = currency(market);
  const amount = formatMoney(pending.amount, code).split(' ')[0];
  const heading = (
    <div className="pp-merchant">
      <span>
        {t('feePayee')} · <b>SAAT</b>
      </span>
      <strong>
        {amount} <small>{code}</small>
      </strong>
    </div>
  );
  return (
    <div className={'pp-slip pp-slip-' + market}>
      <div className="pp-mast">
        <Rail market={market} />
      </div>
      {market === 'KH' && heading}
      <div className="pp-qr">
        <QRCodeSVG
          value={demoPayload(market, pending)}
          title={provider(market) + ' · SAAT · ' + t('feeDemo')}
          size={250}
          marginSize={4}
          level="H"
          fgColor={market === 'KH' ? '#090909' : '#102552'}
        />
        <span className="pp-seal" aria-hidden="true">
          {market === 'KH' ? '៛' : <Rail market={market} />}
        </span>
      </div>
      {market !== 'KH' && heading}
    </div>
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
            const source = row.source;
            const credit = row.kind === 'topUp';
            return (
              <details key={row.id}>
                <summary className={credit ? 'pp-in' : ''}>
                  <i>{credit ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}</i>
                  <span>
                    <strong>{t(row.kind)}</strong>
                    {source && (
                      <small>
                        {source.type === 'plan'
                          ? t(source.key === 'reports' ? 'planReports' : 'planMonitor')
                          : t(source.method) + ' · ' + source.machine}
                      </small>
                    )}
                    <small>{displaySync(lang, new Date(row.at).toISOString(), false, true)}</small>
                  </span>
                  <b>
                    {credit ? '+' : '−'}
                    {formatMoney(row.amount, currency(market))}
                  </b>
                </summary>
                <p>
                  {source?.type === 'plan' && (
                    <>
                      {source.scope} · {t(source.cycle === 'yearly' ? 'planYearly' : 'planMonthly')} ·{' '}
                      {displayDay(lang, source.due, true)}
                      <br />
                    </>
                  )}
                  {source?.type === 'sale' && (
                    <>
                      {source.calculation && (
                        <FeeMath market={market} calculation={source.calculation} amount={row.amount} />
                      )}
                      {t(source.method)} · {source.receipt}
                      <br />
                    </>
                  )}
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

export default function PrepaidScreen({ topUp, query }: { topUp: boolean; query: string }) {
  return topUp ? <TopUp query={query} /> : <Billing />;
}
function TopUp({ query }: { query: string }) {
  const { state, t, set, go, toast } = useApp();
  const book = prepaidFor(state);
  const { pending, market } = book;
  const code = currency(market);
  const [raw, input] = useState(() => String(parseAmount(new URLSearchParams(query).get('amount') ?? '') ?? ''));
  const [invalid, fail] = useState(false);
  const [time, tick] = useState(Date.now);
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
      toast(t('feeAdded') + ' · +' + formatMoney(pending.amount, code));
      if (window.history.state?.previous?.split('/').at(-1) === 'prepaid') window.history.back();
      else go('prepaid', { replace: true });
    } else {
      input(String(pending.amount));
    }
  }
  const edit = (s: string) => {
    input(s);
    fail(false);
  };
  return (
    <div className="pp-page">
      {pending && seconds > 0 ? (
        <section className="card pp-pay">
          <div className="pp-provider">
            <span>
              <Clock3 size={15} />
              {t('feeStatus')} · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </span>
          </div>
          <PaymentSlip market={market} pending={pending} />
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
            <Rail market={market} />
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
    </div>
  );
}
