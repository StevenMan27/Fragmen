// Papan Sirkuit: ubin pipa SVG yang berputar 90 derajat searah jarum jam, dengan kursor papan ketik dan fokus mengikuti.
import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { TYPE_NAMES, openings, rotatableCount, tileAt } from './logic';
import type { Dir, Level, TileType } from './logic';

interface BoardProps {
  level: Level;
  rots: readonly number[];
  powered: readonly boolean[];
  cursor: number;
  locked: boolean;
  solved: boolean;
  shake: { index: number; nonce: number } | null;
  onTileClick: (index: number) => void;
}

interface TurnCache { levelId: string; rots: number[]; turns: number[] }

// Ujung gambar garis pipa untuk setiap jenis, selalu dari tengah ke tepi kotak 100 x 100.
const EDGE_POINT: Record<Dir, readonly [number, number]> = { N: [50, 0], E: [100, 50], S: [50, 100], W: [0, 50] };
const DIR_ORDER: readonly Dir[] = ['N', 'E', 'S', 'W'];
const OPPOSITE: Record<Dir, Dir> = { N: 'S', E: 'W', S: 'N', W: 'E' };
const STEP: Record<Dir, readonly [number, number]> = { N: [-1, 0], E: [0, 1], S: [1, 0], W: [0, -1] };
// Jenis yang putarannya bisa dihitung maju terus tanpa melompat saat 270 derajat kembali ke 0.
function isTurnable(type: TileType): boolean {
  return type === 'straight' || type === 'corner' || type === 'tee' || type === 'end';
}
function nextTurns(cache: TurnCache, level: Level, rots: readonly number[]): TurnCache {
  const sameLevel = cache.levelId === level.id && cache.turns.length === level.tiles.length;
  const turns = level.tiles.map((_letter, index) => {
    const rot = rots[index] ?? 0;
    if (!isTurnable(tileAt(level, index, rot).type)) return 0;
    if (!sameLevel) return rot;
    const prev = cache.rots[index] ?? 0;
    const turn = cache.turns[index] ?? 0;
    if (rot === (prev + 1) % 4) return turn + 1;
    return rot === prev ? turn : rot;
  });
  return { levelId: level.id, rots: rots.slice(), turns };
}

// Lengan sumber hanya digambar ke sisi yang benar-benar ditunjuk oleh pipa tetangga, jadi tidak ada ujung menggantung.
function sourceArms(level: Level, rots: readonly number[], index: number): Dir[] {
  const row = Math.floor(index / level.cols);
  const col = index % level.cols;
  return DIR_ORDER.filter((dir) => {
    const nr = row + STEP[dir][0];
    const nc = col + STEP[dir][1];
    if (nr < 0 || nr >= level.rows || nc < 0 || nc >= level.cols) return false;
    const next = nr * level.cols + nc;
    const tile = tileAt(level, next, rots[next] ?? 0);
    return openings(tile).includes(OPPOSITE[dir]);
  });
}

function PipeShape({ type, arms }: { type: TileType; arms: readonly Dir[] }) {
  if (type === 'source') {
    return (
      <svg className="sirkuit-pipe-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        {arms.map((dir) => {
          const [x, y] = EDGE_POINT[dir];
          return <line key={dir} className="sirkuit-source-arm" x1="50" y1="50" x2={x} y2={y} />;
        })}
        <circle className="sirkuit-source-core" cx="50" cy="50" r="27" />
        <circle className="sirkuit-source-ring" cx="50" cy="50" r="33" />
        <path className="sirkuit-source-bolt" d="M57 29 L37 54 H48 L43 71 L64 45 H53 Z" />
      </svg>
    );
  }
  if (type === 'empty') {
    return (
      <svg className="sirkuit-pipe-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle className="sirkuit-void" cx="50" cy="50" r="5" />
      </svg>
    );
  }
  // Gambar selalu dalam orientasi dasar; putaran ubin diurus oleh pembungkus .sirkuit-turn di sekeliling SVG.
  const dirs = openings({ type, rot: 0, fixed: false });
  return (
    <svg className="sirkuit-pipe-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {dirs.map((dir) => {
        const [x, y] = EDGE_POINT[dir];
        return <line key={dir} className="sirkuit-pipe" x1="50" y1="50" x2={x} y2={y} />;
      })}
      <circle className="sirkuit-hub" cx="50" cy="50" r="7" />
    </svg>
  );
}

export function Board({ level, rots, powered, cursor, locked, solved, shake, onTileClick }: BoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const turnRef = useRef<TurnCache>({ levelId: '', rots: [], turns: [] });
  const lastCursorRef = useRef(cursor);
  const cache = nextTurns(turnRef.current, level, rots);
  turnRef.current = cache;
  const cols = level.cols;
  const rows = level.rows;
  const total = level.tiles.length;
  const active = rotatableCount(level);

  // Saat fokus sedang di dalam papan, kursor yang bergerak lewat panah ikut memindahkan fokus.
  useEffect(() => {
    const board = boardRef.current;
    const moved = lastCursorRef.current !== cursor;
    lastCursorRef.current = cursor;
    if (!board || !moved || !board.contains(document.activeElement)) return;
    const target = board.querySelector<HTMLButtonElement>(`[data-index="${cursor}"]`);
    if (target && document.activeElement !== target) target.focus({ preventScroll: true });
  }, [cursor]);

  const style = {
    '--sirkuit-cols': cols,
    '--sirkuit-rows': rows,
    '--sirkuit-max': `${Math.min(480, cols * 92)}px`,
  } as CSSProperties;

  return (
    <div
      ref={boardRef}
      className="sirkuit-board"
      style={style}
      role="group"
      aria-label={`Papan sirkuit ${cols} kali ${rows}, ${active} pipa bisa diputar`}
      data-solved={solved ? 'true' : 'false'}
      data-cols={cols}
    >
      {Array.from({ length: total }, (_, index) => {
        const rot = rots[index] ?? 0;
        const tile = tileAt(level, index, rot);
        const on = powered[index] === true;
        const isCursor = index === cursor;
        const isShake = shake?.index === index;
        const turn = cache.turns[index] ?? 0;
        const common = {
          'data-index': index,
          'data-type': tile.type,
          'data-rot': rot,
          'data-powered': on ? 'true' : 'false',
          'data-cursor': isCursor ? 'true' : 'false',
          'data-solved': solved ? 'true' : 'false',
        };
        const body = (
          <span
            key={isShake && shake ? `shake-${shake.nonce}` : 'steady'}
            className="sirkuit-tile-body"
            data-shake={isShake ? 'true' : 'false'}
            aria-hidden="true"
          >
            <span className="sirkuit-turn" style={{ transform: `rotate(${turn * 90}deg)` }}>
              <PipeShape type={tile.type} arms={sourceArms(level, rots, index)} />
            </span>
          </span>
        );
        if (tile.fixed) {
          const fixedLabel = tile.type === 'source'
            ? `Sumber daya, pipa ${index + 1}`
            : `Petak kosong, pipa ${index + 1}`;
          return (
            <div key={index} className="sirkuit-tile" role="img" aria-label={fixedLabel} {...common}>
              {body}
            </div>
          );
        }
        return (
          <button
            key={index}
            type="button"
            className="sirkuit-tile"
            tabIndex={isCursor ? 0 : -1}
            disabled={locked}
            aria-label={`Pipa ${index + 1}, ${TYPE_NAMES[tile.type]}, ${rot * 90} derajat${on ? ', menyala' : ''}`}
            onClick={() => onTileClick(index)}
            {...common}
          >
            {body}
          </button>
        );
      })}
    </div>
  );
}
