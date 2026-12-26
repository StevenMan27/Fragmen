import { CircleHelp, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import type { AssetRef } from '../../lib/assets';
import { LAYERS, MAX_KM, layerEndKm } from './layers';
import type { Layer } from './types';

export function Readout({ alt, speed, layer, complete }: { alt: number; speed: number; layer: Layer; complete: boolean }) {
  const km = formatNumber(Math.round(alt));
  return (
    <div className="lift-hud" role="group" aria-label="Status lift">
      <p className="lift-kicker">{complete ? 'Geostasioner' : `Lapisan ${formatNumber(LAYERS.indexOf(layer) + 1)} dari 5`}</p>
      <p className="lift-alt num">
        {km}
        <span className="lift-alt-unit">km</span>
      </p>
      <p className="lift-layer">
        <span className="lift-dot" style={{ background: layer.color }} aria-hidden="true" />
        {layer.name}
      </p>
      <p className="lift-speed num">{formatNumber(speed)} km/jam mengelilingi poros Bumi</p>
    </div>
  );
}

export function LayerMarkers({ layer, onJump }: { layer: Layer; onJump: (km: number) => void }) {
  return (
    <nav className="lift-rail" aria-label="Lompat ke lapisan">
      {LAYERS.map((item, index) => (
        <button
          key={item.id}
          type="button"
          className="lift-mark"
          aria-current={item.id === layer.id ? 'true' : undefined}
          aria-label={`Lapisan ${index + 1}: ${item.name}, mulai ${formatNumber(item.start)} km`}
          onClick={() => onJump(item.start)}
        >
          <span className="lift-mark-key num" aria-hidden="true">
            {index + 1}
          </span>
          <span className="lift-mark-name">{item.short}</span>
        </button>
      ))}
    </nav>
  );
}

export function FactCard({ layer, hero, onOpen }: { layer: Layer; hero: AssetRef | undefined; onOpen: () => void }) {
  const end = layerEndKm(layer);
  return (
    <aside className="lift-fact" aria-label="Fakta lapisan">
      {hero ? <FactPhoto hero={hero} layer={layer} /> : null}
      <div className="lift-fact-body">
        <p className="lift-fact-range num">
          {formatNumber(layer.start)} sampai {formatNumber(end)} km
        </p>
        <h2 className="lift-fact-title">{layer.name}</h2>
        <p className="lift-fact-text">{layer.fact}</p>
      </div>
      <button type="button" className="lift-btn lift-btn-text" onClick={onOpen} aria-keyshortcuts="F">
        Semua fakta
      </button>
    </aside>
  );
}

function FactPhoto({ hero, layer }: { hero: AssetRef; layer: Layer }) {
  const href = creditHref(hero);
  const label = creditLabel(hero);
  return (
    <figure className="lift-photo">
      <img
        className="lift-photo-img"
        src={assetSrc(hero, 'cover')}
        alt={hero.alt}
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="lift-photo-credit">
          {href ? (
            <a href={href} target="_blank" rel="noreferrer noopener">
              {label}
            </a>
          ) : (
            label
          )}
          <span className="lift-photo-note">Foto suasana, bukan {layer.name}.</span>
        </figcaption>
      ) : null}
    </figure>
  );
}

export function FinishNotice({ alt, onReset }: { alt: number; onReset: () => void }) {
  return (
    <div className="lift-finish" role="status">
      <p className="lift-finish-title">Orbit geostasioner tercapai.</p>
      <p className="lift-finish-text">
        Di {formatNumber(MAX_KM)} km, satu putaran penuh memakan tepat 24 jam, jadi lift tetap di atas titik yang sama.
        Ketinggian terakhir {formatNumber(Math.round(alt))} km.
      </p>
      <button type="button" className="lift-btn lift-btn-wide" onClick={onReset}>
        <RotateCcw size={18} aria-hidden="true" />
        Kembali ke tanah
      </button>
    </div>
  );
}

interface ClimbButtonsProps {
  atTop: boolean;
  onHold: (dir: -1 | 1) => void;
  onRelease: () => void;
}

export function ClimbButtons({ atTop, onHold, onRelease }: ClimbButtonsProps) {
  const holdProps = (dir: -1 | 1) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      onHold(dir);
    },
    onPointerUp: onRelease,
    onPointerCancel: onRelease,
  });
  const keyProps = (dir: -1 | 1) => ({
    onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!event.repeat) onHold(dir);
      }
    },
    onKeyUp: (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onRelease();
      }
    },
  });
  return (
    <div className="lift-buttons">
      <button
        type="button"
        className="lift-btn lift-btn-side"
        aria-label="Tahan untuk turun"
        {...holdProps(-1)}
        {...keyProps(-1)}
      >
        Turun
      </button>
      <button
        type="button"
        className="lift-btn lift-btn-up"
        aria-label={atTop ? 'Sudah di orbit geostasioner' : 'Tahan untuk naik'}
        disabled={atTop}
        {...holdProps(1)}
        {...keyProps(1)}
      >
        Tahan naik
      </button>
    </div>
  );
}

export function Tools({ muted, onMute, onReset, onGuide }: { muted: boolean; onMute: () => void; onReset: () => void; onGuide: () => void }) {
  return (
    <div className="lift-tools" role="toolbar" aria-label="Alat permainan">
      <button type="button" className="lift-btn lift-icon" aria-pressed={muted} aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'} onClick={onMute}>
        {muted ? <VolumeX size={20} aria-hidden="true" /> : <Volume2 size={20} aria-hidden="true" />}
      </button>
      <button type="button" className="lift-btn lift-icon" aria-label="Kembali ke tanah" onClick={onReset}>
        <RotateCcw size={20} aria-hidden="true" />
      </button>
      <button type="button" className="lift-btn lift-icon" aria-label="Buka panduan" aria-keyshortcuts="?" onClick={onGuide}>
        <CircleHelp size={20} aria-hidden="true" />
      </button>
    </div>
  );
}

export function GuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Cara naik lift" onClose={onClose}>
      <ul className="lift-guide">
        <li>Tahan Spasi atau panah atas, atau tahan tombol naik, untuk mendaki. Lepas untuk berhenti.</li>
        <li>Tahan Shift dengan Spasi, atau panah bawah, untuk turun kembali.</li>
        <li>Tekan 1 sampai 5 atau ketuk penanda di samping untuk melompat ke lapisan.</li>
        <li>Tekan F atau tombol fakta untuk membaca semua lapisan.</li>
        <li>Jika gerak dikurangi aktif, setiap tekan memindah 100 km sekaligus.</li>
        <li>Perjalanan selesai di orbit geostasioner, {formatNumber(MAX_KM)} km.</li>
      </ul>
    </Modal>
  );
}

export function FactSheet({ open, onClose, current }: { open: boolean; onClose: () => void; current: Layer }) {
  return (
    <Modal open={open} title="Lima lapisan perjalanan" onClose={onClose}>
      <ol className="lift-sheet">
        {LAYERS.map((layer, index) => (
          <li key={layer.id} className="lift-sheet-row" aria-current={layer.id === current.id ? 'true' : undefined}>
            <p className="lift-sheet-range num">
              {index + 1}. {formatNumber(layer.start)} sampai {formatNumber(layerEndKm(layer))} km
            </p>
            <h3 className="lift-sheet-name">{layer.name}</h3>
            <p className="lift-sheet-text">{layer.fact}</p>
          </li>
        ))}
      </ol>
    </Modal>
  );
}

export function Announce({ text }: { text: string }) {
  return (
    <p className="sr-only" aria-live="polite" aria-atomic="true">
      {text}
    </p>
  );
}
