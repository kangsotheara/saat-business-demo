import assert from 'node:assert/strict';
import test from 'node:test';
import { DemoAuth, phoneFor, otpDigits, otpLifetime, resendDelay, termsVersion } from '../src/auth.ts';
import { demoService } from '../src/service.ts';
import { contactUrl, personalAgent } from '../src/sales-agent.ts';
import { trialState } from '../src/service.ts';

test('OTP input keeps six numeric digits, including leading zeros and formatted paste', () => {
  assert.equal(otpDigits('01 23-45'), '012345');
  assert.equal(otpDigits('000007'), '000007');
  assert.equal(otpDigits('a1b!2'), '12');
  assert.equal(otpDigits('abcdef'), '');
  assert.equal(otpDigits('12345678'), '123456');
});

function setup() {
  const records = new Map<string, string>();
  const storage = {
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, s: string) => {
      records.set(key, s);
    },
    removeItem: (key: string) => {
      records.delete(key);
    },
  };
  return { auth: new DemoAuth(storage), storage, records };
}
const phone = '012000098',
  pass = 'only-for-test-001';
test('Phone identity is scoped to country with local and pasted international input', () => {
  assert.equal(phoneFor('KH', phone), '+85512000098');
  assert.equal(phoneFor('KH', '+855 12 000 098'), '+85512000098');
  assert.equal(phoneFor('VN', '090 000 0000'), '+84900000000');
  assert.equal(phoneFor('LA', '020 0000 0000'), '+8562000000000');
  assert.equal(phoneFor('KH', '+84900000000'), undefined);
  assert.equal(phoneFor('KH', '00000'), undefined);
  assert.equal(phoneFor('KH', '12345678a'), undefined);
});
test('Consent, password, OTP and a unique phone are all required before account creation', async () => {
  const { auth, records, storage } = setup();
  await assert.rejects(auth.begin('create', 'KH', phone, pass), /consent/);
  await assert.rejects(auth.begin('create', 'KH', phone, 'abc', true), /weak/);
  const challenge = await auth.begin('create', 'KH', phone, pass, true);
  assert.equal(records.size, 0);
  assert.throws(() => auth.verify(challenge.code.slice(0, 5)), /badCode/);
  assert.match(challenge.code, /^\d{6}$/);
  assert.throws(() => auth.verify('no'), /badCode/);
  assert.throws(() => auth.resend(challenge.created + 1), /wait/);
  const now = challenge.created + resendDelay;
  const next = auth.resend(now);
  assert.throws(() => auth.verify(challenge.code, now), /badCode/);
  const user = auth.verify(next.code, now)!;
  assert.throws(() => auth.verify(next.code, now), /expired/);
  const raw = [...records.values()][0];
  assert.ok(!raw.includes(pass));
  const record = JSON.parse(raw);
  assert.equal(record.code, undefined);
  assert.equal(record.version, termsVersion);
  assert.deepEqual(new DemoAuth(storage).restore(user.phone), user);
  await assert.rejects(auth.signIn('KH', phone, pass, false), /consent/);
  await assert.rejects(auth.signIn('KH', phone, pass + 'x', true), /wrong/);
  await assert.rejects(auth.begin('create', 'KH', user.phone, pass, true), /exists/);
  assert.deepEqual(await auth.signIn('KH', phone, pass, true), user);
});
test('Expired, locked and cancelled challenges cannot create accounts', async () => {
  const { auth, records } = setup();
  const c = await auth.begin('create', 'KH', phone, pass, true);
  for (let i = 0; i < 5; i++) assert.throws(() => auth.verify('-'), i === 4 ? /locked/ : /badCode/);
  assert.throws(() => auth.verify(c.code), /locked/);
  const second = auth.resend(c.created + resendDelay);
  assert.throws(() => auth.verify(second.code, second.created + otpLifetime), /expired/);
  auth.cancel();
  assert.throws(() => auth.verify(second.code), /expired/);
  assert.equal(records.size, 0);
});
test('Recovery requires its own verified one-use challenge and preserves the owner ID', async () => {
  const { auth } = setup();
  await assert.rejects(auth.begin('recover', 'KH', phone), /unknown/);
  const user = auth.verify((await auth.begin('create', 'KH', phone, pass, true)).code)!;
  const changed = 'a-new-demo-password';
  const recovery = await auth.begin('recover', 'KH', phone);
  assert.match(recovery.code, /^[0-9]{6}$/);
  await assert.rejects(auth.setPassword(changed), /expired/);
  assert.throws(() => auth.verify('oops'), /badCode/);
  assert.equal(auth.verify(recovery.code), undefined);
  await auth.setPassword(changed);
  await assert.rejects(auth.setPassword(pass), /expired/);
  await assert.rejects(auth.signIn('KH', phone, pass, true), /wrong/);
  assert.deepEqual(await auth.signIn('KH', phone, changed, true), user);
});
test('Guest and two test accounts keep independent owner workspaces', () => {
  const { storage } = setup();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    const first = { id: 'first', market: 'VN' as const, phone: '+84900000000' };
    const second = { ...first, id: 'second', phone: '+84900000001' };
    assert.equal(demoService.read(first).market, 'VN');
    assert.equal(demoService.read(first).scenario, 'empty');
    demoService.persist({ ...demoService.read(first), ownerName: 'First' }, first);
    demoService.persist({ ...demoService.read(), ownerName: 'Guest' });
    assert.equal(demoService.read().ownerName, 'Guest');
    assert.equal(demoService.read(first).ownerName, 'First');
    assert.equal(demoService.read(second).ownerPhone, second.phone);
    assert.equal(demoService.read(second).salesOwnerId, second.id);
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
test('Social links resolve with the proper handle or number and never leave the intended host', () => {
  for (const market of ['KH', 'VN', 'LA']) {
    const agent = personalAgent(trialState('?trial=1&try=agent&market=' + market)!)!;
    assert.ok(agent.photo >= 0 && agent.photo < 6);
    assert.equal(new Set(agent.phones).size, 3);
    for (const item of agent.social) {
      const host = { Telegram: 't.me', Facebook: 'www.facebook.com', Zalo: 'zalo.me', WhatsApp: 'wa.me' }[
        item.network
      ];
      const path =
        item.network === 'Telegram' || item.network === 'Facebook' ? item.handle : item.phone!.replace(/\D/g, '');
      assert.equal(contactUrl(item), 'https://' + host + '/' + path);
      if (item.network !== 'Facebook') assert.ok(item.phone && item.value === '@' + item.handle);
    }
  }
  assert.equal(contactUrl({ network: 'Telegram', handle: '../no', value: 'test' }), undefined);
});
