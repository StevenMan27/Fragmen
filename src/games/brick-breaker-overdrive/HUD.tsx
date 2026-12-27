// Pecah: HUD di atas kanvas, lapisan layar (jeda, level selesai, tamat, juara), dan panduan.
import { CircleHelp, Heart, Pause, Play, RotateCcw, Snail, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { LEVELS, POWER_LABEL, speedFor } from './rules';
import type { Best, HudState, Phase } from './rules';

const HEARTS: readonly number[] = [0, 1, 2];

interface HudProps {
  hud: HudState;
  best: number;
  phase: Phase;
  slowMode: boolean;
  muted: boolean;
  onPause: () => void;
  onRestart: () => void;
  onSlow: () => void;
  onMute: () => void;
  onGuide: () => void;
}

// Tiga nyawa digambar sebagai hati terisi atau kosong, jadi nyawa tidak dibedakan warna saja.
function Lives({ lives }: { lives: number }) {
  return (
    <p className="pecah-lives">
      <span className="pecah-label">Nyawa</span>
      <span className="pecah-hearts" aria-hidden="true">
        {HEARTS.map((i) => (
          <Heart key={i} size={14} className={i < lives ? 'pecah-heart-on' : 'pecah-heart-off'} />
        ))}
      </span>
      <span className="pecah-lives-num num">{formatNumber(lives)} nyawa</span>
    </p>
  );
}

export function Hud({ hud, best, phase, slowMode, muted, onPause, onRestart, onSlow, onMute, onGuide }: HudProps) {
  const playing = phase === 'jalan';
  return (
    <div className="pecah-hud">
      <div className="pecah-hud-main">
        <div className="pecah-score">
          <span className="pecah-label">Skor</span>
          <span className="pecah-score-value num">{formatNumber(hud.score)}</span>
          <span className="pecah-best num">Terbaik {formatNumber(best)}</span>
        </div>

        <div className="pecah-stats">
          <p className="pecah-stat">
            <span className="pecah-label">Level</span>
            <span className="pecah-stat-value num">
              {formatNumber(hud.level)} / {formatNumber(LEVELS)}
            </span>
          </p>
          <p className="pecah-stat">
            <span className="pecah-label">Sisa bata</span>
            <span className="pecah-stat-value num">{formatNumber(hud.bricksLeft)}</span>
          </p>
          <Lives lives={hud.lives} />
        </div>

        <div className="pecah-tools" role="toolbar" aria-label="Alat permainan">
          <Button
            variant="icon"
            className="pecah-tool"
            onClick={onPause}
            aria-pressed={phase === 'jeda'}
            aria-label={phase === 'jeda' ? 'Lanjutkan permainan' : 'Jeda permainan'}
            aria-keyshortcuts="P"
            disabled={phase !== 'jalan' && phase !== 'jeda'}
          >
            {phase === 'jeda' ? <Play size={20} aria-hidden="true" /> : <Pause size={20} aria-hidden="true" />}
          </Button>
          <Button variant="icon" className="pecah-tool" onClick={onRestart} aria-label="Ulangi dari level 1" aria-keyshortcuts="R">
            <RotateCcw size={20} aria-hidden="true" />
          </Button>
          <Button
            variant="icon"
            className="pecah-tool"
            onClick={onSlow}
            aria-pressed={slowMode}
            aria-label="Mode lambat, kecepatan 70 persen"
          >
            <Snail size={20} aria-hidden="true" />
          </Button>
          <Button
            variant="icon"
            className="pecah-tool"
            onClick={onMute}
            aria-pressed={muted}
            aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
          >
            {muted ? <VolumeX size={20} aria-hidden="true" /> : <Volume2 size={20} aria-hidden="true" />}
          </Button>
          <Button variant="icon" className="pecah-tool" onClick={onGuide} aria-label="Buka panduan">
            <CircleHelp size={20} aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="pecah-badges">
        {slowMode ? <span className="pecah-badge">Mode lambat 70%</span> : null}
        {hud.wideSec > 0 ? (
          <span className="pecah-badge">
            {POWER_LABEL.lebar} <span className="num">{formatNumber(hud.wideSec)}</span> dtk
          </span>
        ) : null}
        {hud.slowSec > 0 ? (
          <span className="pecah-badge">
            {POWER_LABEL.lambat} <span className="num">{formatNumber(hud.slowSec)}</span> dtk
          </span>
        ) : null}
        {hud.balls > 1 ? (
          <span className="pecah-badge">
            <span className="num">{formatNumber(hud.balls)}</span> bola
          </span>
        ) : null}
        {playing && hud.stuck ? <span className="pecah-badge pecah-badge-go">Spasi untuk meluncurkan</span> : null}
      </div>
    </div>
  );
}

export function KeyHint({ phase }: { phase: Phase }) {
  if (phase !== 'jalan') return null;
  return (
    <p className="pecah-hint" aria-hidden="true">
      <kbd className="kbd">Panah</kbd> atau <kbd className="kbd">A D</kbd> gerak
      <span className="pecah-hint-sep" />
      <kbd className="kbd">Spasi</kbd> luncurkan
      <span className="pecah-hint-sep" />
      <kbd className="kbd">P</kbd> jeda
    </p>
  );
}

interface OverlayProps {
  phase: Phase;
  score: number;
  level: number;
  best: Best;
  newBest: boolean;
  onResume: () => void;
  onRestart: () => void;
  onNext: () => void;
}

export function Overlays({ phase, score, level, best, newBest, onResume, onRestart, onNext }: OverlayProps) {
  if (phase === 'jalan') return null;
  return (
    <div className="pecah-overlay" role="group" aria-label="Layar permainan">
      {phase === 'jeda' ? (
        <div className="pecah-panel">
          <p className="pecah-kicker">Dijeda</p>
          <h2 className="pecah-panel-title">Bola menunggu.</h2>
          <p className="pecah-panel-text">Tekan P atau Esc untuk melanjutkan, atau R untuk mengulang dari level 1.</p>
          <div className="pecah-panel-actions">
            <Button variant="primary" onClick={onResume} autoFocus>
              Lanjutkan
            </Button>
            <Button variant="secondary" onClick={onRestart}>
              Ulangi
            </Button>
          </div>
        </div>
      ) : null}

      {phase === 'lengkap' ? (
        <div className="pecah-panel">
          <p className="pecah-kicker">Level {formatNumber(level)} bersih</p>
          <h2 className="pecah-panel-title">Semua bata pecah.</h2>
          <p className="pecah-panel-text">
            Skor sekarang <span className="num">{formatNumber(score)}</span>. Level {formatNumber(level + 1)} lebih cepat:{' '}
            <span className="num">{formatNumber(speedFor(level + 1))}</span> piksel per detik.
          </p>
          <div className="pecah-panel-actions">
            <Button variant="primary" onClick={onNext} autoFocus>
              Lanjut ke level {formatNumber(level + 1)}
            </Button>
          </div>
        </div>
      ) : null}

      {phase === 'tamat' || phase === 'juara' ? (
        <div className="pecah-panel">
          <p className="pecah-kicker">{phase === 'juara' ? 'Juara' : 'Tamat'}</p>
          <h2 className="pecah-panel-title">{phase === 'juara' ? 'Lima level habis.' : 'Nyawa habis.'}</h2>
          <p className="pecah-score-big num">{formatNumber(score)}</p>
          <dl className="pecah-result">
            <div>
              <dt>Level tercapai</dt>
              <dd className="num">
                {formatNumber(level)} / {formatNumber(LEVELS)}
              </dd>
            </div>
            <div>
              <dt>Skor terbaik</dt>
              <dd className="num">{formatNumber(Math.max(best.score, score))}</dd>
            </div>
          </dl>
          {newBest ? <p className="pecah-panel-text">Rekor baru tersimpan.</p> : null}
          <div className="pecah-panel-actions">
            <Button variant="primary" onClick={onRestart} autoFocus>
              Main lagi
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function GuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Cara bermain Pecah" onClose={onClose}>
      <div className="pecah-guide">
        <p>Pantulkan bola dengan papan, hancurkan semua bata, dan jangan biarkan tiga bola jatuh.</p>
        <ul>
          <li>Gerakkan papan dengan panah kiri dan kanan, tombol A dan D, atau geser jari dan mouse di lapangan.</li>
          <li>Tekan Spasi, Enter, klik, atau ketuk untuk meluncurkan bola.</li>
          <li>Sudut pantul mengikuti titik kena di papan: makin ke tepi, makin miring.</li>
          <li>Bata bergaris putih di dalam punya dua sampai tiga lapis. Setiap lapisan butuh satu pantulan.</li>
          <li>
            Tiga power-up jatuh dari bata: {POWER_LABEL.lebar}, {POWER_LABEL.multi}, dan {POWER_LABEL.lambat}.
          </li>
          <li>Tekan P atau Esc untuk jeda, R untuk mengulang. Mode lambat menurunkan kecepatan jadi 70 persen.</li>
          <li>Jika gerak dikurangi aktif, partikel dan guncangan mati; bola tetap dimainkan penuh.</li>
        </ul>
        <p className="pecah-guide-note">Skor terbaik tersimpan di peramban ini dan dicatat setelah setiap level.</p>
      </div>
    </Modal>
  );
}
