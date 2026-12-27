import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { Controls, GuideBody, InfoPanel } from './Controls';
import { LifeCanvas } from './LifeCanvas';
import { useLife } from './useLife';
import './sel.css';

const TAGLINE = 'Aturan sederhana, pola yang tak terduga.';

// Bilah atas shell menulis data-paused pada induk kanvas; tab tersembunyi ikut dianggap jeda.
function useHostPaused(rootRef: RefObject<HTMLDivElement | null>): boolean {
  const [hostPaused, setHostPaused] = useState(false);
  useEffect(() => {
    const host = rootRef.current?.closest('.game-canvas-host');
    if (!host) return;
    const sync = () => setHostPaused(host.getAttribute('data-paused') === 'true');
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(host, { attributes: true, attributeFilter: ['data-paused'] });
    return () => observer.disconnect();
  }, [rootRef]);
  return hostPaused;
}

export default function GameOfLifeStudio() {
  const { reducedMotion, muted, toggleMute } = useApp();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hostPaused = useHostPaused(rootRef);
  const life = useLife(hostPaused);
  const active = life.playing && !life.suspended;

  const statusText = active ? 'Berjalan' : life.suspended ? 'Dijeda shell' : 'Dijeda';
  const statusHint =
    life.suspended && life.playing
      ? 'Tab tersembunyi atau bilah atas sedang menjeda simulasi.'
      : 'P untuk jalankan atau jeda, N untuk satu langkah.';

  return (
    <div
      ref={rootRef}
      className="sel-root"
      data-cat="alam"
      data-calm={reducedMotion ? 'true' : 'false'}
      data-paused={active ? 'false' : 'true'}
      data-mode={life.mode}
      role="region"
      aria-label="Sel"
    >
      <header className="sel-head">
        <p className="sel-kicker">Alam · Automata sel</p>
        <h2 className="sel-title">{TAGLINE}</h2>
        <p className="sel-sub">
          Gambar sel hidup, tekan jalankan, lalu amati Conway&apos;s Game of Life melahirkan pola yang tidak pernah kamu
          rencanakan.
        </p>
      </header>

      <Controls
        playing={active}
        suspended={life.suspended}
        speed={life.speed}
        mode={life.mode}
        muted={muted}
        canUndo={life.canUndo}
        lastPattern={life.lastPattern}
        onTogglePlay={life.togglePlay}
        onStep={life.stepOnce}
        onClear={life.clearAll}
        onRandom={life.randomAll}
        onUndo={life.undoLast}
        onToggleMode={life.toggleMode}
        onSpeed={life.setSpeedValue}
        onPattern={life.placePattern}
        onToggleMute={toggleMute}
        onOpenGuide={life.openGuide}
      />

      <div className="sel-stage">
        <LifeCanvas
          gridRef={life.gridRef}
          prevRef={life.prevRef}
          canvasRef={canvasRef}
          revision={life.revision}
          generation={life.generation}
          speed={life.speed}
          paused={!active}
          mode={life.mode}
          cursor={life.cursor}
          calm={reducedMotion}
          onPaintStart={life.onPaintStart}
          onStrokeEnd={life.onStrokeEnd}
          onBlip={life.onBlip}
          onTick={life.onTick}
        />
        <p className="sel-stage-tag" aria-hidden="true">
          Piringan 100 x 100
        </p>
        {!active ? (
          <p className="sel-stage-paused" role="status">
            {life.suspended ? 'Dijeda' : 'Dijeda, tekan P untuk berjalan'}
          </p>
        ) : null}
        {life.mode === 'hapus' ? (
          <p className="sel-stage-mode" role="status">
            Kuas hapus
          </p>
        ) : null}
      </div>

      <div className="sel-hud" role="group" aria-label="Status piringan">
        <span className="sel-stat">
          <span className="sel-stat-label">Generasi</span>
          <span className="sel-stat-value num">{formatNumber(life.generation)}</span>
        </span>
        <span className="sel-stat">
          <span className="sel-stat-label">Sel hidup</span>
          <span className="sel-stat-value num">{formatNumber(life.alive)}</span>
        </span>
        <span className="sel-stat">
          <span className="sel-stat-label">Kecepatan</span>
          <span className="sel-stat-value num">{formatNumber(life.speed)} gen/dtk</span>
        </span>
        <span className="sel-stat">
          <span className="sel-stat-label">Status</span>
          <span className={active ? 'sel-stat-state sel-stat-state-live' : 'sel-stat-state'}>{statusText}</span>
        </span>
        <span className="sel-hud-note">{statusHint}</span>
      </div>

      <InfoPanel />

      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {life.announce}
      </span>

      <Modal open={life.guideOpen} title="Cara bermain Sel" onClose={life.closeGuide}>
        <GuideBody onStart={life.startFromGuide} />
      </Modal>
    </div>
  );
}
