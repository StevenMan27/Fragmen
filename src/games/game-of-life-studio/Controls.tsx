import { CircleHelp, Dices, Eraser, Pause, Play, StepForward, Trash2, Undo2, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Slider } from '../../components/ui/Slider';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { MAX_SPEED, MIN_SPEED, PATTERNS, patternById } from './life';
import type { PaintMode, PatternId } from './life';

const FALLBACK_META: GameMeta = {
  slug: 'game-of-life-studio',
  name: 'Sel',
  tagline: 'Aturan sederhana, pola yang tak terduga.',
  description: "Gambar sel hidup, tekan jalankan, lalu amati Conway's Game of Life melahirkan pola yang tidak pernah kamu rencanakan.",
  category: 'alam',
  shell: 'studio',
  priority: 'B',
  batch: 3,
  cover: 'images/covers/game-of-life-studio.webp',
  controls: [
    { action: 'Gambar sel', keys: ['Klik', 'Seret'] },
    { action: 'Jalankan', keys: ['P'] },
  ],
  duration: 'long',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
  addedAt: '2026-12-27',
  version: '1.0.0',
};

// The registry entry may not carry a lazy loader yet; META only feeds the cover lookup.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'game-of-life-studio')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="sel-figure">
      <img
        className="sel-figure-img"
        src={assetSrc(cover, 'cover')}
        alt={cover.alt}
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="sel-credit">
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          ) : (
            <span>{label}</span>
          )}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function InfoPanel() {
  return (
    <aside className="sel-info" aria-label="Aturan dan sumber gambar">
      <div className="sel-rules">
        <p className="sel-kicker">Aturan B3/S23</p>
        <h2 className="sel-info-title">Tiga aturan, tak pernah cukup ditebak.</h2>
        <ul className="sel-rule-list">
          <li>
            <span className="sel-rule-tag">Lahir</span>
            <span>Sel mati dengan tepat tiga tetangga hidup menjadi hidup.</span>
          </li>
          <li>
            <span className="sel-rule-tag">Bertahan</span>
            <span>Sel hidup dengan dua atau tiga tetangga hidup tetap hidup.</span>
          </li>
          <li>
            <span className="sel-rule-tag">Mati</span>
            <span>Sel hidup dengan tetangga kurang dari dua atau lebih dari tiga mati. Sel mati dengan jumlah lain tetap mati.</span>
          </li>
        </ul>
        <p className="sel-rule-note">
          Piringan 100 x 100 dengan delapan tetangga per sel. Tepi tidak melingkar: apa pun di luar kotak dihitung mati.
        </p>
      </div>
      <CoverFigure />
    </aside>
  );
}

interface ControlsProps {
  playing: boolean;
  suspended: boolean;
  speed: number;
  mode: PaintMode;
  muted: boolean;
  canUndo: boolean;
  lastPattern: PatternId | null;
  onTogglePlay: () => void;
  onStep: () => void;
  onClear: () => void;
  onRandom: () => void;
  onUndo: () => void;
  onToggleMode: () => void;
  onSpeed: (value: number) => void;
  onPattern: (id: PatternId) => void;
  onToggleMute: () => void;
  onOpenGuide: () => void;
}

const DEFAULT_NOTE = 'Pilih pola untuk dipasang di tengah piringan. Memasang pola menggantikan isi piringan; Urungkan mengembalikannya.';

