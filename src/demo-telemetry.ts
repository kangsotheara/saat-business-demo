import { useEffect, useState } from 'react';
import type { Machine } from './models';

export function useDemoTelemetry(machine: Machine) {
  const [updated, setUpdated] = useState(Date.now);
  const online = machine.status === 'online';
  useEffect(() => {
    if (!online) return;
    const timer = window.setInterval(() => setUpdated(Date.now()), 2000);
    return () => window.clearInterval(timer);
  }, [online]);
  return {
    seconds: Math.floor(updated / 1000),
    stamp: online ? new Date(updated).toISOString() : machine.lastSync,
  };
}
