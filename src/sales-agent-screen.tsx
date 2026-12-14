import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CircleCheck,
  ClipboardList,
  Copy,
  Headset,
  Inbox,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  UserRoundPlus,
} from 'lucide-react';
import { useApp } from './context';
import {
  contactUrl,
  appointment,
  appointmentDelay,
  finishAppointment,
  personalAgent,
  requestAgent,
  agentInbox,
  type Agent,
} from './sales-agent';
import { storeText } from './store-copy';
import type { DemoState } from './service';
import type { Inquiry } from './workspaces';
import './sales-agent.css';

// Resume the demo appointment after refresh or returning to a different market.
export function useDemoAppointment(state: DemoState, set: (updater: (old: DemoState) => DemoState) => void) {
  const pending = appointment(state);
  useEffect(() => {
    if (!pending || pending.agentId) return;
    const due = pending.requestedAt + appointmentDelay;
    const timer = window.setTimeout(
      () => {
        const now = Math.max(Date.now(), due);
        set((old) =>
          old.market === pending.market && old.salesOwnerId === pending.ownerId
            ? finishAppointment(old, now)
            : old,
        );
      },
      Math.max(0, due - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [pending, set]);
}
function Portrait({ agent, pending }: { agent?: Agent; pending?: boolean }) {
  return (
    <span className="agent-portrait" aria-hidden="true">
      {agent ? (
        <span
          className="agent-photo"
          style={{ backgroundPosition: (agent.photo % 3) * 50 + '% ' + Math.floor(agent.photo / 3) * 100 + '%' }}
        />
      ) : pending ? (
        <LoaderCircle size={26} />
      ) : (
        <Headset size={26} />
      )}
    </span>
  );
}
export function AgentCard() {
  const { state, t, go } = useApp();
  const agent = personalAgent(state);
  const waiting = !!appointment(state) && !agent;
  return (
    <button className="card agent-link" onClick={() => go('sales-agent')}>
      <Portrait agent={agent} pending={waiting} />
      <span>
        <small>{t('salesAgent')}</small>
        <strong>{agent?.name ?? t(waiting ? 'salesPending' : 'salesRequest')}</strong>
      </span>
      {agent ? <MessageCircle size={21} /> : !waiting && <UserRoundPlus size={21} />}
    </button>
  );
}

export function Recipient() {
  const { state, t } = useApp();
  const agent = personalAgent(state);
  return (
    <div className="agent-recipient">
      <Portrait agent={agent} pending={!!appointment(state)} />
      <span>
        {agent ? (
          <>
            {t('salesTo')}
            <strong>{agent.name}</strong>
          </>
        ) : (
          t(appointment(state) ? 'salesQueue' : 'salesAuto')
        )}
      </span>
    </div>
  );
}

export function Delivery({ request }: { request: Inquiry }) {
  const { state, t, go } = useApp();
  if (!request.routing || (request.closed && !request.routing.agentId)) return null;
  const agent = personalAgent(state);
  const received = agent && agent.id === request.routing.agentId;
  return (
    <button type="button" className="agent-recipient" onClick={() => go('/sales-agent')}>
      {received ? <CircleCheck size={19} /> : <LoaderCircle size={19} />}
      <span>
        {t(received ? (request.routing.reviewed ? 'salesReviewed' : 'salesDelivered') : 'salesWaiting')}
        {received && <strong>{agent.name}</strong>}
      </span>
    </button>
  );
}

function ContactRow({
  channel,
  value,
  href,
  phone,
  position,
}: {
  channel: string;
  value: string;
  href?: string;
  phone?: string;
  position?: number;
}) {
  const { t, toast } = useApp();
  const [copied, change] = useState(false);
  const text = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => change(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      change(true);
      toast(t('salesCopied'));
    } catch {
      if (text.current) window.getSelection()?.selectAllChildren(text.current);
      toast(t('salesManual'));
    }
  }
  const label =
    channel === 'address'
      ? t('salesAddress')
      : channel === 'phone'
        ? t('salesPhone') + (position ? ' ' + position : '')
        : channel;
  return (
    <div className="agent-contact">
      <i data-channel={channel} aria-hidden="true">
        {channel === 'Telegram' ? (
          <Send size={20} />
        ) : channel === 'Facebook' ? (
          'f'
        ) : channel === 'Zalo' ? (
          'Zalo'
        ) : channel === 'phone' ? (
          <Phone size={20} />
        ) : channel === 'address' ? (
          <MapPin size={20} />
        ) : (
          <MessageCircle size={21} />
        )}
      </i>
      <div>
        <small>{label}</small>
        {href ? (
          <a
            className="agent-social"
            href={href}
            target={channel === 'phone' ? undefined : '_blank'}
            rel="noopener noreferrer"
          >
            <span ref={text}>{value}</span>
          </a>
        ) : (
          <span ref={text}>{value}</span>
        )}
        {phone && <span className="agent-number">{phone}</span>}
      </div>
      <button onClick={copy} aria-label={t('salesCopy') + ' · ' + label}>
        {copied ? <Check size={19} /> : <Copy size={17} />}
      </button>
    </div>
  );
}

export function AgentProfile() {
  const { state, t, set, go, lang } = useApp();
  const agent = personalAgent(state);
  const pending = !!appointment(state) && !agent;
  const l = storeText(lang);
  const count = agentInbox(state).length;
  function request() {
    const now = Date.now();
    set((old) => requestAgent(old, now));
  }
  return (
    <div className="agent-page">
      <section className="agent-banner" aria-live="polite">
        <Portrait agent={agent} pending={pending} />
        <div>
          <small>{t('salesRole')}</small>
          <h2>{agent?.name ?? t(pending ? 'salesPending' : 'salesRequest')}</h2>
        </div>
        <p>{agent ? t('salesAssigned') + ' ' + agent.name + '.' : t(pending ? 'salesQueue' : 'salesIntro')}</p>
      </section>
      {!agent && !pending && (
        <button className="primary" onClick={request}>
          <UserRoundPlus size={19} />
          {t('salesRequest')}
        </button>
      )}
      {agent && (
        <>
          <h2>{t('salesContact')}</h2>
          <section className="card agent-contacts">
            {agent.social.map((s) => (
              <ContactRow
                key={s.network}
                channel={s.network}
                value={s.value}
                href={contactUrl(s)}
                phone={s.phone}
              />
            ))}
            {agent.phones
              .slice(0, 3)
              .map(
                (phone, index) =>
                  phone && (
                    <ContactRow
                      key={phone}
                      channel="phone"
                      position={index + 1}
                      value={phone}
                      href={'tel:' + phone.replace(/\s/g, '')}
                    />
                  ),
              )}
            <ContactRow channel="address" value={agent.address} />
          </section>
        </>
      )}
      <button className="secondary" onClick={() => go('store/requests')}>
        <ClipboardList size={19} />
        {l('requests')}
      </button>
      <p className="agent-demo">{t('salesDemo')}</p>
      {agent && (
        <button className="agent-inbox" onClick={() => go('store/agent-inbox')}>
          <Inbox size={18} />
          {t('salesInbox')} ({count})
        </button>
      )}
    </div>
  );
}
