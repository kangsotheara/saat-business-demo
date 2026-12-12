import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Plus, UserRound } from 'lucide-react';
import { useApp } from './context';
import { displayDay, locale } from './i18n';
import type { Machine } from './models';
import { changeRevenueRecipients, demoRevenueUsers, findRevenueUser, notifySplitRecipient, revenueRecipientLimit, usesSplitGateway } from './revenue-sharing';
import { machineRevenueRecipients, storedRevenueRecipients } from './service';
import { DataList, Empty, Field, IconTile, MachineName, Notice, Section } from './ui';
import { parseFixedValue } from './water';

function SplitError({ message, onClose, action }: { message: string; onClose: () => void; action?: { label: string; run: () => void } }) {
  const { t } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="card pad split-error" aria-label={t('revenueSplit')} onCancel={event => {
    event.preventDefault();
    onClose();
  }}>
    <div className="stack">
      <Notice tone="danger">{message}</Notice>
      {action && <button type="button" className="primary" onClick={action.run}>{action.label}</button>}
      <button type="button" className="secondary" onClick={onClose}>{t('closeSplitMessage')}</button>
    </div>
  </dialog>;
}

export function MachineRevenueShare({ machine, viewerId }: { machine: Machine; viewerId?: string }) {
  const { state, go, t, lang } = useApp();
  const [editing, setEditing] = useState<string>();
  const [ownerError, setOwnerError] = useState(false);
  const recipients = machineRevenueRecipients(state, machine);
  const ready = usesSplitGateway(state.paymentGatewaySettings, machine.id);
  const cap = revenueRecipientLimit(machine);
  const allocated = recipients.reduce((sum, item) => sum + item.basisPoints, 0);
  const ownerPool = machine.share * 100;
  const format = new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 2 });
  const percent = (basisPoints: number) => format.format(basisPoints / 10000);

  if (viewerId !== undefined) {
    const share = recipients.find(item => item.userId === viewerId);
    const user = demoRevenueUsers.find(item => item.id === viewerId);
    if (!share || !user) return <Empty/>;
    return <>
      <Notice tone="info">{t('recipientReadOnly')}</Notice>
      <Section title={t('yourRevenueShare')}>
        <div className="card pad"><DataList entries={[
          [t('machine'), <MachineName machine={machine}/>], [user.name, percent(share.basisPoints)],
        ]}/><p className="section-note">{t(ready && user.asiaWeiLuy ? 'splitGrossBasis' : 'splitPaused')}</p></div>
        <button className="secondary" type="button" onClick={() => go('notifications/recipient/' + user.id)}>{t('notifications')}</button>
      </Section>
    </>;
  }

  return <Section title={t('revenueSplit')} action={allocated < cap && <button type="button" className="text-button" onClick={() => {
    if (ready) setEditing('');
    else setOwnerError(true);
  }}><Plus size={17}/>{t('addRecipient')}</button>}>
    <p className="section-note">{t(ready ? 'splitAsiaOnly' : 'splitOwnerNeedsAsia')}</p>
    <div className="card pad"><DataList entries={[
      [t('platformShare'), percent(10000 - ownerPool)],
      [t('mainOwnerShare'), percent(ownerPool - allocated)],
      [t('recipientsShare'), percent(allocated)],
      [t('platformSplitLimit'), percent(cap)],
    ]}/><p className="section-note">{t(!ready && allocated > 0 ? 'splitPaused' : 'splitGrossBasis')}</p></div>
    {recipients.length > 0 && <div className="card grouped">
      {recipients.map(item => <div className="water-recipient row" key={item.userId}>
        <IconTile icon={UserRound} color="mint"/>
        <div className="row-content"><strong>{demoRevenueUsers.find(user => user.id === item.userId)?.name ?? item.userId}</strong>
          <button className="plain-link" type="button" onClick={() => go('machine-settings/' + machine.id + '/' + item.userId)}>{t('recipientPreview')}</button>
        </div>
        <strong>{percent(item.basisPoints)}</strong>
        <button type="button" className="secondary" onClick={() => setEditing(item.userId)}>{t('editRecipientShare')}</button>
      </div>)}
    </div>}
    {editing !== undefined && <RecipientEditor key={editing} machine={machine} initialId={editing} onClose={() => setEditing(undefined)}/>}
    {ownerError && <SplitError message={t('splitOwnerNeedsAsia')} onClose={() => setOwnerError(false)}/>}
  </Section>;
}

