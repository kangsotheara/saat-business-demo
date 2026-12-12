export const paymentGateways = {
  aba: 'ABA Bank',
  acleda: 'ACLEDA Bank',
  canadia: 'Canadia Bank',
  'asia-weiluy': 'Asia Wei Luy',
} as const;

export type PaymentGateway = keyof typeof paymentGateways;

export interface PaymentGatewaySettings {
  defaultGateway: PaymentGateway;
  overrides: Partial<Record<string, PaymentGateway>>;
}

export const defaultPaymentGatewaySettings: PaymentGatewaySettings = { defaultGateway: 'aba', overrides: {} };

export function isPaymentGateway(value: unknown): value is PaymentGateway {
  return typeof value === 'string' && Object.hasOwn(paymentGateways, value);
}

export function getMachineGateway(settings: PaymentGatewaySettings, machineId: string) {
  const override = settings.overrides[machineId];
  return isPaymentGateway(override) ? override : settings.defaultGateway;
}

export function setMachineGateway(settings: PaymentGatewaySettings, machineId: string, gateway: PaymentGateway | ''): PaymentGatewaySettings {
  const overrides = { ...settings.overrides };
  if (gateway) overrides[machineId] = gateway;
  else delete overrides[machineId];
  return { ...settings, overrides };
}
