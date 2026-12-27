// Kartu keputusan Kerajaan: empat titah, satu hasil, dan akibat yang bisa dibaca.
import { useEffect, useRef } from 'react';
import type { ComponentType } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Coins, Flame, ScrollText, Swords, Users, Wheat } from 'lucide-react';
import { formatNumber } from '../../engine/format';
import type { Focus, GameEvent, Outcome, Phase, StatEffect } from './types';

type IconType = ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

const FOCUS: Record<Focus, { label: string; Icon: IconType }> = {
  kas: { label: 'Kas', Icon: Coins },
  rakyat: { label: 'Rakyat', Icon: Users },
  pangan: { label: 'Pangan', Icon: Wheat },
  pasukan: { label: 'Pasukan', Icon: Swords },
  iman: { label: 'Iman', Icon: Flame },
  umum: { label: 'Istana', Icon: ScrollText },
};

const STATS: readonly { key: keyof StatEffect; label: string; Icon: IconType }[] = [
  { key: 'kas', label: 'Kas', Icon: Coins },
  { key: 'rakyat', label: 'Rakyat', Icon: Users },
  { key: 'pangan', label: 'Pangan', Icon: Wheat },
  { key: 'pasukan', label: 'Pasukan', Icon: Swords },
  { key: 'iman', label: 'Iman', Icon: Flame },
  { key: 'utang', label: 'Utang', Icon: ScrollText },
];

function signed(value: number): string {
  return `${value > 0 ? '+' : ''}${formatNumber(value)}`;
}

function EffectList({ effect }: { effect: StatEffect }) {
  const rows = STATS.flatMap((stat) => {
    const value = effect[stat.key] ?? 0;
    return value === 0 ? [] : [{ ...stat, value }];
  });
  if (rows.length === 0) return <p className="kerajaan-effect-flat">Tak ada angka yang bergeser.</p>;
  return (
    <dl className="kerajaan-effects" aria-label="Akibat keputusan">
      {rows.map((row) => {
        const good = row.key === 'utang' ? row.value < 0 : row.value > 0;
        const Arrow = row.value > 0 ? ArrowUp : ArrowDown;
        return (
          <div key={row.key} className="kerajaan-effect" data-tone={good ? 'baik' : 'buruk'}>
            <dt className="kerajaan-effect-label">
              <row.Icon size={16} aria-hidden="true" />
              {row.label}
              <Arrow size={14} aria-hidden="true" />
            </dt>
            <dd className="kerajaan-effect-value num">{signed(row.value)}</dd>
          </div>
        );
      })}
    </dl>
  );
}

interface DecisionCardProps {
  event: GameEvent;
  phase: Phase;
  outcome: Outcome | null;
  picked: number;
  onPick: (index: number) => void;
  onChoose: (index: number) => void;
  onAdvance: () => void;
  advanceLabel: string;
}

export function DecisionCard({ event, phase, outcome, picked, onPick, onChoose, onAdvance, advanceLabel }: DecisionCardProps) {
  const meta = FOCUS[event.focus];
  const titleId = `kerajaan-kabar-${event.id}`;
  const badge = event.kind === 'krisis' ? 'Krisis' : event.kind === 'warisan' ? 'Warisan' : 'Kabar';
  const advanceRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (phase === 'hasil') advanceRef.current?.focus();
  }, [phase]);

  if (phase === 'hasil' && outcome) {
    return (
      <section className="kerajaan-card" data-view="hasil" aria-labelledby={titleId}>
        <p className="kerajaan-card-kicker">
          <meta.Icon size={16} aria-hidden="true" />
          {meta.label}
          <span className="kerajaan-card-badge">{badge}</span>
        </p>
        <h3 className="kerajaan-card-title" id={titleId}>
          {outcome.label}
        </h3>
        <p className="kerajaan-card-body">{outcome.text}</p>
        <EffectList effect={outcome.effect} />
        <button ref={advanceRef} type="button" className="btn btn-primary kerajaan-advance" onClick={onAdvance}>
          <ArrowRight size={18} aria-hidden="true" />
          {advanceLabel}
          <kbd className="kbd">Spasi</kbd>
        </button>
      </section>
    );
  }

  const step = (delta: number, current: number) => {
    const next = (current + delta + event.options.length) % event.options.length;
    onPick(next);
    const group = document.getElementById(`kerajaan-pilih-${event.id}`);
    const buttons = group?.querySelectorAll<HTMLButtonElement>('button[role="radio"]');
    buttons?.[next]?.focus();
  };

  return (
    <section className="kerajaan-card" data-view="keputusan" aria-labelledby={titleId}>
      <p className="kerajaan-card-kicker">
        <meta.Icon size={16} aria-hidden="true" />
        {meta.label}
        <span className="kerajaan-card-badge">{badge}</span>
      </p>
      <h3 className="kerajaan-card-title" id={titleId}>
        {event.title}
      </h3>
      <p className="kerajaan-card-body">{event.body}</p>
      <div className="kerajaan-options" role="radiogroup" aria-labelledby={titleId} id={`kerajaan-pilih-${event.id}`}>
        {event.options.map((option, index) => (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={picked === index}
            tabIndex={picked === index ? 0 : -1}
            className="kerajaan-option"
            onClick={() => onChoose(index)}
            onFocus={() => onPick(index)}
            onKeyDown={(keyEvent) => {
              if (keyEvent.key === 'ArrowDown' || keyEvent.key === 'ArrowRight') {
                keyEvent.preventDefault();
                keyEvent.stopPropagation();
                step(1, index);
              } else if (keyEvent.key === 'ArrowUp' || keyEvent.key === 'ArrowLeft') {
                keyEvent.preventDefault();
                keyEvent.stopPropagation();
                step(-1, index);
              }
            }}
          >
            <span className="kerajaan-option-key num" aria-hidden="true">
              {index + 1}
            </span>
            <span className="kerajaan-option-label">{option.label}</span>
            {option.cost > 0 ? (
              <span className="kerajaan-option-cost num">{formatNumber(option.cost)} kas</span>
            ) : null}
          </button>
        ))}
      </div>
      <p className="kerajaan-card-hint">Tekan 1 sampai 4, atau Enter untuk titah yang disorot.</p>
    </section>
  );
}
