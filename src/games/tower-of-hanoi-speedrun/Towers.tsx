// Papan Menara: tiga tiang berisi cakram dari bawah ke atas, angka dan warna sama-sama menandai ukuran.
import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { TOWER_COUNT, discColor, topDisc } from './logic';
import type { Shake } from './logic';

interface TowersProps {
  towers: readonly number[][];
  cursor: number;
  selected: number | null;
  shake: Shake | null;
  disabled: boolean;
  solved: boolean;
  onTowerClick: (index: number) => void;
}

const TOWER_INDICES: readonly number[] = Array.from({ length: TOWER_COUNT }, (_, index) => index);

export function Towers({ towers, cursor, selected, shake, disabled, solved, onTowerClick }: TowersProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const lastCursorRef = useRef(cursor);

  // Kursor papan ketik: bila fokus sedang di dalam papan, fokus ikut pindah ke tiang kursor.
  useEffect(() => {
    const board = boardRef.current;
    const moved = lastCursorRef.current !== cursor;
    lastCursorRef.current = cursor;
    if (!board || !moved || !board.contains(document.activeElement)) return;
    board.querySelector<HTMLButtonElement>(`[data-tower="${cursor}"]`)?.focus();
  }, [cursor]);

  return (
    <div
      ref={boardRef}
      className="menara-board"
      data-solved={solved ? 'true' : 'false'}
      role="group"
      aria-label="Tiga tiang Menara Hanoi"
    >
      {TOWER_INDICES.map((index) => {
        const tower = towers[index] ?? [];
        const top = topDisc(tower);
        const isSelected = selected === index;
        const isCursor = cursor === index;
        const isShake = shake?.tower === index;
        // Tiang berisi cakram dari bawah ke atas; kolom dibalik oleh CSS sehingga isi array pertama (terbesar) di bawah.
        const discs = tower;
        return (
          <button
            key={index}
            type="button"
            className="menara-tower"
            data-tower={index}
            data-selected={isSelected ? 'true' : 'false'}
            data-cursor={isCursor ? 'true' : 'false'}
            data-shake={isShake ? 'true' : 'false'}
            aria-pressed={isSelected}
            aria-label={`Tiang ${index + 1}, ${tower.length} cakram${top !== null ? `, teratas cakram ${top}` : ', kosong'}`}
            disabled={disabled}
            onClick={() => onTowerClick(index)}
          >
            <span className="menara-stack" aria-hidden="true">
              {discs.map((disc) => {
                const color = discColor(disc);
                const style = {
                  '--disc-bg': color.bg,
                  '--disc-ink': color.ink,
                  '--disc-size': `${28 + disc * 8}%`,
                } as CSSProperties;
                return (
                  <span key={`${disc}-${index}`} className="menara-disc" data-disc={disc} style={style}>
                    <span className="menara-disc-num">{disc}</span>
                  </span>
                );
              })}
            </span>
            <span className="menara-rod" aria-hidden="true" />
            <span className="menara-base" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
