import { useId } from 'react';
import { CircleHelp, Pause, Play, RotateCcw, Wind } from 'lucide-react';
import { formatDecimal, formatNumber } from '../../engine/format';
import { packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { DEFAULT_PARAMS, SAVE_KEY, SAVE_VERSION, isParams, normalizeParams } from './types';
import type { ParamKey, Params } from './types';

export function loadParams(): Params {
  const raw = readStorageRaw(SAVE_KEY);
  const saved = unpackSave<Params>(raw, SAVE_VERSION, isParams);
  return saved ? normalizeParams(saved) : { ...DEFAULT_PARAMS };
}

export function saveParams(params: Params): void {
  writeStorageRaw(SAVE_KEY, packSave(params, SAVE_VERSION));
}

interface ParamDef {
  key: ParamKey;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  decimals: number | null;
}

const DEFS: readonly ParamDef[] = [
  { key: 'separation', label: 'Pemisahan', hint: 'Jarak aman dari tetangga yang terlalu rapat.', min: 0.5, max: 4, step: 0.1, decimals: 1 },
  { key: 'alignment', label: 'Perataan', hint: 'Kecenderungan menyamakan arah terbang.', min: 0, max: 4, step: 0.1, decimals: 1 },
  { key: 'cohesion', label: 'Kebersamaan', hint: 'Tarikan menuju titik tengah rombongan.', min: 0, max: 4, step: 0.1, decimals: 1 },
  { key: 'speed', label: 'Kecepatan', hint: 'Laju jelajah kawanan di atas kertas.', min: 0.5, max: 2.5, step: 0.1, decimals: 1 },
  { key: 'count', label: 'Jumlah burung', hint: 'Dari 100 sampai 800 ekor. Turun otomatis bila berat.', min: 100, max: 800, step: 50, decimals: null },
];

function formatValue(def: ParamDef, value: number): string {
  return def.decimals === null ? formatNumber(Math.round(value)) : formatDecimal(value, def.decimals);
}

interface RowProps {
  def: ParamDef;
  value: number;
  onChange: (key: ParamKey, value: number) => void;
}

function ParamSlider({ def, value, onChange }: RowProps) {
  const id = useId();
  const hintId = useId();
  const text = formatValue(def, value);
  return (
    <div className="slider-group boids-row">
      <div className="slider-head">
        <label className="field-label" htmlFor={id}>
          {def.label}
        </label>
        <output className="num slider-value" htmlFor={id}>
          {text}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="slider boids-range"
        min={def.min}
        max={def.max}
        step={def.step}
        value={value}
        aria-valuetext={`${def.label}: ${text} dari ${formatNumber(def.max)}`}
        aria-describedby={hintId}
        onChange={(event) => onChange(def.key, Number(event.currentTarget.value))}
      />
      <p className="boids-hint" id={hintId}>
        {def.hint}
      </p>
    </div>
  );
}

export interface ParamsPanelProps {
  params: Params;
  paused: boolean;
  stirring: boolean;
  note: string;
  onChange: (key: ParamKey, value: number) => void;
  onPause: () => void;
  onReset: () => void;
  onStir: () => void;
  onGuide: () => void;
}

const RULES = new Set<ParamKey>(['separation', 'alignment', 'cohesion']);

export function ParamsPanel(props: ParamsPanelProps) {
  const { params, paused, stirring, note, onChange, onPause, onReset, onStir, onGuide } = props;
  const rules = DEFS.filter((def) => RULES.has(def.key));
  const flock = DEFS.filter((def) => !RULES.has(def.key));
  return (
    <aside className="boids-panel" aria-label="Panel aturan kawanan">
      <div className="boids-panel-head">
        <p className="boids-kicker">Tiga aturan dasar</p>
        <h2 className="boids-panel-title">Atur kawanan</h2>
      </div>

      <div className="boids-sliders">
        <p className="boids-sub">Aturan terbang</p>
        {rules.map((def) => (
          <ParamSlider key={def.key} def={def} value={params[def.key]} onChange={onChange} />
        ))}
        <p className="boids-sub boids-sub-second">Laju dan jumlah</p>
        {flock.map((def) => (
          <ParamSlider key={def.key} def={def} value={params[def.key]} onChange={onChange} />
        ))}
      </div>

      <div className="boids-actions" role="group" aria-label="Kontrol simulasi">
        <button type="button" className="boids-action" aria-pressed={paused} aria-keyshortcuts="P" onClick={onPause}>
          {paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
          <span>{paused ? 'Lanjut' : 'Jeda'}</span>
        </button>
        <button type="button" className="boids-action" aria-pressed={stirring} aria-keyshortcuts="A" onClick={onStir}>
          <Wind size={18} aria-hidden="true" />
          <span>Aduk</span>
        </button>
        <button type="button" className="boids-action" aria-keyshortcuts="R" onClick={onReset}>
          <RotateCcw size={18} aria-hidden="true" />
          <span>Atur ulang</span>
        </button>
        <button type="button" className="boids-action" aria-keyshortcuts="?" onClick={onGuide}>
          <CircleHelp size={18} aria-hidden="true" />
          <span>Panduan</span>
        </button>
      </div>

      {note ? <p className="boids-note">{note}</p> : null}
      <p className="boids-keys">P jeda, R atur ulang, A aduk, tanda tanya panduan</p>
    </aside>
  );
}
