// Pendarat: layar awal, HUD, tombol tahan sentuh, panel jeda, dan panel hasil.
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { CircleHelp, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatDecimal, formatNumber } from '../../engine/format';
import type { AssetRef } from '../../lib/assets';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { SOFT_LIMIT, formatSpeed } from './physics';
import type { Best, HoldKind, Phase, Result } from './types';

const HOLD_KINDS: readonly HoldKind[] = ['left', 'thrust', 'right'];
const HOLD_LABEL: Readonly<Record<HoldKind, string>> = { thrust: 'Dorong', left: 'Kiri', right: 'Kanan' };
function Cover({ cover }: { cover: AssetRef | undefined }) {
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="darat-photo">
      <img src={assetSrc(cover, 'cover')} alt={cover.alt} loading="lazy" decoding="async" />
      {label ? (
        <figcaption className="darat-credit">
          {href ? <a href={href} target="_blank" rel="noreferrer">{label}</a> : <span>{label}</span>}
        </figcaption>
      ) : null}
    </figure>
  );
}
export function StartScreen({ cover, best, onStart }: { cover: AssetRef | undefined; best: Best; onStart: () => void }) {
  return (
    <div className="darat-start">
      <div className="darat-card">
        <Cover cover={cover} />
        <div className="darat-body">
          <p className="darat-kicker">Pendarat</p>
          <h2>Turun pelan ke landasan jingga.</h2>
          <p>
            Jaga kecepatan turun dan samping di bawah <span className="num">5 m/s</span>, lalu sentuh landasan. Bahan
            bakar terbatas: makin hemat, makin tinggi skornya.
          </p>
          <ul className="darat-list">
            <li><kbd className="kbd">Atas</kbd> <kbd className="kbd">W</kbd> atau tombol Dorong: nyalakan mesin</li>
            <li><kbd className="kbd">Kiri</kbd> <kbd className="kbd">Kanan</kbd> <kbd className="kbd">A</kbd> <kbd className="kbd">D</kbd>: geser kiri dan kanan</li>
            <li><kbd className="kbd">P</kbd> atau <kbd className="kbd">Esc</kbd>: jeda, <kbd className="kbd">R</kbd>: ulangi</li>
          </ul>
        </div>
        <div className="darat-actions">
          <Button variant="primary" onClick={onStart} autoFocus>Mulai pendaratan</Button>
          {best.score > 0 ? (
            <p className="darat-best">
              Terbaik <span className="num">{formatNumber(best.score)}</span> poin, sentuhan{' '}
              <span className="num">{formatSpeed(best.speed)}</span> m/s
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
export function PausePanel({ onResume, onRestart }: { onResume: () => void; onRestart: () => void }) {
  return (
    <div className="darat-panel" role="group" aria-label="Permainan dijeda">
      <div className="darat-card">
        <div className="darat-body">
          <p className="darat-kicker">Dijeda</p>
          <h2>Pendarat menunggu.</h2>
          <p>Tekan P atau Esc untuk melanjutkan, atau R untuk mengulang pendaratan.</p>
        </div>
        <div className="darat-actions">
          <Button variant="primary" onClick={onResume} autoFocus>Lanjutkan</Button>
          <Button variant="secondary" onClick={onRestart}>Ulangi</Button>
        </div>
      </div>
    </div>
  );
}
function reasonText(result: Result): string {
  if (result.kind === 'landed') return 'Sentuhan lembut di landasan.';
  if (result.reason === 'offpad') return 'Bukan di landasan. Cari bidang jingga.';
  if (result.speed > SOFT_LIMIT) return 'Terlalu cepat. Sentuh landasan di bawah 5 m/s.';
  return 'Masih ada kecepatan samping. Mendarat harus tegak dan pelan.';
}

interface ResultProps { result: Result; best: Best; newBest: boolean; onRestart: () => void }
export function ResultPanel({ result, best, newBest, onRestart }: ResultProps) {
  const won = result.kind === 'landed';
  return (
    <div className="darat-panel" role="group" aria-label={won ? 'Hasil pendaratan' : 'Hasil tabrakan'}>
      <div className="darat-card">
        <div className="darat-body">
          <p className="darat-kicker">Pendaratan selesai</p>
          <span className={won ? 'darat-tag darat-tag-win' : 'darat-tag darat-tag-lose'}>
            {won ? 'Mendarat mulus' : 'Menabrak'}
          </span>
          <h2>{won ? 'Pendarat selamat.' : 'Pendarat rusak.'}</h2>
          <p>{reasonText(result)}</p>
          <dl className="darat-result">
            <dt>Kecepatan sentuh</dt>
            <dd>{formatSpeed(result.speed)} m/s</dd>
            <dt>Skor</dt>
            <dd>{formatNumber(result.score)}</dd>
            <dt>Terbaik</dt>
            <dd>{formatNumber(Math.max(best.score, result.score))}</dd>
          </dl>
          {newBest ? <p>Rekor baru tersimpan di peramban ini.</p> : null}
        </div>
        <div className="darat-actions">
          <Button variant="primary" onClick={onRestart} autoFocus>Coba lagi</Button>
        </div>
      </div>
    </div>
  );
}
interface HoldProps {
  kind: HoldKind;
  pressed: boolean;
  disabled: boolean;
  onHold: HoldFn;
}

function HoldButton({ kind, pressed, disabled, onHold }: HoldProps) {
  const label = HOLD_LABEL[kind];
  const down = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Penangkapan penunjuk bisa gagal bila penunjuk sudah dilepas.
    }
    onHold(kind, true, event.pointerId);
  };
  const up = (event: ReactPointerEvent<HTMLButtonElement>) => {
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Penangkapan penunjuk mungkin sudah hilang.
    }
    onHold(kind, false);
  };
  return (
    <button
      type="button"
      className={kind === 'thrust' ? 'darat-key darat-key-up' : 'darat-key'}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onHold(kind, true); } }}
      onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') onHold(kind, false); }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {label}
    </button>
  );
}

