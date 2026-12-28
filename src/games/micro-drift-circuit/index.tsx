// Drift: balap mobil kecil dari atas di tiga sirkuit sempit, tiga lap, rekor waktu per sirkuit.
import { useRef } from 'react';
import { CircleQuestionMark, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ConfirmBody, GuideBody, ResultPanel } from './Dialogs';
import { formatTime, LAPS } from './logic';
import { speedKmh } from './physics';
import { TRACKS } from './track';
import { TrackCanvas } from './Stage';
import { useDrift } from './useDrift';
import './drift.css';

function statusFor(phase: string, ownPaused: boolean, hostPaused: boolean, lap: number, trackName: string): string {
  if (phase === 'done') return 'Finis. Tekan Main lagi untuk mengulang balapan.';
  if (hostPaused) return 'Dijeda oleh bilah atas. Tekan tombol lanjut di bilah atas untuk meneruskan.';
  if (ownPaused) return 'Dijeda. Tekan Esc atau Lanjut untuk meneruskan.';
  if (phase === 'playing') return `Balapan berjalan di sirkuit ${trackName}. Lap ${Math.min(LAPS, lap + 1)} dari ${LAPS}.`;
  return `Pilih sirkuit, lalu tekan Mulai. ${LAPS} lap, jangan melintir.`;
}

export default function MicroDriftCircuit() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useDrift(rootRef);
  const { state, track, ownPaused, hostPaused, showingPause } = game;
  const phase = state.phase;
  const paused = ownPaused || hostPaused;
  const lockedTracks = phase === 'playing';
  const displayLap = phase === 'done' ? LAPS : Math.min(LAPS, state.lap + 1);
  const status = statusFor(phase, ownPaused, hostPaused, state.lap, track.name);
  const bestText = game.bestMs > 0 ? formatTime(game.bestMs) : '-';
  const lapText = `${displayLap} / ${LAPS}`;

  return (
    <div
      ref={rootRef}
      className="drift-root"
      data-cat="refleks"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-phase={phase}
      data-track={state.trackId}
      data-car-x={state.car.x.toFixed(2)}
      data-car-y={state.car.y.toFixed(2)}
      data-car-angle={state.car.angle.toFixed(2)}
      data-speed={state.car.speed.toFixed(2)}
      data-time={Math.round(state.timeMs)}
      data-lap={state.lap}
      data-next-cp={state.nextCp}
      data-best={game.bestMs}
      role="region"
      aria-label="Drift, balap sirkuit"
    >
      <TrackCanvas
        canvasRef={game.canvasRef}
        sceneRef={game.sceneRef}
        viewKey={state.trackId}
        onPointerDown={game.onPointerDown}
        onPointerMove={game.onPointerMove}
        onPointerUp={game.onPointerUp}
        onPointerCancel={game.onPointerCancel}
        onLostPointerCapture={game.onLostPointerCapture}
      />

      <div className="drift-top">
        <div className="drift-hud">
          <p className="drift-kicker">Refleks · Sirkuit {track.name}</p>
          <p className="drift-time num" aria-label={`Waktu ${formatTime(state.timeMs)}`}>
            {formatTime(state.timeMs)}
          </p>
          <dl className="drift-stats">
            <div className="drift-stat">
              <dt>Lap</dt>
              <dd className="num">{lapText}</dd>
            </div>
            <div className="drift-stat">
              <dt>Km/jam</dt>
              <dd className="num">{speedKmh(state.car.speed)}</dd>
            </div>
            <div className="drift-stat">
              <dt>Rekor</dt>
              <dd className="num">{bestText}</dd>
            </div>
          </dl>
        </div>

        <div className="drift-tools" role="group" aria-label="Suara, reset, dan panduan">
          <Button
            variant="secondary"
            className="drift-tool"
            aria-pressed={game.muted}
            aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
            onClick={game.toggleMute}
          >
            {game.muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
          </Button>
          <Button variant="secondary" className="drift-tool" aria-keyshortcuts="R" aria-label="Reset statistik" onClick={game.requestReset}>
            <RotateCcw size={18} aria-hidden="true" />
          </Button>
          <Button
            variant="secondary"
            className="drift-tool"
            aria-keyshortcuts="?"
            aria-label="Panduan"
            onClick={game.openHelp}
          >
            <CircleQuestionMark size={18} aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="drift-dock">
        <div className="drift-tracks" role="group" aria-label="Pilih sirkuit">
          {TRACKS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="drift-track"
              aria-pressed={state.trackId === item.id}
              disabled={lockedTracks}
              title={item.blurb}
              onClick={() => game.pickTrack(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>

        <div className="drift-dock-end">
          <p className="drift-hint">
            <span className="drift-kbd">Panah</span> kemudi <span className="drift-kbd">Spasi</span> gas{' '}
            <span className="drift-kbd">Esc</span> jeda
          </p>
          {phase === 'done' ? (
            <Button variant="primary" className="drift-start" onClick={game.start}>
              <Trophy size={16} aria-hidden="true" />
              Main lagi
            </Button>
          ) : phase === 'playing' ? (
            <Button
              variant="secondary"
              className="drift-start"
              aria-keyshortcuts="Escape"
              aria-pressed={ownPaused}
              disabled={hostPaused}
              onClick={game.togglePause}
            >
              {ownPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
              {ownPaused ? 'Lanjut' : 'Jeda'}
            </Button>
          ) : (
            <Button variant="primary" className="drift-start" aria-keyshortcuts="Space" onClick={game.start}>
              <Play size={16} aria-hidden="true" />
              Mulai balapan
            </Button>
          )}
        </div>
      </div>

      <p className="sr-only" role="status">
        {status}
      </p>

      {showingPause ? (
        <div className="drift-overlay" role="group" aria-label="Permainan dijeda">
          <div className="drift-panel">
            <p className="drift-kicker">Dijeda</p>
            <h3 className="drift-panel-title">Drift menunggu.</h3>
            <p className="drift-panel-text">
              {hostPaused
                ? 'Dijeda oleh bilah atas. Tekan tombol lanjut di bilah atas untuk meneruskan.'
                : 'Waktu ditahan. Tekan Esc atau Lanjut untuk meneruskan, atau Ulangi dari awal.'}
            </p>
            <div className="drift-panel-actions">
              <Button variant="primary" className="drift-btn-primary" onClick={game.togglePause} disabled={hostPaused}>
                Lanjut
              </Button>
              <Button variant="secondary" className="drift-btn-secondary" onClick={game.restart} disabled={hostPaused}>
                Ulangi
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {phase === 'done' ? (
        <div className="drift-overlay drift-overlay-result">
          <ResultPanel
            timeMs={state.lastTimeMs}
            bestMs={game.bestMs}
            newRecord={state.record}
            trackName={track.name}
            onRestart={game.start}
          />
        </div>
      ) : null}

      {phase === 'idle' && !game.helpOpen && !game.confirmOpen ? (
        <p className="drift-idle-tip">
          <strong>{track.name}.</strong> {track.blurb}
        </p>
      ) : null}

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {game.announce}
      </p>

      <Modal open={game.helpOpen} title="Cara bermain Drift" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} calm={game.calm} />
      </Modal>

      <Modal open={game.confirmOpen} title="Reset statistik?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
