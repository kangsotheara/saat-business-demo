import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Check, ChevronRight, ClipboardList, ImagePlus, Plus, Wrench, X } from 'lucide-react';
import { useScreenState } from './screen-state';
import { useApp } from './context';
import { canManageMachine } from './machine-access';
import { displayDay, displaySync } from './i18n';
import type { Machine, ServiceMessage, Ticket } from './models';
import { demoService, readPhoto } from './service';
import { demoTechnicians, isServiceClosed, serviceCategories, serviceCategoryLabel, serviceUpdates, updateServiceTicket, type ServiceAction } from './service-workflow';
import { Badge, DataList, Empty, Field, FilterBar, IconTile, LinkButton, MachineName, Notice, Section } from './ui';

export function MachineServiceLinks({ machineId }: { machineId: string }) {
  const { data, t, go } = useApp();
  const machine = data.machines.find(item => item.id === machineId);
  if (!machine || !canManageMachine(machine)) return null;
  return <div className="card pad split-actions service-machine-actions">
    <button type="button" className="secondary" onClick={() => go('service/new/' + machineId)}><Wrench size={16}/>{t('requestService')}</button>
    <button type="button" className="secondary" onClick={() => go('service/machine/' + machineId)}><ClipboardList size={16}/>{t('serviceHistory')}</button>
  </div>;
}

export function ServiceCenter({ machineId, history = false }: { machineId?: string; history?: boolean }) {
  const { data, state, t, go } = useApp();
  const [tab, setTab] = useScreenState('tab', history ? 'history' : 'open');
  const [scope, setScope] = useScreenState('scope', machineId ?? 'all');
  const machines = data.machines.filter(canManageMachine);
  const tickets = data.tickets.filter(ticket => (!ticket.machineId || machines.some(machine => machine.id === ticket.machineId)) && isServiceClosed(ticket) === (tab === 'history') &&
    (scope === 'all' || (scope === 'business' ? !ticket.machineId : scope === ticket.machineId)));

  return <>
    <button type="button" className="primary full" onClick={() => go('service/new' + (scope === 'all' ? '' : '/' + scope))}><Plus size={18}/>{t('newRequest')}</button>
    <FilterBar value={tab} onChange={setTab} options={[{ value: 'open', label: t('serviceOpen') }, { value: 'history', label: t('serviceHistory') }]}/>
    <Field label={t('serviceFilter')}>
      <select value={scope} onChange={event => setScope(event.target.value)}>
        <option value="all">{t('all')}</option>
        <option value="business">{t('serviceBusiness')}</option>
        {machines.map(machine => <option key={machine.id} value={machine.id}><MachineName machine={machine}/> · {machine.id}</option>)}
      </select>
    </Field>
    {tickets.length ? <div className="stack compact">{tickets.map(ticket => <ServiceRow key={ticket.id} ticket={ticket} to={'ticket/' + ticket.id}/>)}</div> :
      <Empty message={t(tab === 'history' ? 'serviceNoHistory' : 'serviceNoOpen')}/>}
    {tab === 'open' && <UpcomingService machines={machines.filter(machine => scope === 'all' || machine.id === scope)}/>}
    {tab === 'history' && ['all', 'business'].includes(scope) && state.support.length > 0 &&
      <Section title={t('supportHistory')}><div className="card pad stack">{state.support.map((item, index) => <p key={index}>{item}</p>)}</div></Section>}
  </>;
}

function UpcomingService({ machines }: { machines: readonly Machine[] }) {
  const { t, lang, go } = useApp();
  const upcoming = machines.filter(item => item.kind !== 'coffee')
    .flatMap(machine => machine.maintenance ? [{ machine, day: machine.maintenance.next }] : [])
    .sort((left, right) => left.day.localeCompare(right.day)).slice(0, 4);
  if (!upcoming.length) return null;
  return <Section title={t('upcoming')}><div className="card grouped">
    {upcoming.map(({ machine, day }) => <button className="row" type="button" key={machine.id} onClick={() => go('machine/' + machine.id)}>
      <IconTile icon={Wrench}/><span className="row-content"><strong><MachineName machine={machine}/></strong><small>{machine.id}</small></span>
      <strong>{displayDay(lang, day)}</strong><ChevronRight size={15}/>
    </button>)}
  </div></Section>;
}

