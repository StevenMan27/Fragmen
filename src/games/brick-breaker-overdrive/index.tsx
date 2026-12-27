// Pecah: Breakout dengan papan responsif, bata berlapis, dan tempo yang makin cepat tiap level.
import { useCallback, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { BricksCanvas } from './BricksCanvas';
import { Hud, KeyHint, GuideModal, Overlays } from './HUD';
import { aimPaddle } from './engine';
import { usePecah } from './usePecah';
import './styles.css';

export default function BrickBreakerOverdrive() {
  const { reducedMotion } = useApp();
  const game = usePecah(reducedMotion);
  const dragRef = useRef(false);

  // Koordinat klien dipetakan ke dunia 600 x 800 memakai letterbox kanvas.
  const aim = useCallback(
    (clientX: number) => {
      const stage = game.stageRef.current;
      const scene = game.sceneRef.current;
      if (!stage || scene.scale <= 0) return;
      aimPaddle(game.stateRef.current, (clientX - stage.getBoundingClientRect().left - scene.ox) / scene.scale);
    },
    [game.stageRef, game.sceneRef, game.stateRef],
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // Panel jeda dan tombolnya harus menerima klik sendiri.
    if (event.target instanceof Element && event.target.closest('.pecah-overlay, button, a')) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Penangkapan penunjuk bisa gagal bila penunjuk sudah dilepas.
    }
    dragRef.current = true;
    aim(event.clientX);
    game.launchBall();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current && event.pointerType !== 'mouse') return;
    aim(event.clientX);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Penangkapan penunjuk mungkin sudah hilang.
    }
  };

  return (
    <div
      className="pecah-root"
      role="region"
      aria-label="Pecah, permainan bola dan bata"
      data-phase={game.phase}
      data-reduced={reducedMotion ? 'true' : 'false'}
    >
      <Hud
        hud={game.hud}
        best={game.best.score}
        phase={game.phase}
        slowMode={game.slowMode}
        muted={game.muted}
        onPause={game.togglePause}
        onRestart={game.restart}
        onSlow={game.toggleSlow}
        onMute={game.toggleMute}
        onGuide={() => game.setGuideOpen(true)}
      />

      <div
        ref={game.stageRef}
        className="pecah-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <BricksCanvas canvasRef={game.canvasRef} sceneRef={game.sceneRef} />
        <Overlays
          phase={game.phase}
          score={game.hud.score}
          level={game.hud.level}
          best={game.best}
          newBest={game.newBest}
          onResume={game.togglePause}
          onRestart={game.restart}
          onNext={game.nextLevel}
        />
      </div>

      <KeyHint phase={game.phase} />
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {game.announce}
      </p>
      <GuideModal open={game.guideOpen} onClose={() => game.setGuideOpen(false)} />
    </div>
  );
}
