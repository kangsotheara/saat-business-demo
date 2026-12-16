import { useState, type FormEvent } from 'react';
import { useApp } from './context';
import { canManageMachine } from './machine-access';
import type { Machine } from './models';
import { validOperationHours, type Weekday } from './operation-schedule';
import { ScheduleExcludedDays, ScheduleTimeFields } from './schedule-fields';
import { Empty, LinkButton, Notice, Section } from './ui';
import { useVending } from './use-vending';
import {
  coolingModes, hasVendingCooling, machineCoolingSettings, saveCoolingSchedule, setCoolingMode, validCoolingSchedule, vendingCoolingStatus,
} from './vending-cooling';

const modeLabels = { off: 'coolingOff', on: 'coolingOn', scheduled: 'coolingScheduled' } as const;
const statusLabels = { off: 'coolingStatusOff', on: 'coolingStatusOn', unknown: 'coolingStatusUnknown' } as const;
const scheduleRoute = (id: string) => 'machine-cooling/' + id;

export function VendingCoolingStatus({ machine }: { machine: Machine }) {
  const { t, operationTime } = useApp();
  const { activity } = useVending();
  if (!hasVendingCooling(machine)) return null;
  const settings = machineCoolingSettings(activity, machine);
  const status = vendingCoolingStatus(machine, settings, operationTime);
  return <Section title={t('vendingCooling')} action={canManageMachine(machine) && <LinkButton label={t('settings')} to={'machine-settings/' + machine.id}/>}>
    <div className="card pad stack compact">
      <strong>{t(statusLabels[status])}</strong>
      <small>{t(modeLabels[settings.mode])}{settings.mode === 'scheduled' && settings.schedule
        ? ' · ' + settings.schedule.hours.on + ' – ' + settings.schedule.hours.off : ''}</small>
    </div>
  </Section>;
}

export function VendingCoolingSettings({ machine }: { machine: Machine }) {
  const { t, toast, go, operationTime } = useApp();
  const { activity, update } = useVending();
  if (!hasVendingCooling(machine)) return null;
  const settings = machineCoolingSettings(activity, machine);
  const status = vendingCoolingStatus(machine, settings, operationTime);
  const offline = machine.status !== 'online';
  return <Section title={t('vendingCooling')}>
    <div className="card pad stack compact">
      <strong>{t(statusLabels[status])}</strong>
      <div className="segmented-tabs filter-bar" role="group" aria-label={t('coolingMode')}>
        {coolingModes.map(mode => <button type="button" key={mode} disabled={offline} aria-pressed={settings.mode === mode}
          className={settings.mode === mode ? 'selected' : ''} onClick={() => {
            if (mode === settings.mode) return;
            if (mode === 'scheduled' && !validCoolingSchedule(settings.schedule)) {
              go(scheduleRoute(machine.id));
              return;
            }
            update(activity => setCoolingMode(activity, machine, mode));
            toast(t('saved'));
          }}>{t(modeLabels[mode])}</button>)}
      </div>
      <LinkButton label={t('coolingSchedule')} to={scheduleRoute(machine.id)}/>
      <p className="section-note">{t(offline ? 'coolingOffline' : 'coolingIndependent')}</p>
    </div>
  </Section>;
}

export function VendingCoolingSchedule({ id }: { id: string }) {
  const { data, t, toast } = useApp();
  const { activity, update } = useVending();
  const machine = data.machines.find(item => item.id === id);
  const saved = machine ? machineCoolingSettings(activity, machine) : undefined;
  const [hours, setHours] = useState(() => saved?.schedule?.hours ?? { on: '08:00', off: '20:00' });
  const [closedDays, setClosedDays] = useState<Weekday[]>(() => saved?.schedule?.closedDays ?? []);

  if (!machine || !canManageMachine(machine) || !hasVendingCooling(machine)) return <Empty/>;
  const offline = machine.status !== 'online';
  const draft = { hours, closedDays };
  const savedSchedule = saved?.schedule;
  const unchanged = saved?.mode === 'scheduled' && savedSchedule?.hours.on === hours.on &&
    savedSchedule.hours.off === hours.off && savedSchedule.closedDays.join(',') === closedDays.join(',');
  const invalidHours = !validOperationHours(hours);
  const valid = validCoolingSchedule(draft);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (offline || !valid || unchanged || !machine) return;
    update(activity => saveCoolingSchedule(activity, machine, draft));
    toast(t('coolingScheduleSaved'));
  }

  return <form className="card pad stack" onSubmit={submit}>
    <strong>{t('vendingCooling')} · {machine.id}</strong>
    <ScheduleTimeFields hours={hours} disabled={offline} onChange={setHours} onLabel="coolingOnTime" offLabel="coolingOffTime"/>
    {invalidHours && <p className="water-form-error" role="alert">{t('operationHoursInvalid')}</p>}
    <ScheduleExcludedDays days={closedDays} disabled={offline} onChange={setClosedDays} label="coolingOffDays"/>
    {!valid && !invalidHours && <Notice>{t('coolingNeedsDay')}</Notice>}
    <p className="section-note">{t(offline ? 'coolingOffline' : 'operationLocalTime')}</p>
    {!invalidHours && hours.off < hours.on && <p className="section-note">{t('operationOvernight')}</p>}
    <p className="section-note">{t('coolingIndependent')}</p>
    <button type="submit" className="primary" disabled={offline || !valid || unchanged}>{t('coolingSaveAndEnable')}</button>
  </form>;
}