function RecipientEditor({ machine, initialId, onClose }: {
  machine: Machine; initialId: string; onClose: () => void;
}) {
  const { state, set, today, go, t, toast, lang } = useApp();
  const recipients = machineRevenueRecipients(state, machine);
  const initialShare = recipients.find(item => item.userId === initialId);
  const [phone, setPhone] = useState('');
  const [selectedId, setSelectedId] = useState(initialId);
  const [value, setValue] = useState(initialShare ? String(initialShare.basisPoints / 100) : '');
  const [error, setError] = useState('');
  const [blockedUser, setBlockedUser] = useState<string>();
  const user = demoRevenueUsers.find(item => item.id === selectedId);
  const existing = recipients.find(item => item.userId === selectedId);

  function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = findRevenueUser(phone);
    setSelectedId('');
    setError('');
    if (!found) { setError(t('noRecipientMatch')); return; }
    if (!found.asiaWeiLuy) {
      set(old => ({ ...old, splitNotices: notifySplitRecipient(old.splitNotices, found.id, {
        machineId: machine.id, owner: old.ownerName || old.businessName, day: today,
      }) }));
      setBlockedUser(found.id);
      return;
    }
    setSelectedId(found.id);
    const saved = recipients.find(item => item.userId === found.id);
    setValue(saved ? String(saved.basisPoints / 100) : '');
  }

  function save(basisPoints: number | null) {
    if (!user || basisPoints === null || (basisPoints === 0 && !existing)) { setError(t('invalidSplitPercent')); return; }
    const recipient = { userId: user.id, basisPoints };
    const result = changeRevenueRecipients(machine, recipients, recipient, state.market, state.paymentGatewaySettings);
    if (!result.recipients) { setError(t(result.error)); return; }
    set(old => {
      const next = changeRevenueRecipients(machine, storedRevenueRecipients(old, machine), recipient, old.market, old.paymentGatewaySettings);
      return next.recipients ? { ...old, revenueRecipientsByMachine: { ...old.revenueRecipientsByMachine, [machine.id]: next.recipients } } : old;
    });
    toast(t('saved'));
    onClose();
  }

  const others = recipients.filter(item => item.userId !== selectedId).reduce((sum, item) => sum + item.basisPoints, 0);
  const remaining = new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 2 })
    .format((revenueRecipientLimit(machine) - others) / 10000);
  return <div className="card pad stack">
    {!initialId && <form className="stack" onSubmit={lookup}>
      <Field label={t('recipientPhone')}><input type="tel" autoComplete="off" placeholder="0000000002" maxLength={25} required value={phone}
        onChange={event => { setPhone(event.target.value); setSelectedId(''); setError(''); }}/></Field>
      <p className="section-note">{t('splitDemoAccounts')}</p>
      <button className="secondary" type="submit">{t('findRecipient')}</button>
    </form>}
    {user && <form className="stack" onSubmit={event => { event.preventDefault(); save(parseFixedValue(value, 2)); }}>
      <strong>{user.name}</strong>
      <Field label={t('recipientPercent')}><input inputMode="decimal" required maxLength={6} value={value} onChange={event => {
        setValue(event.target.value); setError('');
      }}/></Field>
      <p className="section-note">{t('recipientLimit')} {remaining}</p>
      <button className="primary" type="submit">{t('save')}</button>
      {existing && <button className="secondary danger-button" type="button" onClick={() => save(0)}>{t('removeRecipient')}</button>}
    </form>}
    {error && <p className="water-form-error" role="alert">{error}</p>}
    {blockedUser && <SplitError message={t('splitRecipientNeedsAsia') + ' ' + t('splitRecipientNotified')} onClose={() => setBlockedUser(undefined)}
      action={{ label: t('splitPreviewNotification'), run: () => go('notifications/recipient/' + blockedUser) }}/>}
    <button type="button" className="secondary" onClick={onClose}>{t('cancel')}</button>
  </div>;
}

export function RecipientNotifications({ viewerId }: { viewerId: string }) {
  const { state, data, set, t, lang } = useApp();
  const user = demoRevenueUsers.find(item => item.id === viewerId);
  if (state.market !== 'KH' || !user) return <Empty/>;
  const notices = state.splitNotices[viewerId] ?? [];
  return <>
    <Notice tone="info">{t('recipientPreview')} · {user.name}</Notice>
    {notices.length ? <div className="card grouped">
      {notices.map(notice => {
        const machine = data.machines.find(item => item.id === notice.machineId);
        return <div className="row" key={notice.machineId + '/' + notice.day}>
          <div className="row-content">
            <strong>{t('splitReceiverTitle')}</strong>
            <small>{notice.owner} · {machine ? <MachineName machine={machine}/> : notice.machineId} · {displayDay(lang, notice.day)}</small>
            <small>{t('splitReceiverMessage')}</small>
            {!notice.read && <button className="text-button" type="button" onClick={() => set(old => ({
              ...old, splitNotices: { ...old.splitNotices, [viewerId]: (old.splitNotices[viewerId] ?? []).map(item =>
                item.machineId === notice.machineId && item.day === notice.day ? { ...item, read: true } : item) },
            }))}>{t('markReadSplit')}</button>}
          </div>
        </div>;
      })}
    </div> : <Empty/>}
  </>;
}