function ServiceScope({ ticket }: { ticket: Ticket }) {
  const { data, t } = useApp();
  if (!ticket.machineId) return <>{t('serviceBusiness')}</>;
  const machine = data.machines.find(item => item.id === ticket.machineId);
  return machine ? <><MachineName machine={machine}/> · {ticket.machineId}</> : <>{ticket.machineId}</>;
}

function ServiceRow({ ticket, to }: { ticket: Ticket; to: string }) {
  const { t, lang, go } = useApp();
  return <button type="button" className="row card" onClick={() => go(to)}>
    <IconTile icon={Wrench} color={ticket.status === 'completed' ? 'mint' : 'blue'}/>
    <span className="row-content">
      <strong>{t(serviceCategoryLabel(ticket.category))}</strong>
      <small><ServiceScope ticket={ticket}/></small>
      <small>{ticket.id} · {displayDay(lang, ticket.day, true)}</small>
    </span>
    <Badge code={ticket.status}/><ChevronRight size={15}/>
  </button>;
}

const maxPhotos = 3;
function validPhotos(files: File[]) {
  return files.length <= maxPhotos && files.every(file => file.size <= 1024 * 1024 && file.type.startsWith('image/'));
}

function PhotoPreview({ file, onRemove, disabled }: { file: File; onRemove: () => void; disabled: boolean }) {
  const { t } = useApp();
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <div className="request-thumbnail">
    <img ref={image} alt={file.name}/>
    <button type="button" aria-label={t('remove') + ' ' + file.name} disabled={disabled} onClick={onRemove}>
      <X size={16} aria-hidden="true"/>
    </button>
  </div>;
}

