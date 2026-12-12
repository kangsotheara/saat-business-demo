import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultPaymentGatewaySettings, getMachineGateway, isPaymentGateway, setMachineGateway } from '../src/payment-gateways.ts';

test('machines inherit the account gateway and can independently override or restore it', () => {
  const baseline = defaultPaymentGatewaySettings;
  assert.equal(getMachineGateway(baseline, 'SW-TK001'), 'aba');

  const configured = setMachineGateway(baseline, 'SW-TK001', 'acleda');
  const otherDefault = { ...configured, defaultGateway: 'canadia' } as const;
  assert.equal(getMachineGateway(otherDefault, 'SW-TK001'), 'acleda');
  assert.equal(getMachineGateway(otherDefault, 'SI-CM002'), 'canadia');
  assert.equal(getMachineGateway(baseline, 'SW-TK001'), 'aba');

  const restored = setMachineGateway(otherDefault, 'SW-TK001', '');
  assert.equal(getMachineGateway(restored, 'SW-TK001'), 'canadia');
  assert.deepEqual(restored.overrides, {});
});

test('an explicit override can pin the current default and only supported gateways are selectable', () => {
  const pinned = setMachineGateway(defaultPaymentGatewaySettings, 'SW-TK001', 'aba');
  assert.equal(getMachineGateway({ ...pinned, defaultGateway: 'asia-weiluy' }, 'SW-TK001'), 'aba');
  assert.equal(isPaymentGateway('asia-weiluy'), true);
  assert.equal(isPaymentGateway('constructor'), false);
  assert.equal(isPaymentGateway(''), false);
});
