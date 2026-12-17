import { ChevronDown } from 'lucide-react';
import { categoryIcons } from './machine-icons';
import { useApp } from './context';
import { groupMachines, type MachineCategory } from './fleet';
import type { Machine } from './models';
import { useScreenState } from './screen-state';
import { MachineCard } from './ui';

const previewSize = 2;
type GroupState = Partial<Record<MachineCategory, { open: boolean }>>;

export function MachineGroups({
  machines,
  label,
  onViewMore,
}: {
  machines: Machine[];
  label: (category: MachineCategory) => string;
  onViewMore: (category: MachineCategory) => void;
}) {
  const { fleet, t } = useApp();
  const groups = groupMachines(machines, fleet.issues);
  const [preferences, setPreferences] = useScreenState<GroupState>('machineGroups', {});
  return (
    <div className="stack compact">
      {groups.map(({ category, machines: members, online, attention }) => {
        const Icon = categoryIcons[category];
        const total = members.length;
        const offline = total - online;
        const { open = groups.length === 1 } = preferences[category] ?? {};
        const save = (open: boolean) =>
          setPreferences((previous) => ({ ...previous, [category]: { open } }));
        return (
          <section className="card machine-group" key={category}>
            <h2>
              <button
                type="button"
                className="machine-group-title"
                aria-expanded={open}
                onClick={() => save(!open)}
              >
                <span className={'machine-symbol symbol-' + category}>
                  <Icon size={23} aria-hidden="true" />
                </span>
                <span className="machine-group-info">
                  <strong>
                    {label(category)} <span className="machine-count">{total}</span>
                  </strong>
                  <span className="machine-group-status">
                    <span>
                      {t('online')} {online}
                    </span>
                    {offline > 0 && (
                      <span className="group-offline">
                        {t('offline')} {offline}
                      </span>
                    )}
                    {attention > 0 && (
                      <span className="group-attention">
                        {t('attention')} {attention}
                      </span>
                    )}
                  </span>
                </span>
                <ChevronDown size={19} aria-hidden="true" />
              </button>
            </h2>
            {open && (
              <div className="stack compact machine-group-items">
                {members.slice(0, previewSize).map((machine) => (
                  <MachineCard key={machine.id} machine={machine} actionable />
                ))}
                {previewSize < total && (
                  <button type="button" className="secondary full machine-view-more"
                    aria-label={t('viewMore') + ' · ' + label(category)}
                    onClick={() => onViewMore(category)}>
                    {t('viewMore')}
                  </button>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
