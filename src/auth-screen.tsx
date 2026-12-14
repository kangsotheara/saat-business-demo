import { OtpInput } from './otp-input';
import { BrandLogo } from './brand';
import { useState, useRef, useEffect, type FormEvent } from 'react';
import {
  ChevronDown,
  Globe2,
  Eye,
  EyeOff,
  LockKeyhole,
  ArrowRight,
  X,
  ArrowLeft,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { DemoAuth, countryCodes, resendDelay, otpLifetime, otpLength, type Account } from './auth';
import { authWords } from './auth-copy';
import { languageForMarket, languages, languagesForMarket, markets } from './markets';
import { tr } from './i18n';
import type { Lang, Market } from './models';
import './auth.css';

type Step = 'login' | 'create' | 'recover' | 'verify' | 'reset';
type Policy = 'terms' | 'privacy';
const flags = { KH: '🇰🇭', VN: '🇻🇳', LA: '🇱🇦' };
export type Entry = { market: Market; lang: Lang; account?: Account };
export function AuthScreen({
  initial,
  onEnter,
}: {
  initial: Entry & { recover?: boolean };
  onEnter: (value: Entry) => void;
}) {
  const [auth] = useState(
    () =>
      new DemoAuth({
        getItem: (key) => localStorage.getItem(key),
        setItem: (key, v) => localStorage.setItem(key, v),
        removeItem: (key) => localStorage.removeItem(key),
      }),
  );
  const [market, setMarket] = useState(initial.market);
  const [lang, setLang] = useState(initial.lang);
  const w = authWords(lang);
  const [step, setStep] = useState<Step>(initial.recover ? 'recover' : 'login');
  const [source, setSource] = useState<'create' | 'recover'>('create');
  const [phone, setPhone] = useState(initial.account?.phone.replace('+' + countryCodes[market], '') ?? '');
  const [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false),
    [accepted, setAccepted] = useState(false);
  const [preview, setPreview] = useState<ReturnType<DemoAuth['resend']>>();
  const [otp, setOtp] = useState(''),
    [time, setTime] = useState(0);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    scroll = useRef<HTMLElement>(null);
  const [policy, setPolicy] = useState<Policy>('terms');
  const verifying = step === 'verify',
    reset = step === 'reset',
    login = step === 'login',
    creating = step === 'create';
  const remaining = preview ? Math.max(0, Math.ceil((preview.created + resendDelay - time) / 1000)) : 0;
  const expired = !!preview && time >= preview.created + otpLifetime;
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    scroll.current?.scrollTo(0, 0);
    if (!verifying) return;
    const timer = window.setInterval(() => setTime(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [step]);
  function to(next: Step) {
    if (next !== 'verify' && next !== 'reset') auth.cancel();
    setPassword('');
    setConfirm('');
    setVisible(false);
    setAccepted(false);
    setError('');
    setSuccess(false);
    setOtp('');
    setStep(next);
  }
  function showPolicy(p: Policy) {
    setPolicy(p);
    dialog.current?.showModal();
  }
  function resend() {
    try {
      setPreview(auth.resend());
      setTime(Date.now());
      setOtp('');
      setError('');
    } catch {
      setError('expired');
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || (verifying && (otp.length !== otpLength || expired || error === 'locked'))) return;
    setError('');
    setSuccess(false);
    setBusy(true);
    try {
      if ((creating || reset) && password !== confirm) throw Error('mismatch');
      if (step === 'login')
        onEnter({ account: await auth.signIn(market, phone, password, accepted), market, lang });
      else if (step === 'create' || step === 'recover') {
        const challenge = await auth.begin(step, market, phone, password, accepted);
        setSource(step);
        setPreview(challenge);
        setTime(Date.now());
        to('verify');
      } else if (step === 'verify') {
        const account = auth.verify(otp);
        if (account) onEnter({ account, market, lang });
        else to('reset');
      } else {
        await auth.setPassword(password);
        to('login');
        setSuccess(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'storage');
    } finally {
      setBusy(false);
    }
  }
  const passwordField = (second: boolean) => (
    <div className="access-field">
      <label htmlFor={second ? 'repeat' : 'pass'}>{w(second ? 'confirm' : reset ? 'newPass' : 'password')}</label>
      <div className="access-input">
        <LockKeyhole size={18} />
        <input
          id={second ? 'repeat' : 'pass'}
          name={second ? 'confirmation' : 'password'}
          type={visible ? 'text' : 'password'}
          autoComplete={login ? 'current-password' : 'new-password'}
          required
          maxLength={128}
          value={second ? confirm : password}
          onChange={(e) => (second ? setConfirm : setPassword)(e.target.value)}
        />
        {!second && (
          <button
            type="button"
            className="access-link"
            aria-label={w(visible ? 'hide' : 'show')}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        )}
      </div>
    </div>
  );
  return (
    <div className="app-stage">
      <div className="app-shell">
        <main ref={scroll} className="access">
          <div className="access-banner">
            <div className="access-wordmark">
              <BrandLogo className="access-logo" />
              <strong>SAAT <span>Business</span></strong>
            </div>
            <label className="access-lang">
              <Globe2 size={16} />
              {languages[lang]}
              <ChevronDown size={14} />
              <select
                aria-label={tr(lang, 'language')}
                value={lang}
                onChange={(e) => setLang(e.target.value as Lang)}
              >
                {languagesForMarket(market).map((l) => (
                  <option key={l} value={l}>
                    {languages[l]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <form
            method="post"
            onSubmit={submit}
            onChange={() => {
              setError('');
              setSuccess(false);
            }}
            key={step}
          >
            <fieldset disabled={busy}>
              <h1>{w(step)}</h1>
              {success && (
                <p className="access-ok" role="status">
                  {w('success')}
                </p>
              )}
              {!verifying && !reset && (
                <>
                  <div className="access-field">
                    <label htmlFor="market">{w('country')}</label>
                    <div className="access-input">
                      <span aria-hidden="true" className="access-flag">
                        {flags[market]}
                      </span>
                      <select
                        id="market"
                        value={market}
                        onChange={(e) => {
                          const m = e.target.value as Market;
                          setMarket(m);
                          setLang(languageForMarket(m, lang));
                          setPhone('');
                          setPassword('');
                          setConfirm('');
                          setAccepted(false);
                        }}
                      >
                        {Object.keys(flags).map((key) => (
                          <option key={key} value={key}>
                            {tr(lang, markets[key as Market].name)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={18} />
                    </div>
                  </div>
                  <div className="access-field">
                    <label htmlFor="phone">{w('phone')}</label>
                    <div className="access-input">
                      <b>+{countryCodes[market]}</b>
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel-national"
                        maxLength={25}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </>
              )}
              {(creating || login || reset) && passwordField(false)}
              {(creating || reset) && (
                <>
                  <small>{w('weak')}</small>
                  {passwordField(true)}
                </>
              )}
              {login && (
                <button type="button" className="access-link forgot" onClick={() => to('recover')}>
                  {w('recover')}
                </button>
              )}
              {(login || creating) && (
                <div className="access-consent">
                  <input
                    type="checkbox"
                    id="agree"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                    aria-labelledby="policies"
                    aria-required="true"
                  />
                  <div id="policies">
                    <label htmlFor="agree">{w('agree')} </label>
                    <button type="button" className="access-link" onClick={() => showPolicy('terms')}>
                      {w('terms')}
                    </button>{' '}
                    {w('and')}{' '}
                    <button type="button" className="access-link" onClick={() => showPolicy('privacy')}>
                      {w('privacy')}
                    </button>
                  </div>
                </div>
              )}
              {verifying && preview && (
                <>
                  <div className="access-recipient">
                    <b>{preview.phone}</b>
                    <button type="button" className="access-link" onClick={() => to(source)}>
                      {w('edit')}
                    </button>
                  </div>
                  <div className="access-field">
                    <label htmlFor="otp">{w('code')}</label>
                    <OtpInput
                      key={preview.created}
                      value={otp}
                      onChange={(digits) => {
                        setOtp(digits);
                        if (error === 'badCode') setError('');
                      }}
                      invalid={error === 'badCode'}
                      disabled={expired || error === 'locked'}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={expired || error === 'locked'}
                    className="access-code"
                    onClick={() => {
                      setOtp(preview.code);
                      setError('');
                    }}
                  >
                    {w('testCode')}
                    <b>{preview.code}</b>
                  </button>
                  <button type="button" className="access-link" disabled={remaining > 0} onClick={resend}>
                    {w('resend')}
                    {remaining > 0 ? ' (' + remaining + 's)' : ''}
                  </button>
                </>
              )}
              {(error || (verifying && expired)) && (
                <p id="auth-error" className="access-fail" role="alert">
                  {w(error || 'expired')}
                </p>
              )}
              <button
                className="primary full"
                type="submit"
                disabled={busy || (verifying && (otp.length !== otpLength || expired || error === 'locked'))}
              >
                {w(creating || step === 'recover' ? 'send' : step)}
                <ArrowRight size={18} />
              </button>
              {login ? (
                <>
                  <button type="button" className="secondary full" onClick={() => to('create')}>
                    {w('create')}
                  </button>
                  <button
                    type="button"
                    className="access-link access-demo"
                    onClick={() => onEnter({ lang, market })}
                  >
                    <Play size={14} />
                    {w('demo')}
                  </button>
                </>
              ) : (
                <button type="button" className="access-link access-demo" onClick={() => to('login')}>
                  <ArrowLeft size={16} />
                  {w('back')}
                </button>
              )}
            </fieldset>
            <p className="access-note">
              <ShieldCheck size={16} />
              {w('warning')}
            </p>
          </form>
          <dialog aria-labelledby="policy-title" ref={dialog}>
            <div>
              <h2 id="policy-title">{w(policy)}</h2>
              <button
                type="button"
                aria-label={tr(lang, 'close')}
                onClick={() => dialog.current?.close()}
                className="access-link"
              >
                <X size={20} />
              </button>
            </div>
            <p>{w(policy + 'Text')}</p>
          </dialog>
        </main>
      </div>
    </div>
  );
}
