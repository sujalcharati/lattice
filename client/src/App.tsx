import { useLattice } from './hooks/useLattice.js';
import { Grid } from './components/Grid.js';
import { Leaderboard } from './components/Leaderboard.js';
import { StatusBar } from './components/StatusBar.js';

export default function App(): JSX.Element {
  const lattice = useLattice();
  const disabled = !lattice.you || !lattice.canClaim;

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <header className="mb-6 flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Lattice</h1>
        <p className="text-sm text-zinc-500">Click a tile. Claim it. Watch the world fill in.</p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <StatusBar
            status={lattice.status}
            you={lattice.you}
            onlineCount={lattice.onlineCount}
            cooldownUntil={lattice.cooldownUntil}
          />
          {lattice.config && (
            <Grid
              config={lattice.config}
              tiles={lattice.tiles}
              youId={lattice.you?.id ?? null}
              disabled={disabled}
              onClaim={lattice.claim}
            />
          )}
        </div>
        <aside>
          <Leaderboard entries={lattice.leaderboard} youId={lattice.you?.id ?? null} />
        </aside>
      </div>
    </div>
  );
}
