import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from './context';
import { canManageMachine } from './machine-access';
import { translate } from './i18n';
import type { Machine } from './models';
import { register, transfer, businessFor } from './portfolio';
import {minuteLabel} from './data';
import { demoService } from './service';
import { Empty, Field, LocationName, MachineCard, MachineName, MapPin, Section } from './ui';

function NewLocationForm({ onCreate, onCancel }: { onCreate: (id: string) => void; onCancel: () => void }) {
  const { data, set, t } = useApp();
  const [error, setError] = useState('');

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get('name') ?? '').trim();
    const address = String(fields.get('address') ?? '').trim();
    if (!name) {
      setError(t('locationNameRequired'));
      return;
    }
    const duplicate = data.locations.some(location =>
      [location.name, location.km].some(alias => alias.toLocaleLowerCase() === name.toLocaleLowerCase()) &&
      location.address.some(value => value?.toLocaleLowerCase() === address.toLocaleLowerCase())
    );
    if (duplicate) {
      setError(t('locationExists'));
      return;
    }
    const location = { id: demoService.makeId('LOC'), name, km: name, address: [address, address] as const };
    set(old => ({ ...old, customLocations: [...old.customLocations, location] }));
    onCreate(location.id);
  }

  return <form className="card pad stack" onSubmit={save} aria-label={t('newLocation')}>
    <Field label={t('locationName')}><input name="name" required maxLength={80} autoFocus /></Field>
    <Field label={t('locationAddress')}><input name="address" maxLength={180} /></Field>
    {error && <p className="section-note" role="alert">{error}</p>}
    <div className="split-actions">
      <button type="button" className="secondary" onClick={onCancel}>{t('cancel')}</button>
      <button type="submit" className="primary">{t('save')}</button>
    </div>
  </form>;
}

function MachineAssignment({ locationId }: { locationId: string }) {
  const { data, set, t, toast,today,operationTime } = useApp();
  const [machineId, setMachineId] = useState('');
  const candidates = data.machines.filter(machine => machine.location === null && !machine.delegatedRole);
  const selected = candidates.find(machine => machine.id === machineId);
  if (candidates.length === 0) {
    return data.machines.length > 0 ? <p className="section-note">{t('noUnassignedMachines')}</p> : null;
  }

  function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    set(old=>transfer(old,selected,businessFor(register(old),selected),locationId,today+'T'+minuteLabel(operationTime.minute)));
    setMachineId('');
    toast(t('machineLocationSaved'));
  }

  return <form className="card pad stack" onSubmit={assign}>
    <Field label={t('addMachineToLocation')}>
      <select value={machineId} onChange={event => setMachineId(event.target.value)}>
        <option value="">{t('selectMachine')}</option>
        {candidates.map(machine => <option key={machine.id} value={machine.id}>
          <MachineName machine={machine}/> · {machine.id}
        </option>)}
      </select>
    </Field>
    <button type="submit" className="primary" disabled={!selected}>
      {t('addMachineToLocation')}
    </button>
  </form>;
}

export function LocationMap({ machines }: { machines?: Machine[] }) {
  const { fleet } = useApp();
  const { data, lang, set, t, toast,today,operationTime } = useApp();
  const [selection, setSelection] = useState<string | null>();
  const [creating, setCreating] = useState(false);
  const visible = machines ?? data.machines;
  const firstLocation = data.locations.find(location => visible.some(machine => machine.location === location.id)) ?? data.locations[0];
  const location = selection === undefined ? firstLocation : data.locations.find(item => item.id === selection);
  const locationId = location?.id ?? null;
  const local = visible.filter(machine => machine.location === locationId);
  const assignments = data.machines.filter(machine => machine.location === locationId);
  const address = location && translate(lang, location.address);

  function remove(machine: Machine) {
    if (machine.delegatedRole) return;
    setSelection(locationId);
    set(old=>transfer(old,machine,businessFor(register(old),machine),null,today+'T'+minuteLabel(operationTime.minute)));
    toast(t('machineLocationSaved'));
  }

  return <>
    {data.locations.some(item => item.pin) && <div className="map-illustration card" aria-label={t('mapNote')}>
      <div className="map-grid" aria-hidden="true"/><div className="map-river" aria-hidden="true"/><div className="map-park" aria-hidden="true"/>
      <span className="map-caption">{t('mapNote')}</span>
      {data.locations.map(item => {
        if (!item.pin) return null;
        const atLocation = visible.filter(machine => machine.location === item.id);
        const offline = atLocation.length > 0 && atLocation.every(machine => machine.status === 'offline');
        const flagged = atLocation.some(machine => fleet.issues.has(machine.id));
        const tone = !atLocation.length ? ' neutral' : offline ? ' red' : flagged ? ' amber' : '';
        return <button type="button" key={item.id} className={'map-marker' + tone + (item.id === locationId ? ' current' : '')}
          style={{ left: item.pin.x + '%', top: item.pin.y + '%' }}
          aria-label={`${lang === 'km' ? item.km : item.name}, ${atLocation.length} ${t('machines')}`}
          aria-pressed={item.id === locationId} onClick={() => setSelection(item.id)}>
          <MapPin size={17}/><b>{atLocation.length}</b>
        </button>;
      })}
      {location?.pin && <span className="map-label"><LocationName id={locationId}/></span>}
    </div>}
    <Section title={t('locations')} action={<button type="button" className="text-button" aria-expanded={creating} onClick={() => setCreating(open => !open)}>
      <Plus size={17}/>{t('newLocation')}
    </button>}>
      {creating && <NewLocationForm onCancel={() => setCreating(false)} onCreate={id => {
        setSelection(id);
        setCreating(false);
        toast(t('locationCreated'));
      }}/>}
      <Field label={t('locationFilter')}>
        <select value={locationId ?? ''} onChange={event => setSelection(event.target.value || null)}>
          {data.locations.map(item => <option key={item.id} value={item.id}>
            {lang === 'km' ? item.km : item.name} ({data.machines.filter(machine => machine.location === item.id).length})
          </option>)}
          <option value="">{t('unassignedLocation')} ({data.machines.filter(machine => machine.location === null).length})</option>
        </select>
      </Field>
      {address && <p className="section-note"><MapPin size={14}/>{address}</p>}
      {location && <MachineAssignment key={location.id} locationId={location.id}/>}
      {local.length ? <div className="stack compact">{local.map(machine => <div className="card location-machine" key={machine.id}>
        <MachineCard machine={machine}/>
        {location && !machine.delegatedRole && <button type="button" className="text-button location-remove" aria-label={`${t('removeFromLocation')} · ${machine.id}`} onClick={() => remove(machine)}>
          {t('removeFromLocation')}
        </button>}
      </div>)}</div> : <Empty message={t(assignments.length ? 'locationFilterEmpty' : location ? 'noLocationMachines' : data.machines.length ? 'noUnassignedMachines' : 'emptyText')}/>}
    </Section>
  </>;
}
