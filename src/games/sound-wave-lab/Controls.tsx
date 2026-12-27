import { CircleHelp, Pause, Play, RotateCcw } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Slider } from '../../components/ui/Slider';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import {
  MAX_AMP,
  MAX_FREQ,
  MIN_AMP,
  MIN_FREQ,
  SECOND_GAIN,
  SECOND_RATIO,
  WAVES,
  WAVE_NAME,
  formatAmpPercent,
  formatHz,
} from './wave';
import type { WaveKind } from './wave';

const FALLBACK_META: GameMeta = {
  slug: 'sound-wave-lab',
  name: 'Getar',
  tagline: 'Lihat suara sebelum kamu dengar.',
  description: 'Campur dua gelombang, ubah frekuensi dan amplitudo, lalu lihat bentuk interferensinya.',
  category: 'alam',
  shell: 'studio',
  priority: 'B',
  batch: 3,
  cover: 'images/covers/sound-wave-lab.webp',
  controls: [
    { action: 'Putar atau jeda', keys: ['Spasi'] },
    { action: 'Atur frekuensi dan amplitudo', keys: ['Panah'] },
  ],
  duration: 'quick',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
  addedAt: '2026-12-27',
  version: '1.0.0',
};

// Entri registry belum memasang loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'sound-wave-lab')?.meta ?? FALLBACK_META;

export function CoverFigure({ variant = 'info' }: { variant?: 'info' | 'guide' }) {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className={variant === 'guide' ? 'getar-figure getar-figure-guide' : 'getar-figure'}>
      <img
        className="getar-figure-img"
        src={assetSrc(cover, 'cover')}
        alt={cover.alt}
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="getar-credit">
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
    <aside className="getar-info" aria-label="Cara membaca osiloskop">
      <div className="getar-notes">
        <p className="getar-kicker">Tiga lapis gambar</p>
        <h2 className="getar-info-title">Satu nada, dua gelombang, satu hasil jumlah.</h2>
        <ul className="getar-legend">
          <li>
            <span className="getar-swatch getar-swatch-main" aria-hidden="true" />
            <strong>Gelombang utama.</strong> Frekuensi yang kamu atur, warnanya hijau alam.
          </li>
          <li>
            <span className="getar-swatch getar-swatch-second" aria-hidden="true" />
            <span>
              <strong>Gelombang kedua.</strong> {SECOND_RATIO} kali frekuensi utama dengan {Math.round(SECOND_GAIN * 100)} persen
              amplitudonya, digambar putus-putus. Hanya gelombang utama yang berbunyi.
            </span>
          </li>
          <li>
            <span className="getar-swatch getar-swatch-sum" aria-hidden="true" />
            <span>
              <strong>Hasil interferensi.</strong> Jumlah keduanya: puncak yang bertemu puncak meninggi, puncak yang bertemu lembah
              menipis.
            </span>
          </li>
        </ul>
        <p className="getar-note">
          Jendela osiloskop tetap 30 milidetik, jadi nada tinggi tampak lebih rapat. Batang di bawahnya adalah spektrum harmonik: Sinus
          satu batang, Kotak melompati harmonik genap, Gergaji memuat semuanya. Volume suara dijaga seperempat skala.
        </p>
      </div>
      <CoverFigure />
    </aside>
  );
}

interface ControlsProps {
  freq: number;
  ampPercent: number;
  wave: WaveKind;
  playing: boolean;
  suspended: boolean;
  onTogglePlay: () => void;
  onFreq: (value: number) => void;
  onAmp: (percent: number) => void;
  onWave: (kind: WaveKind) => void;
  onReset: () => void;
  onOpenGuide: () => void;
}

export function Controls(props: ControlsProps) {
  const { freq, ampPercent, wave, playing, suspended, onTogglePlay, onFreq, onAmp, onWave, onReset, onOpenGuide } = props;
  const active = WAVES.find((item) => item.id === wave);
  return (
    <div className="getar-tools">
      <div className="getar-toolbar" role="group" aria-label="Kontrol suara">
        <div className="getar-actions" role="group" aria-label="Aksi utama">
          <Button
            variant="primary"
            className="getar-btn getar-btn-play"
            aria-pressed={playing}
            aria-keyshortcuts="Space"
            aria-label={playing ? 'Jeda suara' : suspended ? 'Putar suara saat shell dijeda' : 'Putar suara'}
            onClick={onTogglePlay}
          >
            {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            <span>{playing ? 'Jeda' : 'Putar'}</span>
          </Button>
          <Button variant="secondary" className="getar-btn" aria-keyshortcuts="R" onClick={onReset}>
            <RotateCcw size={16} aria-hidden="true" />
            <span>Reset</span>
          </Button>
          <Button variant="secondary" className="getar-btn" aria-keyshortcuts="?" onClick={onOpenGuide}>
            <CircleHelp size={16} aria-hidden="true" />
            <span>Panduan</span>
          </Button>
        </div>

        <div className="getar-sliders">
          <Slider label="Frekuensi" value={freq} min={MIN_FREQ} max={MAX_FREQ} step={5} onChange={onFreq} formatValue={formatHz} />
          <Slider
            label="Amplitudo"
            value={ampPercent}
            min={Math.round(MIN_AMP * 100)}
            max={Math.round(MAX_AMP * 100)}
            step={1}
            onChange={onAmp}
            formatValue={(value) => formatAmpPercent(value / 100)}
          />
        </div>
      </div>

      <div className="getar-waves">
        <span className="getar-waves-label" id="getar-waves-label">
          Bentuk gelombang
        </span>
        <div className="getar-seg" role="group" aria-labelledby="getar-waves-label">
          {WAVES.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className="getar-seg-btn"
              aria-pressed={wave === item.id}
              aria-keyshortcuts={String(index + 1)}
              onClick={() => onWave(item.id)}
            >
              <span className="getar-seg-key" aria-hidden="true">
                {index + 1}
              </span>
              {item.label}
            </button>
          ))}
        </div>
        <p className="getar-wave-note">
          {active ? `${active.label}: ${active.note.toLowerCase()}. ` : ''}
          Gelombang kedua memakai bentuk yang sama pada {SECOND_RATIO} kali frekuensi.
        </p>
      </div>
    </div>
  );
}

