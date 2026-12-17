import { useState, type FormEvent } from 'react';
import { Gauge, Plus } from 'lucide-react';
import { useApp } from './context';
import { canManageMachine } from './machine-access';
import { displayDay, locale } from './i18n';
import { isMeterDay, parseMeterValue, recentMeterUsage, saveMeterReading, type MeterReading, type WaterMeterUnit } from './meter-readings';
import { machineMeterReadings } from './service';
import { Field, FormSheet, Section } from './ui';

interface ReadingForm {
  day: string;
  water: string;
  waterUnit: WaterMeterUnit;
  electricity: string;
}

export function MeterReadings({ machineId }: { machineId: string }) {
  const { data, lang, state, today, t, set, toast } = useApp();
  const machine = data.machines.find(item => item.id === machineId);
  const editable = machine && canManageMachine(machine);
  const market = state.market;
  const readings = machineMeterReadings(state, machineId);
  const usage = recentMeterUsage(readings);
  const [draft, setDraft] = useState<ReadingForm | null>(null);
  const [error, setError] = useState('');
  const number = new Intl.NumberFormat(locale(lang), { maximumFractionDigits: 3 });
  const format = (amount: number, unit: string) => number.format(amount / 1000) + ' ' + unit;

  const editing = draft && readings.some(reading => reading.day === draft.day);

  function edit(day: string) {
    const reading = readings.find(item => item.day === day);
    setDraft({
      day,
      water: reading?.water ? String(reading.water.amount / 1000) : '',
      waterUnit: reading?.water?.unit ?? usage.latestWater?.unit ?? 'm³',
      electricity: reading?.electricity === undefined ? '' : String(reading.electricity / 1000),
    });
    setError('');
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editable || !draft) return;
    if (!isMeterDay(draft.day, today)) { setError('meterDateError'); return; }
    const water = parseMeterValue(draft.water);
    const electricity = parseMeterValue(draft.electricity);
    if ((draft.water.trim() && water === undefined) || (draft.electricity.trim() && electricity === undefined)) {
      setError('meterNumberError');
      return;
    }
    if (water === undefined && electricity === undefined) { setError('meterReadingRequired'); return; }
    const reading: MeterReading = { day: draft.day };
    if (water !== undefined) reading.water = { amount: water, unit: draft.waterUnit };
    if (electricity !== undefined) reading.electricity = electricity;
    set(old => old.market !== market ? old : {
      ...old, meterReadingsByMarket: saveMeterReading(old.meterReadingsByMarket, market, machineId, reading),
    });
    setDraft(null);
    toast(t('saved'));
  }

  function usageLine(change: number | undefined, previous: string | undefined, unit: string) {
    if (change === undefined || previous === undefined) return null;
    return <small>{change < 0 ? t('meterNewBaseline') : format(change, unit) + ' · ' + t('meterUsageSince') + ' ' + displayDay(lang, previous)}</small>;
  }

  return <Section title={t('meterReadings')} action={editable && <button type="button" className="text-button" aria-haspopup="dialog" onClick={() => edit(today)}>
    <Plus size={15}/>{t('recordMeterReading')}
  </button>}>
    {editable && draft && <FormSheet title={t(editing ? 'meterEdit' : 'recordMeterReading')} icon={Gauge} onCancel={() => setDraft(null)}>
      <form className="stack meter-form" onSubmit={save}>
        <p className="section-note">{t('meterHelp')}</p>
        <Field label={t('date')}><input type="date" required max={today} value={draft.day} onChange={event => edit(event.target.value)}/></Field>
        <div className="meter-water-fields">
          <Field label={t('waterMeter')}><input inputMode="decimal" data-initial-focus maxLength={13} value={draft.water} onChange={event => setDraft({ ...draft, water: event.target.value })}/></Field>
          <Field label={t('cap')}><select value={draft.waterUnit} onChange={event => setDraft({ ...draft, waterUnit: event.target.value === 'L' ? 'L' : 'm³' })}>
            <option value="m³">m³</option><option value="L">{t('unitWater')}</option>
          </select></Field>
        </div>
        <Field label={t('electricityMeter') + ' · kWh'}><input inputMode="decimal" maxLength={13} value={draft.electricity}
          onChange={event => setDraft({ ...draft, electricity: event.target.value })}/></Field>
        <p className="section-note">{t('waterSettingsDemo')}</p>
        {error && <p className="water-form-error" role="alert">{t(error)}</p>}
        <div className="split-actions">
          <button className="secondary" type="button" onClick={() => setDraft(null)}>{t('cancel')}</button>
          <button className="primary" type="submit">{t('save')}</button>
        </div>
      </form>
    </FormSheet>}
    {readings.length > 0 ? <div className="card pad stack">
      <div className="meter-summary">
        {usage.latestWater && <div><span>{t('waterMeter')}</span>
          <strong>{format(usage.latestWater.amount, usage.latestWater.unit === 'L' ? t('unitWater') : 'm³')}</strong>
          <small>{displayDay(lang, usage.latestWater.day, true)}</small>
          {usageLine(usage.waterDelta, usage.previousWater?.day, t('unitWater'))}
        </div>}
        {usage.latestElectricity && <div><span>{t('electricityMeter')}</span>
          <strong>{format(usage.latestElectricity.amount, 'kWh')}</strong>
          <small>{displayDay(lang, usage.latestElectricity.day, true)}</small>
          {usageLine(usage.electricityDelta, usage.previousElectricity?.day, 'kWh')}
        </div>}
      </div>
      <details className="meter-history-panel">
        <summary>{t('meterHistory')}</summary>
        <ul className="meter-history">
          {readings.map(reading => <li key={reading.day}>
            <div>
              <strong>{displayDay(lang, reading.day, true)}</strong>
              {reading.water && <small>{t('waterMeter')} · {format(reading.water.amount, reading.water.unit === 'L' ? t('unitWater') : 'm³')}</small>}
              {reading.electricity !== undefined && <small>{t('electricityMeter')} · {format(reading.electricity, 'kWh')}</small>}
            </div>
            {editable && <button type="button" className="text-button" aria-haspopup="dialog" onClick={() => edit(reading.day)}>{t('meterEdit')}</button>}
          </li>)}
        </ul>
      </details>
    </div> : editable && <p className="section-note">{t('meterHelp')}</p>}
  </Section>;
}
