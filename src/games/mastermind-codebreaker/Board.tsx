// Papan 10 x 4 dan palet Kode: setiap pin memakai ikon dan huruf, bukan warna saja.
import { useEffect, useRef } from 'react';
import type { CSSProperties, MouseEvent } from 'react';
import { Check, Minus } from 'lucide-react';
import { MAX_GUESSES, PALETTE, PEG_COUNT, colorAt, colorLetter, colorName, feedbackText, guessText } from './logic';
import type { GameState } from './logic';

const ROW_IDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const PIN_IDS = [0, 1, 2, 3] as const;

// Klik pointer melepas fokus dari tombol agar Enter berikutnya mengirim tebakan; aktivasi papan ketik tetap memegang fokus.
export function releasePointerFocus(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) event.currentTarget.blur();
}

export function pegStyle(color: number): CSSProperties {
  const peg = colorAt(color);
  return { '--kode-peg': peg?.bg ?? 'var(--paper-3)', '--kode-ink': peg?.ink ?? 'var(--ink-1)' } as CSSProperties;
}

export function Peg({ color }: { color: number }) {
  return (
    <span className="kode-peg" style={pegStyle(color)} aria-hidden="true">
      <span className="kode-peg-letter">{colorLetter(color)}</span>
    </span>
  );
}

export function Pin({ kind }: { kind: 'black' | 'white' | 'empty' }) {
  return (
    <span className="kode-pin" data-kind={kind} aria-hidden="true">
      {kind === 'black' ? <Check size={11} strokeWidth={3.4} /> : null}
      {kind === 'white' ? <Minus size={11} strokeWidth={3.4} /> : null}
    </span>
  );
}

function pinKind(index: number, black: number, white: number): 'black' | 'white' | 'empty' {
  if (index < black) return 'black';
  if (index < black + white) return 'white';
  return 'empty';
}

interface SlotButtonProps {
  col: number;
  color: number | undefined;
  selected: boolean;
  next: boolean;
  onSlot: (index: number) => void;
}

function SlotButton({ col, color, selected, next, onSlot }: SlotButtonProps) {
  const filled = color !== undefined;
  const label = filled
    ? `Slot ${col + 1}: ${colorName(color)}${selected ? ', terpilih' : ''}. Klik untuk ${selected ? 'melepas pilihan' : 'mengganti'}.`
    : `Slot ${col + 1}: kosong.`;
  return (
    <button
      type="button"
      className="kode-slot kode-slot-live"
      data-filled={filled ? 'true' : 'false'}
      data-selected={selected ? 'true' : 'false'}
      data-next={next ? 'true' : 'false'}
      aria-label={label}
      aria-pressed={selected}
      onClick={(event) => {
        releasePointerFocus(event);
        onSlot(col);
      }}
    >
      {filled ? <Peg key={color} color={color} /> : <span className="kode-slot-empty" aria-hidden="true" />}
    </button>
  );
}

function describeRow(index: number, state: GameState, active: boolean): string {
  const row = state.guesses[index];
  if (row) return `Tebakan ${index + 1}: ${guessText(row.colors)}. ${feedbackText(row)}.`;
  if (active) {
    const filled = state.current.length > 0 ? `${guessText(state.current)}. ${state.current.length} dari ${PEG_COUNT} slot terisi.` : 'kosong.';
    return `Baris aktif, tebakan ${index + 1}: ${filled}`;
  }
  return `Baris ${index + 1}: kosong.`;
}

interface BoardProps {
  state: GameState;
  calm: boolean;
  shaking: boolean;
  onSlot: (index: number) => void;
}

export function Board({ state, calm, shaking, onSlot }: BoardProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLLIElement>(null);
  const activeIndex = state.status === 'playing' ? state.guesses.length : -1;

  // Jaga baris aktif tetap terlihat di dalam papan yang bisa digulir.
  useEffect(() => {
    const wrap = wrapRef.current;
    const row = activeRef.current;
    if (!wrap || !row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (top < wrap.scrollTop) {
      wrap.scrollTo({ top: Math.max(0, top - 8), behavior: calm ? 'auto' : 'smooth' });
    } else if (bottom > wrap.scrollTop + wrap.clientHeight) {
      wrap.scrollTo({ top: bottom - wrap.clientHeight + 8, behavior: calm ? 'auto' : 'smooth' });
    }
  }, [activeIndex, state.guesses.length, state.status, calm]);

  return (
    <div ref={wrapRef} className="kode-board-wrap">
      <ol
        className="kode-board"
        aria-label={`Papan tebakan, ${MAX_GUESSES} baris, ${PEG_COUNT} slot warna`}
        data-status={state.status}
        data-shake={shaking ? 'true' : 'false'}
      >
        {ROW_IDS.map((rowIndex) => {
          const row = state.guesses[rowIndex];
          const active = rowIndex === activeIndex;
          const solved = row?.black === PEG_COUNT;
          return (
            <li
              key={rowIndex}
              ref={active ? activeRef : undefined}
              className="kode-row"
              data-active={active ? 'true' : 'false'}
              data-solved={solved ? 'true' : 'false'}
              data-latest={row && rowIndex === state.guesses.length - 1 ? 'true' : 'false'}
              aria-label={describeRow(rowIndex, state, active)}
            >
              <span className="kode-row-num num" aria-hidden="true">
                {String(rowIndex + 1).padStart(2, '0')}
              </span>
              <span className="kode-slots">
                {PIN_IDS.map((col) => {
                  const fixed = row?.colors[col];
                  if (fixed !== undefined) {
                    return (
                      <span key={col} className="kode-slot" data-filled="true">
                        <Peg color={fixed} />
                      </span>
                    );
                  }
                  if (!active) {
                    return (
                      <span key={col} className="kode-slot">
                        <span className="kode-slot-empty" aria-hidden="true" />
                      </span>
                    );
                  }
                  const color = state.current[col];
                  const filled = color !== undefined;
                  return (
                    <SlotButton
                      key={col}
                      col={col}
                      color={color}
                      selected={filled && state.selected === col}
                      next={state.selected < 0 && col === state.current.length}
                      onSlot={onSlot}
                    />
                  );
                })}
              </span>
              <span className="kode-fb">
                {PIN_IDS.map((i) => (
                  <Pin key={i} kind={pinKind(i, row?.black ?? 0, row?.white ?? 0)} />
                ))}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

interface PaletteProps {
  disabled: boolean;
  onPick: (color: number) => void;
}

export function Palette({ disabled, onPick }: PaletteProps) {
  return (
    <div className="kode-palette" role="group" aria-label="Palet enam warna">
      {PALETTE.map((peg, index) => (
        <button
          key={peg.id}
          type="button"
          className="kode-color"
          style={pegStyle(peg.id)}
          disabled={disabled}
          aria-label={`Warna ${peg.name}, tombol ${index + 1}`}
          aria-keyshortcuts={String(index + 1)}
          onClick={(event) => {
            releasePointerFocus(event);
            onPick(peg.id);
          }}
        >
          <Peg color={peg.id} />
          <span className="kode-color-text">
            <span className="kode-color-name">{peg.name}</span>
            <span className="kode-color-key num" aria-hidden="true">
              {index + 1}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
