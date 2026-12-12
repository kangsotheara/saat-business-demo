import { useMemo, useState, type FormEvent } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useApp } from './context';
import { ownsMachine } from './machine-access';
import { dateRange, formatMoney } from './data';
import { downloadFile } from './download';
import { vietnamTaxCopy as copy } from './vietnam-tax-copy';
import { displayDay, tr } from './i18n';
import { DataList, Empty, Field, MachineLocation, MachineName, Notice, Section } from './ui';
import {
  taxDates, taxPeriods, taxProfile, taxTransactionsCsv, taxpayerTypes, validTaxDates, vietnamTaxReport,
  type TaxPeriod, type TaxScope, type VietnamTaxProfile,
} from './vietnam-tax';

export function VietnamTaxScreen() {
  const { state, data, lang, t, today, set, toast } = useApp();
  const ct = (key: keyof typeof copy) => t('tax.' + key);
  const profile = state.vietnamTaxProfile;
  const [editing, setEditing] = useState(!profile);
  const [draft, setDraft] = useState<VietnamTaxProfile>(profile ?? { type: 'household', name: '', taxId: '', address: '' });
  const [profileError, setProfileError] = useState(false);
  const [period, setPeriod] = useState<TaxPeriod>('lastMonth');
  const [custom, setCustom] = useState(() => dateRange('lastMonth', today));
  const [scope, setScope] = useState<TaxScope>({ type: 'account' });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [start, end] = taxDates(period, today, custom);
  const valid = validTaxDates([start, end], today);
  const machines = useMemo(() => data.machines.filter(ownsMachine), [data.machines]);
  const report = useMemo(() => valid ? vietnamTaxReport({ ...data, machines }, scope, [start, end]) : undefined,
    [data, machines, scope, start, end, valid]);
  if (state.market !== 'VN') return <Empty/>;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = taxProfile(draft);
    setProfileError(!cleaned);
    if (!cleaned) return;
    set(old => ({ ...old, vietnamTaxProfile: cleaned }));
    setEditing(false);
    toast(t('saved'));
  }

  async function pdf() {
    if (!report || !profile || !report.machines.length) return;
    setBusy(true);
    setFailed(false);
    try {
      const { createVietnamTaxPdf } = await import('./vietnam-tax-pdf');
      const scopeName = scope.type === 'account' ? copy.account[1] :
        scope.type === 'machines' ? copy.machines[1] : data.locations.find(item => item.id === scope.id)?.name ?? copy.location[1];
      const bytes = await createVietnamTaxPdf(report, profile, scopeName, today);
      downloadFile(new Uint8Array(bytes), 'application/pdf', 'SAAT-Bao-cao-doanh-thu-' + start + '-den-' + end + '.pdf');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <p className="section-note">{ct('intro')}</p>
    <Notice tone="info">{ct('demo')}</Notice>
    <Section title={ct('profile')} action={profile && !editing && <button className="text-button" type="button" onClick={() => {
      setDraft(profile);
      setEditing(true);
    }}>{ct('edit')}</button>}>
      {editing ? <form className="card pad stack" onSubmit={save}>
        <Field label={ct('type')}><select value={draft.type} onChange={event => {
          const type = taxpayerTypes.find(item => item === event.target.value);
          if (type) setDraft(old => ({ ...old, type }));
        }}>{taxpayerTypes.map(type => <option key={type} value={type}>{ct(type)}</option>)}</select></Field>
        <Field label={ct('name')}><input value={draft.name} required maxLength={160} onChange={event => setDraft({ ...draft, name: event.target.value })}/></Field>
        <Field label={ct('taxId')}><input inputMode="numeric" autoComplete="off" value={draft.taxId} required maxLength={14} onChange={event => setDraft({ ...draft, taxId: event.target.value })}/></Field>
        <Field label={ct('address')}><textarea rows={2} value={draft.address} required maxLength={240} onChange={event => setDraft({ ...draft, address: event.target.value })}/></Field>
        {profileError && <Notice tone="danger">{ct('invalidProfile')}</Notice>}
        <div className={profile ? 'split-actions' : 'stack'}>
          {profile && <button type="button" className="secondary" onClick={() => { setEditing(false); setProfileError(false); }}>{t('cancel')}</button>}
          <button className="primary" type="submit">{ct('saveProfile')}</button>
        </div>
        <p className="section-note">{ct('savedLocally')}</p>
      </form> : profile && <div className="card pad">
        <DataList entries={[[ct('type'), ct(profile.type)], [ct('name'), profile.name], [ct('taxId'), '•••• ' + profile.taxId.slice(-4)], [ct('address'), profile.address]]}/>
      </div>}
    </Section>
    <Section title={ct('report')}>
      <div className="card pad stack">
        <Field label={t('reportPeriod')}><select value={period} onChange={event => {
          const next = taxPeriods.find(item => item === event.target.value);
          if (next) setPeriod(next);
        }}>
          {taxPeriods.map(item => <option key={item} value={item}>{item === 'taxLastQuarter' || item === 'taxThisYear' ? ct(item) : t(item)}</option>)}
        </select></Field>
        {period === 'custom' && <div className="split-actions tax-dates">
          <Field label={t('from')}><input type="date" value={custom[0]} max={today} onChange={event => setCustom([event.target.value, custom[1]])}/></Field>
          <Field label={t('to')}><input type="date" value={custom[1]} max={today} onChange={event => setCustom([custom[0], event.target.value])}/></Field>
        </div>}
        {valid ? <p className="section-note">{displayDay(lang, start, true)} – {displayDay(lang, end, true)}</p> : <Notice>{ct('dateError')}</Notice>}
        <Field label={ct('scope')}><select value={scope.type} onChange={event => {
          switch (event.target.value) {
            case 'location': setScope({ type: 'location', id: '' }); break;
            case 'machines': setScope({ type: 'machines', ids: [] }); break;
            default: setScope({ type: 'account' });
          }
        }}>
          <option value="account">{ct('account')}</option><option value="location">{ct('location')}</option><option value="machines">{ct('machines')}</option>
        </select></Field>
        {scope.type === 'location' && <>
          <Field label={ct('pickLocation')}><select value={scope.id} onChange={event => setScope({ type: 'location', id: event.target.value })}>
            <option value="">{ct('pickLocation')}</option>
            {data.locations.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}
          </select></Field>
          <p className="section-note">{ct('currentAssignments')}</p>
          {scope.id && report?.machines.length === 0 && <p className="section-note">{ct('noMachines')}</p>}
        </>}
        {scope.type === 'machines' && <fieldset className="tax-machines">
          <legend>{ct('pickMachines')}</legend>
          {machines.map(machine => <label key={machine.id} className="row choice">
            <span className="row-content"><strong><MachineName machine={machine}/></strong><small>{machine.id} · <MachineLocation machine={machine}/></small></span>
            <input type="checkbox" checked={scope.ids.includes(machine.id)} onChange={event => setScope({
              type: 'machines', ids: event.target.checked ? [...scope.ids, machine.id] : scope.ids.filter(id => id !== machine.id),
            })}/>
          </label>)}
        </fieldset>}
      </div>
    </Section>
    {report && report.machines.length > 0 && <Section title={ct('preview')}>
      <div className="card pad stack">
        <DataList entries={[[ct('recorded'), <strong>{formatMoney(report.summary.gross, 'VND')}</strong>],
          [t('cash'), formatMoney(report.summary.cash, 'VND')], [t('digital'), formatMoney(report.summary.digital, 'VND')],
          [ct('count'), report.summary.count], [t('machines'), report.machines.length]]}/>
        <details className="tax-products"><summary>{ct('byProduct')}</summary>
          <DataList entries={report.products.map(item => [t(item.kind), formatMoney(item.gross, 'VND')])}/>
        </details>
        {!report.entries.length && <p className="section-note">{ct('noRows')}</p>}
        {!profile && <p className="section-note">{ct('saveToExport')}</p>}
        {failed && <Notice tone="danger">{ct('pdfFailed')}</Notice>}
        <div className="split-actions">
          <button type="button" className="primary" disabled={busy || !profile || editing} onClick={pdf}><Download size={17}/>{t(busy ? 'loading' : 'downloadPdf')}</button>
          <button type="button" className="secondary" disabled={!report.entries.length} onClick={() => {
            downloadFile(taxTransactionsCsv(report, kind => tr('vi', kind)), 'text/csv;charset=utf-8', 'SAAT-Giao-dich-' + start + '-den-' + end + '.csv');
          }}><FileSpreadsheet size={17}/>{ct('csv')}</button>
        </div>
      </div>
    </Section>}
  </>;
}
