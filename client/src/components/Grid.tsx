// Renders the grid as DOM cells. Fine up to ~5000 tiles; switch to a
// <canvas> renderer if you push the grid larger or add cursor overlays.

import type { GridConfig, Tile, TileId } from '../../../shared/protocol.js';

interface Props {
  config: GridConfig;
  tiles: Tile[];
  youId: string | null;
  disabled: boolean;
  onClaim: (id: TileId) => void;
}

export function Grid({ config, tiles, youId, disabled, onClaim }: Props): JSX.Element {
  return (
    <div
      className="grid gap-px bg-zinc-200 p-px rounded-lg shadow-inner select-none"
      style={{
        gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
        aspectRatio: `${config.cols} / ${config.rows}`,
      }}
    >
      {tiles.map(tile => {
        const owned = tile.ownerId !== null;
        const mine = tile.ownerId === youId;
        return (
          <button
            key={tile.id}
            type="button"
            disabled={disabled}
            onClick={() => onClaim(tile.id)}
            className={
              'transition-colors duration-150 ' +
              (owned ? 'hover:opacity-80' : 'bg-white hover:bg-zinc-100') +
              (disabled ? ' cursor-not-allowed' : ' cursor-pointer') +
              (mine ? ' ring-1 ring-inset ring-black/20' : '')
            }
            style={{ backgroundColor: tile.color ?? undefined }}
            aria-label={`tile ${tile.id}${owned ? ' owned' : ''}`}
          />
        );
      })}
    </div>
  );
}
