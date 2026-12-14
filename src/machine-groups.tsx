import {
  Car,
  ChevronDown,
  Coffee,
  Droplets,
  Fuel,
  Package,
  Snowflake,
  Soup,
  SprayCan,
  SquareParking,
  Store,
  WashingMachine,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './context';
import { groupMachines, type MachineCategory } from './fleet';
import type { Machine } from './models';
import { useScreenState } from './screen-state';
import { MachineCard } from './ui';

const categoryIcons: Record<MachineCategory, LucideIcon> = {
  water: Droplets,
  ice: Snowflake,
  coffee: Coffee,
  detergent: SprayCan,
  snack: Store,
  mini: Store,
  condom: Package,
  noodle: Soup,
  wash: WashingMachine,
  dryer: Wind,
  ev: Zap,
  bay: Car,
  vacuum: Wind,
  pump: Fuel,
  gate: SquareParking,
  other: Package,
};

type GroupState = Partial<Record<MachineCategory, { open: boolean; limit: number }>>;

export function MachineGroups({
  machines,
  label,
  pageSize,
}: {
  machines: Machine[];
  label: (category: MachineCategory) => string;
  pageSize: number;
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
        const { open = groups.length === 1, limit = pageSize } = preferences[category] ?? {};
        const save = (open: boolean, limit: number) =>
          setPreferences((previous) => ({ ...previous, [category]: { open, limit } }));
        return (
          <section className="card machine-group" key={category}>
            <h2>
              <button
                type="button"
                className="machine-group-title"
                aria-expanded={open}
                onClick={() => save(!open, limit)}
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
                {members.slice(0, limit).map((machine) => (
                  <MachineCard key={machine.id} machine={machine} actionable />
                ))}
                {limit < total && (
                  <button className="secondary full" onClick={() => save(true, limit + pageSize)}>
                    {t('more')} · {limit} / {total}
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
