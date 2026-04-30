import { useEffect, useState } from 'react';
import type { User } from '../../../shared/protocol.js';
import type { ConnectionStatus } from '../lib/socket.js';

interface Props {
  status: ConnectionStatus;
  you: User | null;
  onlineCount: number;
  cooldownUntil: number;
}

export function StatusBar({ status, you, onlineCount, cooldownUntil }: Props): JSX.Element {
  const remaining = useCooldownRemaining(cooldownUntil);
  return (
    <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm shadow-sm">
      <div className="flex items-center gap-3">
        <StatusDot status={status} />
        {you ? (
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 rounded-sm border border-black/10"
              style={{ backgroundColor: you.color }}
            />
            <span className="font-medium">{you.name}</span>
          </div>
        ) : (
          <span className="text-zinc-400">Joining…</span>
        )}
      </div>
      <div className="flex items-center gap-4 tabular-nums text-zinc-600">
        <span>{onlineCount} online</span>
        <span className={remaining > 0 ? 'text-amber-600' : 'text-emerald-600'}>
          {remaining > 0 ? `${(remaining / 1000).toFixed(1)}s` : 'ready'}
        </span>
      </div>
    </div>
  );
}

function StatusDot({ status }: { status: ConnectionStatus }): JSX.Element {
  const color =
    status === 'open' ? 'bg-emerald-500'
    : status === 'connecting' ? 'bg-amber-500'
    : status === 'reconnecting' ? 'bg-amber-500 animate-pulse'
    : 'bg-zinc-400';
  return <span className={`h-2 w-2 rounded-full ${color}`} aria-label={status} />;
}

// Tick every 100ms while the cooldown is active so the UI counts down smoothly.
function useCooldownRemaining(until: number): number {
  const [remaining, setRemaining] = useState(() => Math.max(0, until - Date.now()));
  useEffect(() => {
    if (until <= Date.now()) { setRemaining(0); return; }
    const id = setInterval(() => {
      const left = Math.max(0, until - Date.now());
      setRemaining(left);
      if (left === 0) clearInterval(id);
    }, 100);
    return () => clearInterval(id);
  }, [until]);
  return remaining;
}
