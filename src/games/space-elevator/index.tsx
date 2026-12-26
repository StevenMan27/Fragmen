import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { useLift } from './useLift';
import {
  Announce,
  ClimbButtons,
  FactCard,
  FactSheet,
  FinishNotice,
  GuideModal,
  LayerMarkers,
  Readout,
  Tools,
} from './LiftChrome';
import './styles.css';

const FALLBACK_META: GameMeta = {
  slug: 'space-elevator',
  name: 'Lift ke Langit',
  tagline: 'Naik 36.000 km dengan satu tombol.',
  description: '',
  category: 'ruang',
  shell: 'immersive',
  priority: 'A',
  batch: 2,
  cover: 'images/covers/space-elevator.webp',
  hero: 'images/heroes/space-elevator.webp',
  controls: [{ action: 'Naik', keys: ['Tahan Spasi', 'Tahan'] }],
  duration: 'medium',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
  addedAt: '2026-12-26',
  version: '2.0.0',
};

const META: GameMeta = GAMES.find((game) => game.meta.slug === 'space-elevator')?.meta ?? FALLBACK_META;

// Lift ke Langit: naik 35.786 km lewat lima lapisan atmosfer, satu tombol.
export default function SpaceElevator() {
  const { reducedMotion } = useApp();
  const sound = useSound();
  const lift = useLift(reducedMotion, sound);
  const hero = useGameAsset(META, 'hero');
  const { alt, speed, layer, complete, announce, factsOpen, guideOpen } = lift;

  return (
    <div
      className="lift-root"
      role="region"
      aria-label="Lift ke Langit"
      data-complete={complete ? 'true' : 'false'}
    >
      <canvas ref={lift.canvasRef} className="lift-canvas" aria-hidden="true" />

      <Readout alt={alt} speed={speed} layer={layer} complete={complete} />

      <Tools
        muted={sound.muted}
        onMute={sound.toggleMute}
        onReset={lift.reset}
        onGuide={() => lift.setGuideOpen(true)}
      />

      <LayerMarkers layer={layer} onJump={lift.jumpTo} />

      {complete ? (
        <FinishNotice alt={alt} onReset={lift.reset} />
      ) : (
        <FactCard layer={layer} hero={hero} onOpen={() => lift.setFactsOpen(true)} />
      )}

      <ClimbButtons atTop={complete} onHold={lift.hold} onRelease={lift.release} />

      <Announce text={announce} />
      <GuideModal open={guideOpen} onClose={() => lift.setGuideOpen(false)} />
      <FactSheet open={factsOpen} onClose={() => lift.setFactsOpen(false)} current={layer} />
    </div>
  );
}
