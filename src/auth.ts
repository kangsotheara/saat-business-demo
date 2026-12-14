import type { Market } from './models.ts';

export const countryCodes = { KH: '855', VN: '84', LA: '856' } as const;
export type Account = { id: string; phone: string; market: Market };
type RecordData = Account & { salt: string; digest: string; acceptedAt: string; version: string };
type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Action = 'create' | 'recover';
export const termsVersion = 'demo-3.9';
export const resendDelay = 30_000;
export const otpLifetime = 180_000;
export const otpLength = 6;
export function otpDigits(input: string) {
  return input.replace(/[^0-9]/g, '').slice(0, otpLength);
}
export function phoneFor(market: Market, raw: string) {
  const prefix = countryCodes[market];
  let n = raw.replace(/[\s().-]/g, '');
  if (n.startsWith('+')) {
    if (!n.startsWith('+' + prefix)) return;
    n = n.slice(prefix.length + 1);
  } else if (n.startsWith(prefix) && n.length > 10) n = n.slice(prefix.length);
  n = n.replace(/^0/, '');
  const valid = market === 'KH' ? /^[1-9]\d{7,8}$/ : market === 'VN' ? /^[1-9]\d{8,9}$/ : /^[1-9]\d{7,9}$/;
  return valid.test(n) ? '+' + prefix + n : undefined;
}
function randomSalt() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) => v.toString(16).padStart(2, '0')).join('');
}
async function hash(password: string, salt: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: encoder.encode(salt), iterations: 600000, hash: 'SHA-256' },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits), (v) => v.toString(16).padStart(2, '0')).join('');
}
function accountKey(phone: string) {
  return 'saat-demo-login:' + phone;
}
function identity({ id, market, phone }: Account) {
  return { id, market, phone };
}
function validatePassword(password: string) {
  if (password.trim().length < 8 || password.length > 128) throw Error('weak');
}
type Challenge = {
  action: Action;
  market: Market;
  phone: string;
  code: string;
  created: number;
  attempts: number;
  registration?: RecordData;
  target?: string;
};
function code(previous?: string) {
  let result: string;
  do result = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10 ** otpLength).padStart(otpLength, '0');
  while (result === previous);
  return result;
}

// Local prototype. The OTP and reset grant live only in this instance and never enter storage.
// Production replaces the whole adapter with authenticated server calls and SMS delivery.
export class DemoAuth {
  private storage: StoragePort;
  private current?: Challenge;
  private reset?: { phone: string; target: string; until: number };
  constructor(storage: StoragePort) {
    this.storage = storage;
  }
  private read(phone: string): RecordData | undefined {
    const text = this.storage.getItem(accountKey(phone));
    return text ? JSON.parse(text) : undefined;
  }
  cancel() {
    this.current = undefined;
    this.reset = undefined;
  }
  async signIn(market: Market, raw: string, password: string, accepted: boolean) {
    if (!accepted) throw Error('consent');
    const phone = phoneFor(market, raw);
    if (!phone) throw Error('invalid');
    const user = this.read(phone);
    if (!user || user.market !== market || user.digest !== (await hash(password, user.salt))) throw Error('wrong');
    this.storage.setItem(
      accountKey(phone),
      JSON.stringify({ ...user, acceptedAt: new Date().toISOString(), version: termsVersion }),
    );
    return identity(user);
  }
  async begin(action: Action, market: Market, raw: string, password = '', accepted = false) {
    this.cancel();
    const phone = phoneFor(market, raw);
    if (!phone) throw Error('invalid');
    const existing = this.read(phone);
    let registration: RecordData | undefined;
    if (action === 'create') {
      if (!accepted) throw Error('consent');
      if (existing) throw Error('exists');
      validatePassword(password);
      const salt = randomSalt();
      registration = {
        id: crypto.randomUUID(),
        market,
        phone,
        salt,
        digest: await hash(password, salt),
        acceptedAt: new Date().toISOString(),
        version: termsVersion,
      };
    } else if (!existing || existing.market !== market) throw Error('unknown');
    this.current = {
      action,
      market,
      phone,
      code: code(),
      created: Date.now(),
      attempts: 0,
      registration,
      target: existing?.digest,
    };
    return this.preview();
  }
  private preview() {
    const { code, phone, created } = this.current!;
    return { code, phone, created };
  }
  resend(now = Date.now()) {
    if (!this.current || now < this.current.created + resendDelay) throw Error('wait');
    this.current = { ...this.current, created: now, attempts: 0, code: code(this.current.code) };
    return this.preview();
  }
  verify(value: string, now = Date.now()): Account | undefined {
    const challenge = this.current;
    if (!challenge || now >= challenge.created + otpLifetime) throw Error('expired');
    if (challenge.attempts >= 5) throw Error('locked');
    if (challenge.code !== value) {
      challenge.attempts++;
      throw Error(challenge.attempts >= 5 ? 'locked' : 'badCode');
    }
    this.current = undefined;
    const { registration, phone, target } = challenge;
    if (registration) {
      if (this.read(phone)) throw Error('exists');
      this.storage.setItem(accountKey(phone), JSON.stringify(registration));
      return identity(registration);
    }
    if (!target || this.read(phone)?.digest !== target) throw Error('expired');
    this.reset = { phone, target, until: now + otpLifetime };
  }
  async setPassword(password: string, now = Date.now()) {
    validatePassword(password);
    const grant = this.reset;
    if (!grant || now >= grant.until) throw Error('expired');
    const salt = randomSalt(),
      digest = await hash(password, salt);
    const user = this.read(grant.phone);
    if (grant !== this.reset || user?.digest !== grant.target) throw Error('expired');
    this.reset = undefined;
    this.storage.setItem(accountKey(grant.phone), JSON.stringify({ ...user, salt, digest }));
  }
  restore(phone: string) {
    const user = this.read(phone);
    return user && user.phone === phone ? identity(user) : undefined;
  }
}
