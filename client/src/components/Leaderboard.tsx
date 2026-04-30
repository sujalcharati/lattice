import type { LeaderboardEntry } from '../../../shared/protocol.js';

interface Props {
  entries: LeaderboardEntry[];
  youId: string | null;
}

export function Leaderboard({ entries, youId }: Props): JSX.Element {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-zinc-500 uppercase">
        Leaderboard
      </h2>
      {entries.length === 0 ? (
        <p className="text-sm text-zinc-400">No claims yet.</p>
      ) : (
        <ol className="space-y-1.5">
          {entries.map((e, i) => (
            <li
              key={e.userId}
              className={
                'flex items-center gap-2 text-sm ' +
                (e.userId === youId ? 'font-semibold' : '')
              }
            >
              <span className="w-5 text-right text-zinc-400 tabular-nums">{i + 1}</span>
              <span
                className="h-3 w-3 rounded-sm border border-black/10"
                style={{ backgroundColor: e.color }}
              />
              <span className="flex-1 truncate">{e.name}</span>
              <span className="tabular-nums text-zinc-600">{e.tileCount}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
