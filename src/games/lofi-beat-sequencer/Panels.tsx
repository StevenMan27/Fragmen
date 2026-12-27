// Irama: transport, tempo, suasana, perpustakaan preset, pintasan, dan dialog bantuan.
import { useId } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { CircleHelp, Play, RotateCcw, Save, Square, Trash2, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Slider } from '../../components/ui/Slider';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import type { AssetRef } from '../../lib/assets';
import { BPM_MAX, BPM_MIN, DEFAULT_BPM, STEP_COUNT } from './types';
import type { Preset } from './types';
import { BUILTINS, BUILTIN_HINTS, NAME_MAX } from './store';

interface TransportProps {
  bpm: number;
  playing: boolean;
  step: number;
  activeCount: number;
  muted: boolean;
  onBpm: (value: number) => void;
  onTogglePlay: () => void;
  onMute: () => void;
  onClear: () => void;
  onReset: () => void;
  onHelp: () => void;
}

function ToolButton({ label, pressed, disabled, onClick, children }: { label: string; pressed?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      variant="ghost"
      className="btn-icon"
      onClick={onClick}
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      disabled={disabled === true}
    >
      {children}
    </Button>
  );
}

export function Transport({ bpm, playing, step, activeCount, muted, onBpm, onTogglePlay, onMute, onClear, onReset, onHelp }: TransportProps) {
  const status = `${playing ? 'Memutar' : 'Berhenti'} · ${formatNumber(activeCount)} sel aktif`;
  const position = playing && step >= 0 ? `Langkah ${formatNumber(step + 1)} dari ${formatNumber(STEP_COUNT)}` : 'Siap memutar';
  return (
    <section className="irama-transport" aria-label="Transport dan tempo">
      <Button variant="primary" className="irama-play" onClick={onTogglePlay} aria-keyshortcuts="P">
        {playing ? <Square size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        {playing ? 'Stop' : 'Putar pola'}
      </Button>
      <div className="irama-tempo">
        <Slider label="Tempo" value={bpm} min={BPM_MIN} max={BPM_MAX} onChange={onBpm} formatValue={(value) => `${formatNumber(value)} BPM`} />
      </div>
      <div className="irama-readout">
        <span className="irama-readout-label">{status}</span>
        <span className="irama-readout-value num">{position}</span>
      </div>
      <div className="irama-tools" role="toolbar" aria-label="Alat pola">
        <ToolButton label={muted ? 'Nyalakan suara' : 'Matikan suara'} pressed={muted} onClick={onMute}>
          {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
        </ToolButton>
        <ToolButton label="Kosongkan pola" disabled={activeCount === 0} onClick={onClear}>
          <Trash2 size={18} aria-hidden="true" />
        </ToolButton>
        <ToolButton label="Reset pola dan tempo" onClick={onReset}>
          <RotateCcw size={18} aria-hidden="true" />
        </ToolButton>
        <ToolButton label="Buka panduan" onClick={onHelp}>
          <CircleHelp size={18} aria-hidden="true" />
        </ToolButton>
      </div>
    </section>
  );
}

function Photo({ cover }: { cover: AssetRef }) {
  const label = creditLabel(cover);
  const href = creditHref(cover);
  return (
    <figure className="irama-photo">
      <img src={assetSrc(cover, 'cover')} alt={cover.alt} width={1200} height={675} loading="lazy" decoding="async" />
      {label ? (
        <figcaption className="irama-photo-credit">
          {href ? <a href={href} target="_blank" rel="noopener noreferrer">{label}</a> : label}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function SideNotes({ cover }: { cover: AssetRef | undefined }) {
  return (
    <aside className="irama-side" aria-label="Suasana dan pintasan">
      {cover ? <Photo cover={cover} /> : null}
      <section className="irama-panel" aria-labelledby="irama-keys-title">
        <div className="irama-panel-head">
          <h3 className="irama-panel-title" id="irama-keys-title">Pintasan</h3>
        </div>
        <p className="irama-shortcuts">
          <span><kbd className="kbd">Spasi</kbd> nyalakan sel</span>
          <span><kbd className="kbd">P</kbd> putar atau stop</span>
          <span><kbd className="kbd">S</kbd> simpan preset</span>
          <span><kbd className="kbd">Panah</kbd> pindah sel</span>
        </p>
      </section>
    </aside>
  );
}

interface LibraryProps {
  activeBuiltin: string | null;
  presets: readonly Preset[];
  name: string;
  onName: (value: string) => void;
  onSave: () => void;
  onLoadBuiltin: (name: string) => void;
  onLoadPreset: (index: number) => void;
  onDeletePreset: (index: number) => void;
}

export function Library({ activeBuiltin, presets, name, onName, onSave, onLoadBuiltin, onLoadPreset, onDeletePreset }: LibraryProps) {
  const inputId = useId();
  const hintId = useId();
  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      onSave();
    }
  };
  return (
    <section className="irama-library" aria-label="Preset pola">
      <div className="irama-preset-panel">
        <div className="irama-panel-head">
          <h3 className="irama-panel-title">Preset bawaan</h3>
          <span className="irama-panel-tag">{formatNumber(BUILTINS.length)} suasana</span>
        </div>
        <ul className="irama-builtin-list">
          {BUILTINS.map((preset) => (
            <li key={preset.name}>
              <button
                type="button"
                className="irama-builtin"
                aria-pressed={activeBuiltin === preset.name}
                aria-label={`Muat preset ${preset.name}, ${formatNumber(preset.bpm)} BPM`}
                onClick={() => onLoadBuiltin(preset.name)}
              >
                <span className="irama-builtin-name">{preset.name}</span>
                <span className="irama-builtin-hint">{BUILTIN_HINTS[preset.name] ?? ''}</span>
                <span className="irama-builtin-bpm num">{formatNumber(preset.bpm)} BPM</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="irama-preset-panel">
        <div className="irama-panel-head">
          <h3 className="irama-panel-title">Presetmu</h3>
          <span className="irama-panel-tag num">{formatNumber(presets.length)} tersimpan</span>
        </div>
        <div className="irama-save-row">
          <label className="sr-only" htmlFor={inputId}>Nama preset</label>
          <input
            id={inputId}
            className="field irama-save-field"
            type="text"
            value={name}
            maxLength={NAME_MAX}
            placeholder="Nama preset"
            autoComplete="off"
            aria-describedby={hintId}
            onChange={(event) => onName(event.currentTarget.value)}
            onKeyDown={onInputKeyDown}
          />
          <Button variant="secondary" className="irama-save-btn" onClick={onSave} aria-keyshortcuts="S">
            <Save size={18} aria-hidden="true" />
            Simpan preset
          </Button>
        </div>
        <p className="irama-panel-note" id={hintId}>Preset menyimpan pola dan tempo. Nama yang sama akan diganti.</p>
        {presets.length === 0 ? (
          <p className="irama-empty">Belum ada preset tersimpan. Susun pola, beri nama, lalu simpan.</p>
        ) : (
          <ul className="irama-user-list">
            {presets.map((preset, index) => (
              <li key={`${preset.name}-${index}`} className="irama-user-item">
                <button
                  type="button"
                  className="irama-user-load"
                  aria-label={`Muat preset ${preset.name}, ${formatNumber(preset.bpm)} BPM`}
                  onClick={() => onLoadPreset(index)}
                >
                  <span className="irama-user-name">{preset.name}</span>
                  <span className="irama-user-bpm num">{formatNumber(preset.bpm)} BPM</span>
                </button>
                <button type="button" className="irama-user-del btn btn-ghost" aria-label={`Hapus preset ${preset.name}`} onClick={() => onDeletePreset(index)}>
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function GuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Cara memakai Irama" onClose={onClose}>
      <div className="irama-modal">
        <p>Irama adalah sequencer lo-fi mini: delapan jalur suara, enam belas langkah, dan satu putaran yang diulang terus.</p>
        <ul className="irama-guide">
          <li>Ketuk atau klik sel untuk menyalakan suara. Saat pola berhenti, suara jalur itu langsung terdengar sebagai contoh.</li>
          <li>Panah memindah fokus antarsel. Home dan End melompat ke awal atau akhir baris. Spasi menyalakan sel.</li>
          <li>Tekan P untuk memutar atau menghentikan pola. Slider tempo mengubah kecepatan 60 sampai 140 BPM, bahkan saat pola berputar.</li>
          <li>Beri nama lalu simpan preset dengan tombol atau tombol S. Preset tersimpan di peramban ini dan tetap ada setelah halaman dimuat ulang.</li>
          <li>Tanpa suara pun pola tetap bisa disusun. Tab yang disembunyikan menghentikan pemutaran.</li>
          <li>Jika gerak dikurangi aktif, playhead melompat antarlangkah tanpa animasi.</li>
        </ul>
        <div className="irama-modal-actions">
          <Button variant="primary" onClick={onClose}>Mengerti</Button>
        </div>
      </div>
    </Modal>
  );
}

export function ResetModal({ open, activeCount, presetCount, onCancel, onConfirm }: { open: boolean; activeCount: number; presetCount: number; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Modal open={open} title="Reset Irama?" onClose={onCancel}>
      <div className="irama-modal">
        <p>
          Pola saat ini ({formatNumber(activeCount)} sel aktif), tempo, dan {formatNumber(presetCount)} preset tersimpan akan dihapus.
          Grid kembali kosong pada {formatNumber(DEFAULT_BPM)} BPM. Tindakan ini tidak bisa dibatalkan.
        </p>
        <div className="irama-modal-actions">
          <Button variant="secondary" onClick={onCancel}>Batal</Button>
          <Button variant="primary" onClick={onConfirm}>Ya, reset</Button>
        </div>
      </div>
    </Modal>
  );
}