const LEGEND: readonly { text: string; swatch: string }[] = [
  { text: 'Utama', swatch: 'getar-swatch getar-swatch-main' },
  { text: 'Kedua, 1,5 kali', swatch: 'getar-swatch getar-swatch-second' },
  { text: 'Jumlah', swatch: 'getar-swatch getar-swatch-sum' },
  { text: 'Spektrum harmonik', swatch: 'getar-swatch getar-swatch-bar' },
];

interface HudProps {
  freqText: string;
  ampText: string;
  waveName: WaveKind;
  statusText: string;
}

export function Hud({ freqText, ampText, waveName, statusText }: HudProps) {
  return (
    <div className="getar-hud-wrap">
      <ul className="getar-legend-bar" aria-label="Legenda gambar">
        {LEGEND.map((item) => (
          <li key={item.text} className="getar-legend-item">
            <span className={item.swatch} aria-hidden="true" />
            {item.text}
          </li>
        ))}
      </ul>
      <div className="getar-hud" role="group" aria-label="Status gelombang">
        <span className="getar-stat">
          <span className="getar-stat-label">Frekuensi</span>
          <span className="getar-stat-value num">{freqText}</span>
        </span>
        <span className="getar-stat">
          <span className="getar-stat-label">Amplitudo</span>
          <span className="getar-stat-value num">{ampText}</span>
        </span>
        <span className="getar-stat">
          <span className="getar-stat-label">Bentuk</span>
          <span className="getar-stat-value">{WAVE_NAME[waveName]}</span>
        </span>
        <span className="getar-stat">
          <span className="getar-stat-label">Status</span>
          <span className="getar-stat-state">{statusText}</span>
        </span>
        <span className="getar-hud-note">
          Spasi putar atau jeda, 1 2 3 ganti bentuk, R reset, panah atur nilai. Gelombang kedua tidak berbunyi.
        </span>
      </div>
    </div>
  );
}

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  onStart: () => void;
}

export function GuideModal({ open, onClose, onStart }: GuideModalProps) {
  return (
    <Modal open={open} title="Cara bermain Getar" onClose={onClose}>
      <div className="getar-guide">
        <p className="getar-guide-lead">
          Sinus, Kotak, dan Gergaji adalah tiga rasa dasar bunyi. Getar menampilkan gelombang utama, gelombang kedua yang lebih tinggi,
          dan jumlah keduanya di satu osiloskop.
        </p>
        <CoverFigure variant="guide" />
        <ol className="getar-guide-steps">
          <li>
            <strong>Putar.</strong> Tekan Putar atau Spasi untuk mendengar. Suara baru dibuat setelah kamu menekan, dan volumenya dijaga
            rendah.
          </li>
          <li>
            <strong>Atur.</strong> Geser Frekuensi (40 sampai 1.000 Hz) untuk mengubah tinggi nada, dan Amplitudo (0 sampai 100 persen)
            untuk mengubah kuat lemahnya.
          </li>
          <li>
            <strong>Amati.</strong> Gelombang berjalan saat berbunyi dan membeku saat diam. Garis gelap adalah jumlah gelombang utama dan
            gelombang kedua.
          </li>
        </ol>
        <ul className="getar-guide-keys">
          <li><span className="getar-kbd">Spasi</span> Putar atau jeda</li>
          <li><span className="getar-kbd">1 2 3</span> Sinus, Kotak, Gergaji</li>
          <li><span className="getar-kbd">Panah</span> Frekuensi naik turun {formatNumber(5)} Hz</li>
          <li><span className="getar-kbd">Shift Panah</span> Amplitudo naik turun {formatNumber(5)} persen</li>
          <li><span className="getar-kbd">R</span> Kembali ke 220 Hz, 50 persen, Sinus</li>
          <li><span className="getar-kbd">?</span> Buka panduan ini</li>
        </ul>
        <p className="getar-guide-foot">
          Saat slider sedang dipilih, tombol panah menggeser slider itu satu langkah. Jika bilah atas menjeda permainan atau tab
          disembunyikan, suara ikut berhenti sementara sampai kamu kembali.
        </p>
        <Button variant="primary" className="getar-btn getar-guide-start" onClick={onStart}>
          Mulai mendengar
        </Button>
      </div>
    </Modal>
  );
}