export type HoldFn = (kind: HoldKind, active: boolean, pointerId?: number) => void;
interface HudProps {
  alt: number;
  vy: number;
  vx: number;
  fuel: number;
  best: number;
  held: readonly HoldKind[];
  phase: Phase;
  onHold: HoldFn;
}

export function HudBar({ alt, vy, vx, fuel, best, held, phase, onHold }: HudProps) {
  const pct = Math.max(0, Math.min(100, fuel));
  return (
    <>
      <div className="darat-hud" aria-hidden="true">
        <span className="darat-kicker">Ketinggian</span>
        <p className="darat-alt">
          {formatNumber(Math.round(alt))}
          <span className="darat-unit">m</span>
        </p>
        <p className="darat-stat-row" data-warn={vy > SOFT_LIMIT ? 'true' : 'false'}>
          Turun <b>{formatDecimal(vy, 1)} m/s</b>
        </p>
        <p className="darat-stat-row" data-warn={Math.abs(vx) > SOFT_LIMIT ? 'true' : 'false'}>
          Samping <b>{formatDecimal(vx, 1)} m/s</b>
        </p>
        <p className="darat-stat-row" data-warn={fuel <= 0 ? 'true' : 'false'}>
          Bahan bakar <b>{fuel <= 0 ? 'habis' : `${formatNumber(Math.round(fuel))}%`}</b>
        </p>
        <div className="darat-fuel" data-empty={fuel <= 0 ? 'true' : 'false'}>
          <span>BB</span>
          <span className="darat-bar"><span style={{ width: `${pct}%` }} /></span>
        </div>
        <p className="darat-stat-row">
          Terbaik <b>{formatNumber(best)}</b>
        </p>
      </div>

      <div className="darat-controls" role="group" aria-label="Kontrol tahan pendarat">
        {HOLD_KINDS.map((kind) => (
          <HoldButton
            key={kind}
            kind={kind}
            pressed={held.includes(kind)}
            disabled={phase === 'paused' || phase === 'landed' || phase === 'crashed'}
            onHold={onHold}
          />
        ))}
      </div>
    </>
  );
}
interface ToolsProps {
  phase: Phase;
  muted: boolean;
  onPause: () => void;
  onRestart: () => void;
  onMute: () => void;
  onGuide: () => void;
}

