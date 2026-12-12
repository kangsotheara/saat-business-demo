import type { Market } from './models.ts';

export type WaterMeterUnit = 'm³' | 'L';
export interface WaterMeterReading { amount: number; unit: WaterMeterUnit }
export interface MeterReading {
  day: string;
  water?: WaterMeterReading;
  electricity?: number;
}
export type MeterReadingsByMarket = Partial<Record<Market, Record<string, MeterReading[]>>>;

// Readings are stored in thousandths of the displayed unit.
export function parseMeterValue(raw: string): number | undefined {
  const value = raw.trim().replace(',', '.');
  if (!/^\d{1,9}(?:\.\d{1,3})?$/.test(value)) return;
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 1000 + Number(fraction.padEnd(3, '0'));
}

export function isMeterDay(day: string, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > today) return false;
  const date = new Date(day + 'T12:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === day;
}

export function saveMeterReading(log: MeterReadingsByMarket, market: Market, machineId: string, reading: MeterReading): MeterReadingsByMarket {
  const machines = log[market] ?? {};
  const readings = machines[machineId] ?? [];
  const sameDay = readings.find(item => item.day === reading.day);
  return {
    ...log,
    [market]: {
      ...machines,
      [machineId]: [...readings.filter(item => item.day !== reading.day), { ...sameDay, ...reading }]
        .sort((a, b) => b.day.localeCompare(a.day)),
    },
  };
}

export function recentMeterUsage(readings: MeterReading[]) {
  const water = readings.flatMap(({ day, water }) => water ? [{ day, ...water }] : []).slice(0, 2);
  const electricity = readings.flatMap(({ day, electricity }) => electricity === undefined ? [] : [{ day, amount: electricity }]).slice(0, 2);
  const waterInLitres = (reading: WaterMeterReading) => reading.amount * (reading.unit === 'm³' ? 1000 : 1);
  const [latestWater, previousWater] = water;
  const [latestElectricity, previousElectricity] = electricity;
  const waterDelta = previousWater ? waterInLitres(latestWater) - waterInLitres(previousWater) : undefined;
  const electricityDelta = previousElectricity ? latestElectricity.amount - previousElectricity.amount : undefined;
  return { latestWater, previousWater, waterDelta, latestElectricity, previousElectricity, electricityDelta };
}
