import { useApp } from './context';
import { weekdays, type OperationHours, type Weekday } from './operation-schedule';
import { Field } from './ui';

export function ScheduleTimeFields({ hours, disabled, onChange, onLabel = 'operationOnTime', offLabel = 'operationOffTime' }: {
  hours: OperationHours; disabled: boolean; onChange: (hours: OperationHours) => void; onLabel?: string; offLabel?: string;
}) {
  const { t } = useApp();
  return <div className="operation-time-fields">
    <Field label={t(onLabel)}><input type="time" value={hours.on} required disabled={disabled}
      onInput={event => onChange({ ...hours, on: event.currentTarget.value })}/></Field>
    <Field label={t(offLabel)}><input type="time" value={hours.off} required disabled={disabled}
      onInput={event => onChange({ ...hours, off: event.currentTarget.value })}/></Field>
  </div>;
}

export function ScheduleExcludedDays({ days, disabled, onChange, label = 'operationClosedDays' }: {
  days: readonly Weekday[]; disabled: boolean; onChange: (days: Weekday[]) => void; label?: string;
}) {
  const { t } = useApp();
  return <fieldset className="operation-days" disabled={disabled}>
    <legend>{t(label)}</legend>
    <div className="operation-day-options">
      {weekdays.map(day => <label key={day}>
        <input type="checkbox" checked={days.includes(day)}
          onChange={event => onChange(weekdays.filter(item => item === day ? event.target.checked : days.includes(item)))}/>
        <span>{t('operationDay_' + day)}</span>
      </label>)}
    </div>
  </fieldset>;
}
