// Panel status Kerajaan: angka kerajaan, takhta, ahli waris, dan kronik pemerintahan.
import type { ComponentType } from 'react';
import { Coins, Crown, Flame, ScrollText, Swords, Users, Wheat } from 'lucide-react';
import { formatNumber } from '../../engine/format';
import type { GameState, StatEffect } from './types';
import { DEBT_RATE } from './dynasty';

type IconType = ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>;
type Level = 'aman' | 'waspada' | 'bahaya';

interface StatRow {
  key: keyof StatEffect;
  label: string;
  Icon: IconType;
  max: number;
  meter: boolean;
}

const ROWS: readonly StatRow[] = [
  { key: 'rakyat', label: 'Rakyat', Icon: Users, max: 100, meter: true },
  { key: 'pangan', label: 'Pangan', Icon: Wheat, max: 100, meter: true },
  { key: 'pasukan', label: 'Pasukan', Icon: Swords, max: 100, meter: true },
  { key: 'iman', label: 'Iman', Icon: Flame, max: 100, meter: true },
  { key: 'kas', label: 'Kas', Icon: Coins, max: 0, meter: false },
];
const DEBT_ROW: StatRow = { key: 'utang', label: 'Utang', Icon: ScrollText, max: 0, meter: false };
const SEASON_LABEL: Record<GameState['season'], string> = { semi: 'Musim semi', dingin: 'Musim dingin' };
const LEVEL_LABEL: Record<Level, string> = { aman: 'aman', waspada: 'waspada', bahaya: 'kritis' };

function level(key: keyof StatEffect, value: number): Level {
  if (key === 'kas') return value <= 0 ? 'bahaya' : value < 30 ? 'waspada' : 'aman';
  if (key === 'pangan') return value < 12 ? 'bahaya' : value < 30 ? 'waspada' : 'aman';
  return value <= 25 ? 'bahaya' : value < 45 ? 'waspada' : 'aman';
}

function StatItem({ row, value, delta }: { row: StatRow; value: number; delta: number }) {
  const state = row.key === 'utang' ? (value >= 180 ? 'bahaya' : 'waspada') : level(row.key, value);
  const pct = row.max > 0 ? Math.max(0, Math.min(100, (value / row.max) * 100)) : 0;
  return (
    <li className="kerajaan-stat" data-stat={row.key} data-level={state}>
      <span className="kerajaan-stat-head">
        <row.Icon size={16} aria-hidden="true" />
        <span className="kerajaan-stat-label">{row.label}</span>
        {state !== 'aman' ? <span className="kerajaan-stat-flag">{row.key === 'utang' ? `bunga ${DEBT_RATE * 100}%` : LEVEL_LABEL[state]}</span> : null}
      </span>
      <span className="kerajaan-stat-value num">
        {formatNumber(value)}
        {delta !== 0 ? (
          <span className="kerajaan-stat-delta num" data-dir={row.key === 'utang' ? (delta > 0 ? 'turun' : 'naik') : delta > 0 ? 'naik' : 'turun'}>
            {delta > 0 ? '+' : ''}{formatNumber(delta)}
          </span>
        ) : null}
      </span>
      {row.meter ? <span className="kerajaan-meter" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span> : null}
    </li>
  );
}

interface StatusPanelProps {
  state: GameState;
  onPajak: (level: number) => void;
  taxLevels: readonly number[];
  taxScale: boolean;
}

export function StatusPanel({ state, onPajak, taxLevels, taxScale }: StatusPanelProps) {
  const effect = state.outcome?.effect;
  const log = state.log.slice(-7).reverse();
  const rows = state.utang > 0 ? [...ROWS, DEBT_ROW] : ROWS;

  return (
    <aside className="kerajaan-panel" aria-label="Status kerajaan">
      <div className="kerajaan-takhta">
        <p className="kerajaan-takhta-name"><Crown size={18} aria-hidden="true" />{state.monarch.name}</p>
        <p className="kerajaan-takhta-meta num">
          Usia {formatNumber(state.monarch.age)} tahun, memerintah {formatNumber(state.monarch.reign)} tahun
        </p>
        <p className="kerajaan-takhta-heir">
          {state.heir ? `Ahli waris: ${state.heir.name}, usia ${formatNumber(state.heir.age)}, ${state.heir.trait}` : 'Ahli waris: belum ada'}
        </p>
      </div>

      <ul className="kerajaan-stats" aria-label="Angka kerajaan">
        {rows.map((row) => (
          <StatItem key={row.key} row={row} value={state[row.key]} delta={effect?.[row.key] ?? 0} />
        ))}
      </ul>

      {taxScale ? (
        <div className="kerajaan-tax" role="group" aria-label="Tingkat pajak tahunan">
          <span className="kerajaan-tax-label">Pajak tahunan</span>
          <div className="kerajaan-tax-row">
            {taxLevels.map((value) => (
              <button key={value} type="button" className="kerajaan-tax-btn" aria-pressed={state.pajak === value} disabled={state.phase === 'selesai'} onClick={() => onPajak(value)}>
                <span className="num">{value}%</span>
                <span className="kerajaan-tax-note">{value <= 20 ? 'ringan' : value >= 40 ? 'berat' : 'sedang'}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="kerajaan-chronicle">
        <h3 className="kerajaan-chronicle-title"><ScrollText size={16} aria-hidden="true" />Kronik pemerintahan</h3>
        {log.length === 0 ? (
          <p className="kerajaan-chronicle-empty">Belum ada titah. Kronik menunggu keputusan pertama.</p>
        ) : (
          <ol className="kerajaan-log" aria-label="Catatan keputusan terakhir">
            {log.map((entry) => (
              <li key={entry.id} className="kerajaan-log-item" data-tone={entry.tone}>
                <span className="kerajaan-log-year num">Th {entry.year} {entry.season === 'semi' ? 'semi' : 'dingin'}</span>
                <span className="kerajaan-log-text">{entry.text}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <p className="sr-only">{`Tahun ${formatNumber(state.year)}. ${SEASON_LABEL[state.season]}. Kas ${formatNumber(state.kas)}. Rakyat ${formatNumber(state.rakyat)}. Pangan ${formatNumber(state.pangan)}.`}</p>
    </aside>
  );
}
