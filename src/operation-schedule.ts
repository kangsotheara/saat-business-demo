import type { Market } from './models.ts';

export const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Weekday = typeof weekdays[number];

export interface OperationHours {
  on: string;
  off: string;
}

export interface OperationSchedule {
  hours: OperationHours | null;
  closedDays: Weekday[];
}

export interface OperationTime {
  weekday: Weekday;
  minute: number;
}

const clocks = {
  KH: localClock('Asia/Phnom_Penh'), VN: localClock('Asia/Ho_Chi_Minh'), LA: localClock('Asia/Vientiane'),
};

function localClock(timeZone: string) {
  return new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

export function localOperationTime(timestamp: number, market: Market): OperationTime {
  const parts = clocks[market].formatToParts(timestamp);
  return {
    weekday: parts.find(part => part.type === 'weekday')!.value.toLowerCase() as Weekday,
    minute: Number(parts.find(part => part.type === 'hour')?.value) * 60 + Number(parts.find(part => part.type === 'minute')?.value),
  };
}

export function validOperationHours(value: unknown): value is OperationHours {
  if (typeof value !== 'object' || !value || !('on' in value) || !('off' in value)) return false;
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  return typeof value.on === 'string' && typeof value.off === 'string' &&
    time.test(value.on) && time.test(value.off) && value.on !== value.off;
}

export function validOperationSchedule(value: unknown): value is OperationSchedule {
  if (typeof value !== 'object' || !value || !('hours' in value) || !('closedDays' in value)) return false;
  const { hours, closedDays } = value;
  return (hours === null || validOperationHours(hours)) && Array.isArray(closedDays) &&
    closedDays.every(day => weekdays.includes(day)) && new Set(closedDays).size === closedDays.length &&
    (hours !== null || closedDays.length > 0);
}

function minuteOfDay(time: string) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

export function withinOperationHours(schedule: OperationSchedule, { weekday, minute }: OperationTime) {
  if (schedule.closedDays.includes(weekday)) return false;
  if (!schedule.hours) return true;
  const on = minuteOfDay(schedule.hours.on);
  const off = minuteOfDay(schedule.hours.off);
  if (on < off) return minute >= on && minute < off;
  if (minute >= on) return true;
  const previous = weekdays[(weekdays.indexOf(weekday) + 6) % 7];
  return minute < off && !schedule.closedDays.includes(previous);
}
