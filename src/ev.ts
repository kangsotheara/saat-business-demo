import type { EvPreviewState } from './developer-preview.ts';
import { demoPrice } from './markets.ts';
import type { Currency, Machine, Market } from './models.ts';
import { canEditMachinePrice } from './vending.ts';

export const evPriceUsdCents = 65;

export function defaultEvPrice(machine: Machine) {
  return demoPrice(evPriceUsdCents, machine.currency);
}

export interface EvTariff { amount: number; currency: Currency }
export function configuredEvPrice(machine: Machine, market: Market, saved?: number | EvTariff) {
  if (machine.preview?.price != null) return machine.preview.price;
  // The earlier demo stored untagged Cambodia EV tariffs in US cents.
  if (typeof saved === 'number') return market === 'KH' ? demoPrice(saved, machine.currency) : saved;
  return saved?.currency === machine.currency ? saved.amount : defaultEvPrice(machine);
}

export function saveEvTariff(machine: Machine, price: number | null): EvTariff | null {
  return canEditMachinePrice(machine) && price !== null && Number.isSafeInteger(price) && price > 0
    ? { amount: price, currency: machine.currency } : null;
}

export function evSessionRevenue(energyKwh: number, pricePerKwh: number) {
  // Tariffs and revenue use the machine currency's smallest unit.
  return Math.round(energyKwh * pricePerKwh);
}

interface EvTelemetry {
  status: string;
  connector?: string;
  session?: { power: number; energy: number; seconds: number };
}

const samplePhases: Record<EvPreviewState, number> = {
  evReady: 74, evPreparing: 0, evCharging: 20, evPausedByVehicle: 42, evPausedByStation: 50,
  evFinishing: 62, evReserved: 90, evUnavailable: 100, evFault: 110,
};

interface EvDemoOptions {
  previewElapsedSeconds?: number;
  testCharge?: { elapsedSeconds: number; finished: boolean };
}

export function demoEvTelemetry(machine: Machine, elapsedSeconds: number, operationEnabled = true, options: EvDemoOptions = {}): EvTelemetry {
  if (machine.status === 'offline') return { status: 'offline' };
  if (!operationEnabled) return { status: 'operationOff', connector: 'evUnavailable' };
  if (options.testCharge) {
    const seconds = Math.max(0, options.testCharge.elapsedSeconds);
    const power = 7.05;
    return {
      status: options.testCharge.finished ? 'evFinishing' : 'evCharging',
      connector: 'evOccupied',
      session: { seconds, power: options.testCharge.finished ? 0 : power, energy: seconds * power / 3600 },
    };
  }
  const preview = machine.preview;
  const state = preview?.chargerState;
  const phase = state && state !== 'auto' ? samplePhases[state] : Math.max(0, elapsedSeconds) % 120;
  const extraChargingSeconds = state === 'evCharging' ? Math.max(0, options.previewElapsedSeconds ?? 0) : 0;
  const live = sampleEvTelemetry(phase, preview?.power ?? 7.05, extraChargingSeconds);
  if (!preview || !live.session) return live;
  return { ...live, session: {
    ...live.session,
    energy: preview.energy ?? live.session.energy,
    seconds: preview.sessionSeconds ?? live.session.seconds,
  } };
}

function sampleEvTelemetry(phase: number, power: number, extraChargingSeconds: number): EvTelemetry {
  if (phase >= 110) return { status: 'evFault', connector: 'evFault' };
  if (phase >= 100) return { status: 'evUnavailable', connector: 'evUnavailable' };
  if (phase >= 90) return { status: 'evReserved', connector: 'evReserved' };
  if (phase >= 74) return { status: 'evReady', connector: 'evReady' };
  if (phase < 8) return { status: 'evPreparing', connector: 'evOccupied' };

  const charging = phase < 42;
  const chargeSeconds = Math.min(phase, 42) - 8 + extraChargingSeconds;
  const status = charging ? 'evCharging' : phase < 50 ? 'evPausedByVehicle' : phase < 62 ? 'evPausedByStation' : 'evFinishing';
  return {
    status, connector: 'evOccupied',
    session: {
      seconds: 1864 + Math.min(phase, 62) + extraChargingSeconds,
      power: charging ? power : 0,
      energy: 3.65 + chargeSeconds * power / 3600,
    },
  };
}