export function Controls(props: ControlsProps) {
  const {
    playing, suspended, speed, mode, muted, canUndo, lastPattern, onTogglePlay, onStep, onClear, onRandom, onUndo, onToggleMode,
    onSpeed, onPattern, onToggleMute, onOpenGuide,
  } = props;
  const note = lastPattern ? patternById(lastPattern)?.note ?? DEFAULT_NOTE : DEFAULT_NOTE;
  return (
    <div className="sel-tools">
      <div className="sel-toolbar" role="group" aria-label="Kontrol simulasi">
        <div className="sel-actions" role="group" aria-label="Aksi utama">
          <Button
            variant="primary"
            className="sel-btn sel-btn-play"
            aria-pressed={playing}
            aria-keyshortcuts="P"
            aria-label={playing ? 'Jeda simulasi' : suspended ? 'Jalankan simulasi saat shell dijeda' : 'Jalankan simulasi'}
            onClick={onTogglePlay}
          >
            {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            <span>{playing ? 'Jeda' : 'Jalankan'}</span>
          </Button>
          <Button variant="secondary" className="sel-btn" aria-keyshortcuts="N" onClick={onStep}>
            <StepForward size={16} aria-hidden="true" />
            <span>Langkah</span>
          </Button>
          <Button variant="secondary" className="sel-btn" aria-keyshortcuts="E" onClick={onClear}>
            <Trash2 size={16} aria-hidden="true" />
            <span>Bersihkan</span>
          </Button>
          <Button variant="secondary" className="sel-btn" aria-keyshortcuts="R" onClick={onRandom}>
            <Dices size={16} aria-hidden="true" />
            <span>Acak</span>
          </Button>
          <Button variant="secondary" className="sel-btn" aria-keyshortcuts="U" disabled={!canUndo} onClick={onUndo}>
            <Undo2 size={16} aria-hidden="true" />
            <span>Urungkan</span>
          </Button>
          <Button
            variant="secondary"
            className="sel-btn sel-btn-mode"
            aria-pressed={mode === 'hapus'}
            aria-keyshortcuts="X"
            aria-label={mode === 'hapus' ? 'Kuas hapus aktif, klik untuk kembali ke kuas hidup' : 'Kuas hidup aktif, klik untuk beralih ke kuas hapus'}
            onClick={onToggleMode}
          >
            <Eraser size={16} aria-hidden="true" />
            <span>{mode === 'hapus' ? 'Kuas: hapus' : 'Kuas: hidup'}</span>
          </Button>
        </div>

        <div className="sel-speed">
          <Slider
            label="Kecepatan"
            value={speed}
            min={MIN_SPEED}
            max={MAX_SPEED}
            onChange={onSpeed}
            formatValue={(value) => `${formatNumber(value)} gen/dtk`}
          />
        </div>

        <div className="sel-utils" role="group" aria-label="Suara dan panduan">
          <Button
            variant="secondary"
            className="sel-btn sel-icon-btn"
            aria-pressed={muted}
            aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
            onClick={onToggleMute}
          >
            {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
          </Button>
          <Button variant="secondary" className="sel-btn" aria-keyshortcuts="?" onClick={onOpenGuide}>
            <CircleHelp size={16} aria-hidden="true" />
            <span>Panduan</span>
          </Button>
        </div>
      </div>

      <div className="sel-patterns">
        <span className="sel-patterns-label" id="sel-patterns-label">
          Pola siap pakai
        </span>
        <div className="sel-chips" role="group" aria-labelledby="sel-patterns-label">
          {PATTERNS.map((pattern) => (
            <button
              key={pattern.id}
              type="button"
              className="sel-chip"
              aria-label={`Pasang pola ${pattern.name} di tengah piringan`}
              onClick={() => onPattern(pattern.id)}
            >
              {pattern.name}
            </button>
          ))}
        </div>
        <p className="sel-pattern-note">{note}</p>
      </div>
    </div>
  );
}

export function GuideBody({ onStart }: { onStart: () => void }) {
  return (
    <div className="sel-guide">
      <p className="sel-guide-lead">
        Setiap sel di piringan 100 x 100 punya delapan tetangga. Di setiap generasi, lahir atau matinya hanya ditentukan oleh
        berapa banyak tetangga yang sedang hidup.
      </p>
      <CoverFigure />
      <ol className="sel-guide-rules">
        <li>
          <strong>Lahir.</strong> Sel mati dengan tepat tiga tetangga hidup menjadi hidup.
        </li>
        <li>
          <strong>Bertahan.</strong> Sel hidup dengan dua atau tiga tetangga hidup tetap hidup.
        </li>
        <li>
          <strong>Mati.</strong> Sel hidup dengan kurang dari dua atau lebih dari tiga tetangga mati. Sel mati dengan jumlah
          tetangga lain tetap mati.
        </li>
      </ol>
      <p className="sel-guide-note">
        Tepi piringan tidak melingkar. Pola yang menyentuh pinggir akan menyusut karena luar kotak dihitung mati.
      </p>
      <ul className="sel-guide-keys">
        <li><span className="sel-kbd">P</span> Jalankan atau jeda</li>
        <li><span className="sel-kbd">N</span> Satu langkah generasi</li>
        <li><span className="sel-kbd">E</span> Bersihkan piringan</li>
        <li><span className="sel-kbd">R</span> Isi acak 30 persen</li>
        <li><span className="sel-kbd">U</span> Urungkan perubahan terakhir</li>
        <li><span className="sel-kbd">X</span> Ganti kuas hidup dan hapus</li>
        <li><span className="sel-kbd">Panah</span> Geser kursor sel</li>
        <li><span className="sel-kbd">Spasi</span> Balik sel di kursor</li>
        <li><span className="sel-kbd">?</span> Buka panduan ini</li>
      </ul>
      <p className="sel-guide-foot">
        Seret dengan tombol kiri untuk menyalakan sel, tombol kanan atau Shift untuk mematikan, atau pakai tombol Kuas untuk
        layar sentuh. Menggambar saat simulasi berjalan akan menjedakannya lebih dulu.
      </p>
      <Button variant="primary" className="sel-btn sel-guide-start" onClick={onStart}>
        Mulai menggambar
      </Button>
    </div>
  );
}
