import { useState, type FormEvent } from 'react';
import { Plus, Search, UserRound, UserRoundCog } from 'lucide-react';
import { useApp } from './context';
import { demoUsers, findDemoUser } from './demo-users';
import { emptyMachineTeam, machineRole, ownsMachine, updateMachineTeam } from './machine-access';
import type { Machine, MachineDelegatedRole } from './models';
import { Badge, ChevronRight, Empty, Field, IconTile, MachineName, Notice, Section } from './ui';

export function Team({ id }: { id?: string }) {
  const { data, state, t, go } = useApp();
  const [query, setQuery] = useState('');
  const teams = state.machineTeamsByMarket[state.market];
  if (id) {
    const machine = data.machines.find(item => item.id === id);
    return machine && ownsMachine(machine) ? <MachineTeamSettings machine={machine}/> : <Empty message={t('machineAccessRestricted')}/>;
  }

  const match = query.trim().toLocaleLowerCase();
  const machines = data.machines.filter(machine => (machine.name + ' ' + machine.id + ' ' + t(machine.kind)).toLocaleLowerCase().includes(match));
  return <>
    <div className="card pad stack compact">
      <strong>{t('manager')}</strong><p className="section-note">{t('machineManagerAccess')}</p>
      <strong>{t('viewer')}</strong><p className="section-note">{t('machineViewerAccess')}</p>
      <strong>{t('owner')}</strong><p className="section-note">{t('machineOwnerAccess')}</p>
    </div>
    <label className="search-field"><Search size={18}/><input aria-label={t('searchMachines')} placeholder={t('searchMachines')}
      value={query} onChange={event => setQuery(event.target.value)}/></label>
    {machines.length ? <div className="card grouped">
      {machines.map(machine => {
        const team = teams?.[machine.id] ?? emptyMachineTeam;
        const role = machineRole(machine);
        return <button type="button" className="row" key={machine.id}
          onClick={() => go((role === 'owner' ? 'team/' : 'machine/') + machine.id)}>
          <IconTile icon={role === 'owner' ? UserRoundCog : UserRound}/>
          <span className="row-content"><strong><MachineName machine={machine}/></strong>
            <small>{machine.id}{role === 'owner' && ' · ' + Number(Boolean(team.managerId)) + '/1 ' + t('manager') + ' · ' + team.viewerIds.length + ' ' + t('machineViewers')}</small>
          </span>
          {role !== 'owner' && <Badge code={role}/>}<ChevronRight size={15}/>
        </button>;
      })}
    </div> : <Empty/>}
  </>;
}

function MachineTeamSettings({ machine }: { machine: Machine }) {
  const { state, set, t, toast } = useApp();
  const [role, setRole] = useState<MachineDelegatedRole>();
  const market = state.market;
  const team = state.machineTeamsByMarket[market]?.[machine.id] ?? emptyMachineTeam;
  const manager = demoUsers.find(user => user.id === team.managerId);

  function revoke(role: MachineDelegatedRole, userId: string) {
    set(old => old.market === market ? {
      ...old, machineTeamsByMarket: updateMachineTeam(old.machineTeamsByMarket, market, machine, { type: 'revoke', role, userId }),
    } : old);
    toast(t('machineAccessRemoved'));
  }

  return <>
    <div className="card water-settings-title"><h2><MachineName machine={machine}/></h2><span>{machine.id}</span></div>
    <Section title={t('manager')} action={role !== 'manager' && <button className="text-button" onClick={() => setRole('manager')}>
      {manager ? t('replaceMachineManager') : <><Plus size={15}/>{t('addMachineManager')}</>}
    </button>}>
      <div className="card pad stack compact">
        <p className="section-note">{t('machineManagerAccess')}</p>
        {manager ? <TeamMember id={manager.id} onRemove={() => revoke('manager', manager.id)}/> : <small>{t('machineNoManager')}</small>}
      </div>
      {role === 'manager' && <MachineMemberSearch key="manager" role={role} machine={machine} onClose={() => setRole(undefined)}/>}
    </Section>
    <Section title={t('machineViewers')} action={role !== 'viewer' && <button className="text-button" onClick={() => setRole('viewer')}>
      <Plus size={15}/>{t('addMachineViewer')}
    </button>}>
      <div className="card pad stack compact">
        <p className="section-note">{t('machineViewerAccess')}</p>
        {team.viewerIds.length ? team.viewerIds.map(userId => <TeamMember key={userId} id={userId}
          onRemove={() => revoke('viewer', userId)}/>) : <small>{t('machineNoViewers')}</small>}
      </div>
      {role === 'viewer' && <MachineMemberSearch key="viewer" role={role} machine={machine} onClose={() => setRole(undefined)}/>}
    </Section>
  </>;
}

function TeamMember({ id, onRemove }: { id: string; onRemove: () => void }) {
  const { t } = useApp();
  const member = demoUsers.find(user => user.id === id);
  return <div className="toolbar">
    <div className="row-content"><strong>{member?.name ?? id}</strong>{member && <small>{member.phone}</small>}</div>
    <button type="button" className="text-button" aria-label={t('remove') + ' ' + (member?.name ?? id)} onClick={onRemove}>{t('remove')}</button>
  </div>;
}

function MachineMemberSearch({ role, machine, onClose }: { role: MachineDelegatedRole; machine: Machine; onClose: () => void }) {
  const { state, set, t, toast } = useApp();
  const [phone, setPhone] = useState('');
  const [searched, setSearched] = useState<string>();
  const user = searched === undefined ? undefined : findDemoUser(searched);
  const market = state.market;
  const team = state.machineTeamsByMarket[market]?.[machine.id] ?? emptyMachineTeam;
  const manager = demoUsers.find(member => member.id === team.managerId);
  const alreadyAssigned = user && (team.managerId === user.id || team.viewerIds.includes(user.id));

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearched(phone.trim());
  }

  function grant() {
    if (!user || alreadyAssigned) return;
    set(old => old.market === market ? {
      ...old, machineTeamsByMarket: updateMachineTeam(old.machineTeamsByMarket, market, machine, {
        type: 'grant', role, userId: user.id, currentManagerId: team.managerId,
      }),
    } : old);
    toast(t('machineAccessGranted'));
    onClose();
  }

  return <div className="card pad stack">
    <form className="stack compact" onSubmit={search}>
      <Field label={t('searchMemberPhone')}><input autoFocus required type="tel" inputMode="tel" maxLength={25} value={phone}
        onChange={event => { setPhone(event.target.value); setSearched(undefined); }}/></Field>
      <button className="secondary" type="submit"><Search size={16}/>{t('findMachineAccount')}</button>
    </form>
    <details>
      <summary>{t('demoDirectory')}</summary>
      <div className="stack compact">{demoUsers.map(item => <small key={item.id}>{item.name} · {item.phone}</small>)}</div>
    </details>
    {searched !== undefined && !user && <Notice>{t('machineUserNotFound')}</Notice>}
    {user && <div className="stack compact" aria-live="polite">
      <strong>{user.name}</strong><small>{user.phone} · {t(role)}</small>
      {alreadyAssigned ? <Notice>{t('machineMemberExists')}</Notice>
        : role === 'manager' && manager && <Notice>{t('machineManagerReplacement')} {manager.name}</Notice>}
    </div>}
    <div className="split-actions">
      <button type="button" className="secondary" onClick={onClose}>{t('cancel')}</button>
      <button type="button" className="primary" disabled={!user || alreadyAssigned} onClick={grant}>
        {t(role === 'manager' && manager ? 'replaceMachineManager' : 'confirmMachineAccess')}
      </button>
    </div>
  </div>;
}