export function Tools({ phase, muted, onPause, onRestart, onMute, onGuide }: ToolsProps) {
  // Setelah diklik, tombol melepas fokus agar Spasi tetap dipakai untuk mendorong, bukan mengulang.
  const click = (action: () => void) => (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.currentTarget.blur();
    action();
  };
  return (
    <div className="darat-tools" role="toolbar" aria-label="Alat permainan">
      <Button
        variant="icon"
        className="darat-tool"
        onClick={click(onPause)}
        aria-pressed={phase === 'paused'}
        aria-label={phase === 'paused' ? 'Lanjutkan permainan' : 'Jeda permainan'}
        aria-keyshortcuts="P"
        disabled={phase !== 'playing' && phase !== 'paused'}
      >
        {phase === 'paused' ? <Play size={20} aria-hidden="true" /> : <Pause size={20} aria-hidden="true" />}
      </Button>
      <Button variant="icon" className="darat-tool" onClick={click(onRestart)} aria-label="Ulangi pendaratan" aria-keyshortcuts="R">
        <RotateCcw size={20} aria-hidden="true" />
      </Button>
      <Button
        variant="icon"
        className="darat-tool"
        onClick={click(onMute)}
        aria-pressed={muted}
        aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
      >
        {muted ? <VolumeX size={20} aria-hidden="true" /> : <Volume2 size={20} aria-hidden="true" />}
      </Button>
      <Button variant="icon" className="darat-tool" onClick={click(onGuide)} aria-label="Buka panduan">
        <CircleHelp size={20} aria-hidden="true" />
      </Button>
    </div>
  );
}
export function Hint() {
  return (
    <p className="darat-hint" aria-hidden="true">
      <kbd className="kbd">Atas</kbd> dorong
      <kbd className="kbd">Kiri</kbd>
      <kbd className="kbd">Kanan</kbd> geser
      <kbd className="kbd">P</kbd> jeda
      <kbd className="kbd">R</kbd> ulangi
    </p>
  );
}
export function GuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Cara bermain Pendarat" onClose={onClose}>
      <div className="darat-guide">
        <p>
          Turunkan pendarat ke salah satu dari tiga landasan jingga. Sentuhan mulus bila kecepatan turun dan samping
          sama-sama di bawah 5 m/s.
        </p>
        <ul>
          <li>Tahan Atas, W, Spasi, atau tombol Dorong untuk menyalakan mesin. Bahan bakar menyusut selama mesin menyala.</li>
          <li>Tahan Kiri atau Kanan, A atau D, atau tombol Kiri dan Kanan untuk menggeser pendarat.</li>
          <li>Gravitasi Bulan tetap menarik ke bawah. Bila bahan bakar habis, mesin mati dan pendarat jatuh bebas.</li>
          <li>Tekan P atau Esc untuk jeda, R untuk mengulang. Tombol jeda di bilah atas juga menghentikan permainan.</li>
          <li>Skor adalah sisa bahan bakar dikali sepuluh ditambah bonus kelembutan hingga 500 poin.</li>
          <li>Jika gerak dikurangi aktif, api tidak berkedip dan partikel dimatikan; permainan tetap berjalan penuh.</li>
        </ul>
        <p>Skor terbaik dan kecepatan sentuh terbaik tersimpan di peramban ini.</p>
      </div>
    </Modal>
  );
}