export function ServiceRequest({ initial, reason }: { initial?: string; reason?: string | null }) {
  const { data, state, t, today, set, toast, go } = useApp();
  const machines = data.machines.filter(canManageMachine);
  const [scope, setScope] = useState<'machine' | 'business'>(initial === 'business' || !machines.length ? 'business' : 'machine');
  const [machineId, setMachine] = useState(initial !== 'business' ? initial ?? '' : '');
  const [category, setCategory] = useState(() => {
    const machine = machines.find(item => item.id === initial);
    return machine && reason && serviceCategories(machine.kind).includes(reason) ? reason : '';
  });
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const machine = machines.find(item => item.id === machineId);
  const categories = scope === 'business' || machine ? serviceCategories(scope === 'machine' ? machine?.kind : undefined) : [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !categories.includes(category) || description.trim().length < 5) return;
    if (!validPhotos(files)) {
      setError(t('photoError'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      const photos = await Promise.all(files.map(readPhoto));
      const id = demoService.makeId('SR');
      const ticket: Ticket = {
        id, ...(scope === 'machine' && { machineId }), category, day: today, status: 'pending', notes: description.trim(), photos,
        updates: [{ status: 'pending', actor: 'owner', at: new Date().toISOString() }],
      };
      const alertId = demoService.makeId('A');
      set(old => old.market === state.market ? {
        ...old, tickets: [ticket, ...old.tickets],
        alerts: old.preferences.noticeMachine ? [{
          id: alertId, category: 'service', code: 'requestSent', day: today, destination: 'ticket/' + id, context: ticket.machineId,
        }, ...old.alerts] : old.alerts,
      } : old);
      toast(t('requestSent'));
      go('ticket/' + id, { replace: true });
    } catch {
      setError(t('photoError'));
    } finally {
      setSaving(false);
    }
  }

  return <form className="card pad stack" onSubmit={submit}>
    <Field label={t('serviceScope')}><select value={scope} onChange={event => {
      setScope(event.target.value === 'business' ? 'business' : 'machine');
      setCategory('');
    }}>
      {machines.length > 0 && <option value="machine">{t('machine')}</option>}
      <option value="business">{t('serviceBusiness')}</option>
    </select></Field>
    {scope === 'machine' && <Field label={t('machine')}>
      <select required value={machineId} onChange={event => { setMachine(event.target.value); setCategory(''); }}>
        <option value="">{t('selectMachine')}</option>
        {machines.map(item => <option key={item.id} value={item.id}><MachineName machine={item}/> · {item.id}</option>)}
      </select>
    </Field>}
    <Field label={t('problem')}><select required value={category} disabled={!categories.length} onChange={event => setCategory(event.target.value)}>
      <option value="">{t('selectProblem')}</option>
      {categories.map(code => <option key={code} value={code}>{t(code)}</option>)}
    </select></Field>
    <Field label={t('description')}><textarea required minLength={5} maxLength={600} rows={4} value={description} onChange={event => setDescription(event.target.value)}/></Field>
    <div className="field request-photos">
      <div className="toolbar">
        <span id="request-photos-label">{t('photos')}</span>
        <span className="request-count" role="status">{files.length}/{maxPhotos}</span>
      </div>
      {files.length > 0 && <div className="photo-grid">
        {files.map((file, index) => <PhotoPreview key={index} file={file} disabled={saving} onRemove={() => {
          setFiles(files.filter((_, i) => i !== index));
          setError('');
        }}/>)}
      </div>}
      {files.length < maxPhotos && <label className="request-photo-picker">
        <input type="file" accept="image/*" multiple disabled={saving}
          aria-labelledby="request-photos-label request-add" aria-describedby="request-limit request-local"
          onChange={event => {
            const additions = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = '';
            if (!additions.length) return;
            const next = [...files, ...additions];
            if (!validPhotos(next)) { setError(t('photoError')); return; }
            setFiles(next);
            setError('');
          }}/>
        <span className="request-photo-icon"><ImagePlus size={21} aria-hidden="true"/></span>
        <span><strong id="request-add">{t('addPhotos')}</strong><small id="request-limit">{t('photoLimit')}</small></span>
      </label>}
      <p id="request-local" className="section-note">{t('photosHint')}</p>
      {error && <div role="alert"><Notice tone="danger">{error}</Notice></div>}
    </div>
    <button type="submit" className="primary" disabled={saving || !categories.length}>{saving ? t('loading') : t('submitRequest')}</button>
  </form>;
}

function useServiceAction(ticketId: string) {
  const { state, sampleTickets, set, today } = useApp();
  return (action: ServiceAction) => {
    const at = new Date().toISOString();
    const alertId = demoService.makeId('A');
    set(old => {
      if (old.market !== state.market) return old;
      const current = old.tickets.find(ticket => ticket.id === ticketId) ?? sampleTickets.find(ticket => ticket.id === ticketId);
      if (!current) return old;
      const next = updateServiceTicket(current, action, at);
      if (!next) return old;
      const notify = action.actor !== 'owner' && old.preferences.noticeMachine;
      return {
        ...old, tickets: [next, ...old.tickets.filter(ticket => ticket.id !== ticketId)],
        alerts: notify ? [{
          id: alertId, category: 'service', code: action.type === 'reply' ? 'serviceNewReply' : next.status,
          day: today, destination: 'ticket/' + ticketId, context: current.machineId,
        }, ...old.alerts] : old.alerts,
      };
    });
  };
}

export function TicketDetail({ id }: { id: string }) {
  const { data } = useApp();
  const ticket = data.tickets.find(item => item.id === id);
  if (!ticket || (ticket.machineId && !data.machines.some(machine => machine.id === ticket.machineId && canManageMachine(machine)))) return <Empty/>;
  return <TicketContent ticket={ticket}/>;
}

function TicketContent({ ticket, staff }: { ticket: Ticket; staff?: 'platform' | 'technician' }) {
  const { t, lang, data } = useApp();
  const change = useServiceAction(ticket.id);
  const [confirming, setConfirming] = useState(false);
  const machine = data.machines.find(item => item.id === ticket.machineId);
  const day = (stamp: string) => stamp.includes('T') ? displaySync(lang, stamp) : displayDay(lang, stamp, true);

  return <>
    <div className="card pad stack compact">
      <div className="toolbar"><strong>{ticket.id}</strong><Badge code={ticket.status}/></div>
      <DataList entries={[
        [t('serviceScope'), <ServiceScope ticket={ticket}/>], [t('problem'), t(serviceCategoryLabel(ticket.category))],
        [t('date'), displayDay(lang, ticket.day, true)],
        ...(ticket.technician ? [[t('technician'), ticket.technician] as [string, string]] : []),
        ...(machine ? [[t('warranty'), displayDay(lang, machine.warrantyUntil, true)] as [string, string]] : []),
      ]}/>
      {ticket.notes && <p className="service-description">{ticket.notes}</p>}
    </div>
    {staff && <ServiceStaffActions ticket={ticket} role={staff} change={change}/>}
    <Section title={t('timeline')}>
      <ol className="card pad timeline service-timeline">
        {serviceUpdates(ticket).map((update, index) => <li className="done" key={index}>
          <span><Check size={13} aria-hidden="true"/></span>
          <div><strong>{t(update.status)}</strong>
            {(update.at || update.actor) && <small>{[update.actor && t(update.actor), update.at && day(update.at)].filter(Boolean).join(' · ')}</small>}
            {update.note && <p>{update.note}</p>}
          </div>
        </li>)}
      </ol>
    </Section>
    {ticket.report && <Section title={t('serviceReport')}>
      <div className="card pad stack compact">
        <DataList entries={[
          [t('serviceChannel'), t(ticket.report.channel === 'remote' ? 'remote' : 'serviceOnsite')],
          [t('completed'), day(ticket.report.at)],
          [t('serviceReportBy'), ticket.report.author ?? t('platform')],
        ]}/>
        <p className="service-description">{t(ticket.report.summary)}</p>
      </div>
    </Section>}
    {(ticket.status === 'remote' || Boolean(ticket.messages?.length)) && <ServiceConversation
      messages={ticket.messages ?? []} onReply={ticket.status === 'remote' && staff !== 'technician' ? text => change({ actor: staff ?? 'owner', type: 'reply', text }) : undefined}/>}
    {ticket.photos?.length ? <Section title={t('photos')}><div className="photo-grid">
      {ticket.photos.map((src, index) => <img src={src} alt={t('photos') + ' ' + (index + 1)} key={index}/>)}
    </div></Section> : null}
    {!staff && ticket.status === 'pending' && <button type="button" className="secondary" onClick={() => setConfirming(true)}>{t('serviceCancel')}</button>}
    {confirming && ticket.status === 'pending' && <CancelServiceWarning onCancel={() => setConfirming(false)} onConfirm={() => {
      change({ actor: 'owner', type: 'cancel' });
      setConfirming(false);
    }}/>}
  </>;
}

function CancelServiceWarning({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  const { t } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="card pad split-error" aria-label={t('serviceCancel')} onCancel={event => { event.preventDefault(); onCancel(); }}>
    <div className="stack">
      <h2>{t('serviceCancel')}</h2><p>{t('serviceCancelWarning')}</p>
      <div className="split-actions">
        <button type="button" className="secondary" autoFocus onClick={onCancel}>{t('serviceKeep')}</button>
        <button type="button" className="primary" onClick={onConfirm}>{t('serviceConfirmCancel')}</button>
      </div>
    </div>
  </dialog>;
}

function ServiceConversation({ messages, onReply }: { messages: readonly ServiceMessage[]; onReply?: (text: string) => void }) {
  const { t, lang } = useApp();
  const [text, setText] = useState('');
  return <Section title={t('remote')}>
    <div className="card pad stack compact">
      {messages.map((message, index) => <div className="service-message" key={index}>
        <small>{t(message.actor)} · {displaySync(lang, message.at)}</small>
        <p className="service-description">{message.text}</p>
      </div>)}
      {onReply && <form className="stack compact" onSubmit={event => {
        event.preventDefault();
        if (text.trim()) { onReply(text); setText(''); }
      }}>
        <Field label={t('serviceMessage')}><textarea required value={text} maxLength={1200} rows={3} onChange={event => setText(event.target.value)}/></Field>
        <button type="submit" className="secondary">{t('send')}</button>
      </form>}
    </div>
  </Section>;
}

export function ServiceStaff({ view, id }: { view?: string; id?: string }) {
  const { data, t, go } = useApp();
  const role = view === 'technician' ? 'technician' : 'platform';
  const [technician, setTechnician] = useState('');
  const allTickets = role === 'platform' ? data.tickets : data.tickets.filter(ticket => ticket.technician &&
    (!technician || ticket.technician === technician));
  const ticket = id ? allTickets.find(item => item.id === id) : undefined;

  return <>
    <Notice tone="info">{t('serviceStaffDemo')}</Notice>
    <FilterBar value={role} onChange={next => go('service-staff/' + next)}
      options={[{ value: 'platform', label: t('platform') }, { value: 'technician', label: t('technician') }]}/>
    {ticket ? <>
      <LinkButton label={t('tickets')} to={'service-staff/' + role}/>
      <TicketContent key={ticket.id} ticket={ticket} staff={role}/>
    </> : <>
      {role === 'technician' && <Field label={t('technician')}>
        <select value={technician} onChange={event => setTechnician(event.target.value)}>
          <option value="">{t('all')}</option>
          {demoTechnicians.map(name => <option key={name}>{name}</option>)}
        </select>
      </Field>}
      <Section title={t('serviceOpen')}>
        {allTickets.some(item => !isServiceClosed(item)) ? <div className="stack compact">
          {allTickets.filter(item => !isServiceClosed(item)).map(item => <ServiceRow ticket={item} key={item.id} to={'service-staff/' + role + '/' + item.id}/>)}
        </div> : <Empty message={t('serviceNoOpen')}/>}
      </Section>
      {allTickets.some(isServiceClosed) && <Section title={t('serviceHistory')}><div className="stack compact">
        {allTickets.filter(isServiceClosed).map(item => <ServiceRow ticket={item} key={item.id} to={'service-staff/' + role + '/' + item.id}/>)}
      </div></Section>}
    </>}
  </>;
}

function ServiceStaffActions({ ticket, role, change }: {
  ticket: Ticket; role: 'platform' | 'technician'; change: (action: ServiceAction) => void;
}) {
  const { t } = useApp();
  const [technician, setTechnician] = useState('');
  const [summary, setSummary] = useState('');
  const [confirming, setConfirming] = useState(false);
  const { status } = ticket;
  const canDispatch = role === 'platform' && (status === 'accepted' || status === 'remote');
  const canReport = role === 'platform' ? status === 'remote' : status === 'repair' && Boolean(ticket.technician);

  return <>
    {role === 'platform' && status === 'pending' && <div className="split-actions">
      <button type="button" className="primary" onClick={() => change({ actor: 'platform', type: 'accept' })}>{t('serviceAccept')}</button>
      <button type="button" className="secondary" onClick={() => setConfirming(true)}>{t('serviceCancel')}</button>
    </div>}
    {confirming && status === 'pending' && <CancelServiceWarning onCancel={() => setConfirming(false)} onConfirm={() => {
      change({ actor: 'platform', type: 'cancel' });
      setConfirming(false);
    }}/>}
    {canDispatch && <div className="card pad stack compact">
      {status === 'accepted' && <button type="button" className="secondary" onClick={() => change({ actor: 'platform', type: 'online' })}>{t('serviceStartOnline')}</button>}
      <form className="stack compact" onSubmit={event => {
        event.preventDefault();
        if (technician) change({ actor: 'platform', type: 'assign', technician });
      }}>
        <Field label={t('technician')}><select required value={technician} onChange={event => setTechnician(event.target.value)}>
          <option value="">{t('serviceChooseTechnician')}</option>
          {demoTechnicians.map(name => <option key={name}>{name}</option>)}
        </select></Field>
        <button type="submit" className="primary" disabled={!technician}>{t('serviceAssign')}</button>
      </form>
    </div>}
    {role === 'technician' && status === 'assigned' && ticket.technician &&
      <button type="button" className="primary" onClick={() => {
        if (ticket.technician) change({ actor: 'technician', type: 'start', technician: ticket.technician });
      }}><ArrowRight size={16}/>{t('serviceStartWork')}</button>}
    {canReport && <Section title={t('serviceReport')}>
      <form className="card pad stack" onSubmit={event => {
        event.preventDefault();
        if (!summary.trim()) return;
        if (role === 'platform') change({ actor: 'platform', type: 'complete', text: summary });
        else if (ticket.technician) change({ actor: 'technician', type: 'complete', technician: ticket.technician, text: summary });
      }}>
        <Field label={t('serviceWorkSummary')}><textarea required rows={4} maxLength={1600} value={summary} onChange={event => setSummary(event.target.value)}/></Field>
        <button type="submit" className="primary" disabled={!summary.trim()}>{t('serviceComplete')}</button>
      </form>
    </Section>}
  </>;
}
