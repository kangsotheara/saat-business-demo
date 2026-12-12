import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useApp } from './context';
import type { Machine } from './models';
import { validOperationHours, type OperationSchedule, type Weekday } from './operation-schedule';
import { machineOperationSchedule, saveMachineOperationSchedule } from './service';
import { Field, Notice, Section } from './ui';
import { ScheduleExcludedDays, ScheduleTimeFields } from './schedule-fields';

export function MachineScheduleSettings({ machine }: { machine: Machine }) {
  const { state, set, t, toast } = useApp();
  const saved = machineOperationSchedule(state, machine.id);
  const [timed, setTimed] = useState(Boolean(saved?.hours));
  const [hours, setHours] = useState(() => saved?.hours ?? { on: '08:00', off: '20:00' });
  const [closedDays, setClosedDays] = useState<Weekday[]>(() => saved?.closedDays ?? []);
  const [pending, setPending] = useState<OperationSchedule>();
  const offline = machine.status === 'offline';
  const invalidHours = timed && !validOperationHours(hours);
  const next = timed || closedDays.length ? { hours: timed ? hours : null, closedDays } : null;
  const changed = Boolean(saved) !== Boolean(next) ||
    saved?.hours?.on !== next?.hours?.on || saved?.hours?.off !== next?.hours?.off ||
    (saved?.closedDays.join(',') ?? '') !== closedDays.join(',');
  const dayName = (day: Weekday) => t('operationDay_' + day);

  function save(schedule: OperationSchedule | null) {
    if (offline) return;
    set(old => old.market === state.market ? saveMachineOperationSchedule(old, machine, schedule) : old);
    setPending(undefined);
    toast(t('saved'));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (offline || !changed || invalidHours) return;
    if (!saved && next) setPending(next);
    else save(next);
  }

  return <Section title={t('operationHours')}>
    <form className="card pad stack" onSubmit={submit}>
      <Field label={t('operationHoursMode')}>
        <select value={timed ? 'timed' : 'allDay'} disabled={offline} onChange={event => setTimed(event.target.value === 'timed')}>
          <option value="allDay">{t('operationAllDay')}</option>
          <option value="timed">{t('operationTimed')}</option>
        </select>
      </Field>
      {timed && <ScheduleTimeFields hours={hours} disabled={offline} onChange={setHours}/>}
      {invalidHours && <p className="water-form-error" role="alert">{t('operationHoursInvalid')}</p>}
      <ScheduleExcludedDays days={closedDays} disabled={offline} onChange={setClosedDays}/>
      <p className="section-note">{t(offline ? 'operationOffline' : 'operationLocalTime')}</p>
      {timed && !invalidHours && hours.off < hours.on && <p className="section-note">{t('operationOvernight')}</p>}
      <button type="submit" className="primary" disabled={offline || invalidHours || !changed}>{t('operationSaveHours')}</button>
    </form>
    {pending && <ScheduleWarning
      summary={pending.hours ? pending.hours.on + ' – ' + pending.hours.off : t('operationAllDay')}
      closedDays={pending.closedDays.map(dayName).join(', ')}
      disabled={offline} onCancel={() => setPending(undefined)} onConfirm={() => save(pending)}/>}
  </Section>;
}

function ScheduleWarning({ summary, closedDays, disabled, onCancel, onConfirm }: {
  summary: string; closedDays: string; disabled: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const { t } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);

  return <dialog ref={dialog} className="card pad split-error" aria-labelledby="schedule-warning-title"
    onCancel={event => { event.preventDefault(); onCancel(); }}>
    <div className="stack">
      <h2 id="schedule-warning-title">{t('operationConfirmTitle')}</h2>
      <Notice>{t('operationConfirmWarning')}</Notice>
      <div className="stack compact">
        <p><strong>{summary}</strong></p>
        {closedDays && <p>{t('operationClosedDays')} · {closedDays}</p>}
      </div>
      <div className="split-actions">
        <button type="button" className="secondary" autoFocus onClick={onCancel}>{t('cancel')}</button>
        <button type="button" className="primary" disabled={disabled} onClick={onConfirm}>{t('operationConfirmApply')}</button>
      </div>
    </div>
  </dialog>;
}
