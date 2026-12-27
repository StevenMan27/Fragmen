// Pendarat: mesin permainan, loop gambar, input tahan, suara, dan simpan rekor.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useKeyboard } from '../../engine/input';
import { useGameLoop } from '../../engine/loop';
import { useSound } from '../../engine/sound';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { GuideModal, Hint, HudBar, PausePanel, ResultPanel, StartScreen, Tools } from './Hud';
import { createScene, renderScene, updateScene, useLanderCanvas } from './Lander';
import {
  CHORD, WORLD_H, announceFlight, announceImpact, betterBest, createState, loadBest, readHud, resetState, sameHud,
  saveBest, scoreOf, step,
} from './physics';
import type { Best, HoldKind, Impact, Phase, Result, Scene, State } from './types';
import './pendarat.css';

const FALLBACK_META: GameMeta = {
  slug: 'zero-g-lander', name: 'Pendarat', tagline: 'Turun tanpa gravitasi, tanpa panik.',
  description: 'Kendalikan pendarat di medan gravitasi rendah dengan bahan bakar terbatas dan pendaratan lembut.',
  category: 'ruang', shell: 'immersive', priority: 'B', batch: 3, cover: 'images/covers/zero-g-lander.webp',
  controls: [{ action: 'Dorong', keys: ['Atas', 'W', 'Tahan'] }], duration: 'quick', hasAudio: true,
  supportsKeyboard: true, supportsTouch: true, addedAt: '2026-12-27', version: '1.0.0',
};
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'zero-g-lander')?.meta ?? FALLBACK_META;

const KEY_MAP: Record<string, string> = {
  ArrowUp: 'thrust', KeyW: 'thrust', Space: 'thrust', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyP: 'pause', Escape: 'pause', KeyR: 'restart', Enter: 'confirm',
};
const SYNC_SECONDS = 0.12;
const ANNOUNCE_SECONDS = 1;

// Bilah atas shell menandai jeda lewat data-paused pada induk; tab tersembunyi ikut menghentikan loop.
function useShellPaused(rootRef: RefObject<HTMLDivElement | null>): boolean {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const host = rootRef.current?.closest('.game-canvas-host');
    if (!host) return;
    const sync = () => setPaused(host.getAttribute('data-paused') === 'true' || document.hidden);
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(host, { attributes: true, attributeFilter: ['data-paused'] });
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [rootRef]);
  return paused;
}

function isControl(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a, dialog') !== null;
}

export default function ZeroGLander() {
  const { reducedMotion } = useApp();
  const sound = useSound();
  const cover = useGameAsset(META, 'cover');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<Scene | null>(null);
  const shellPaused = useShellPaused(rootRef);
  const [best, setBest] = useState<Best>(loadBest);
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<Result | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [hud, setHud] = useState({ alt: 0, vy: 0, vx: 0, fuel: 100 });
  const [held, setHeld] = useState<HoldKind[]>([]);
  const [announce, setAnnounce] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);

  const worldRef = useRef(WORLD_H * 1.8);
  const stateRef = useRef<State>(createState(WORLD_H * 1.8));
  const phaseRef = useRef<Phase>('idle');
  const bestRef = useRef<Best>(best);
  const holdRef = useRef<Set<HoldKind>>(new Set());
  const pointersRef = useRef<Map<number, HoldKind>>(new Map());
  const reduceRef = useRef(reducedMotion);
  const syncRef = useRef(0);
  const announceRef = useRef(0);
  const thrustSoundRef = useRef(0);
  const soundRef = useRef(sound);
  reduceRef.current = reducedMotion;
  soundRef.current = sound;
  if (!sceneRef.current) sceneRef.current = createScene();
  useLanderCanvas(canvasRef, sceneRef);

  const goPhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const syncHud = useCallback(() => {
    const next = readHud(stateRef.current, worldRef.current);
    setHud((prev) => {
      if (sameHud({ altitude: prev.alt, vy: prev.vy, vx: prev.vx, fuel: prev.fuel }, next)) return prev;
      return { alt: next.altitude, vy: next.vy, vx: next.vx, fuel: next.fuel };
    });
  }, []);

  const releaseAll = useCallback(() => {
    holdRef.current.clear();
    pointersRef.current.clear();
    setHeld([]);
  }, []);

  useEffect(() => {
    if (shellPaused) releaseAll();
  }, [shellPaused, releaseAll]);

  const startFlight = useCallback((fresh: boolean) => {
    const s = stateRef.current;
    if (fresh) resetState(s, worldRef.current);
    releaseAll();
    setResult(null);
    setNewBest(false);
    syncHud();
    syncRef.current = 0;
    announceRef.current = ANNOUNCE_SECONDS;
    goPhase('playing');
    soundRef.current.unlock();
    setAnnounce('Mesin menyala. Turunkan pendarat ke landasan jingga.');
  }, [goPhase, releaseAll, syncHud]);

  // Hentikan pendarat: hitung skor, simpan rekor, bunyikan suara, lalu tampilkan hasil.
  const finish = useCallback((s: State, impact: Impact) => {
    const score = impact.kind === 'landed' ? scoreOf(s.fuel, impact.speed) : 0;
    releaseAll();
    setResult({ ...impact, score });
    syncHud();
    setAnnounce(announceImpact(impact));
    if (impact.kind === 'landed') {
      const improved = betterBest(bestRef.current, score, impact.speed);
      setNewBest(improved);
      if (improved) {
        const next: Best = { score, speed: impact.speed };
        bestRef.current = next;
        setBest(next);
        saveBest(next);
      }
      soundRef.current.sequence([...CHORD], { duration: 0.3, gain: 0.12, type: 'sine', gap: 0.09 });
      if (sceneRef.current) sceneRef.current.flash = 0.3;
    } else {
      soundRef.current.tone({ freq: 110, slideTo: 28, duration: 0.7, type: 'triangle', gain: 0.28 });
      soundRef.current.noise({ duration: 0.6, gain: 0.24, filterFreq: 380 });
      if (sceneRef.current) {
        sceneRef.current.flash = 1;
        sceneRef.current.shake = 1;
      }
    }
    goPhase(impact.kind === 'landed' ? 'landed' : 'crashed');
  }, [goPhase, releaseAll, syncHud]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'playing') {
      releaseAll();
      goPhase('paused');
      setAnnounce('Permainan dijeda.');
    } else if (phaseRef.current === 'paused') {
      goPhase('playing');
      setAnnounce('Permainan dilanjutkan.');
    }
  }, [goPhase, releaseAll]);

  const guideOpenRef = useRef(guideOpen);
  guideOpenRef.current = guideOpen;
  const restart = useCallback(() => startFlight(true), [startFlight]);
  useEffect(() => {
    if (shellPaused) releaseAll();
  }, [shellPaused, releaseAll]);

  // Tombol tahan saat layar awal langsung memulai pendaratan, lalu ikut ditahan.
  const hold = useCallback((kind: HoldKind, active: boolean, pointerId?: number) => {
    if (active && phaseRef.current === 'idle') startFlight(false);
    if (active) {
      if (pointerId !== undefined) pointersRef.current.set(pointerId, kind);
      holdRef.current.add(kind);
    } else if (pointerId !== undefined) {
      const mapped = pointersRef.current.get(pointerId);
      pointersRef.current.delete(pointerId);
      if (mapped && !Array.from(pointersRef.current.values()).includes(mapped)) holdRef.current.delete(mapped);
    } else {
      holdRef.current.delete(kind);
    }
    setHeld(Array.from(holdRef.current));
  }, [startFlight]);

  useKeyboard(KEY_MAP, (action, pressed, event) => {
    if (guideOpenRef.current) return;
    if (action === 'thrust' || action === 'left' || action === 'right') {
      // Spasi pada tombol yang fokus tetap milik tombol itu.
      if (isControl(event.target) && event.code === 'Space') return;
      event.preventDefault();
      const now = phaseRef.current;
      if (now === 'playing' || now === 'idle') hold(action, pressed);
      return;
    }
    if (!pressed || event.repeat) return;
    if (action === 'pause') {
      if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
        event.preventDefault();
        togglePause();
      }
    } else if (action === 'restart') {
      event.preventDefault();
      restart();
    } else if (action === 'confirm' && !isControl(event.target)) {
      event.preventDefault();
      if (phaseRef.current === 'paused') togglePause();
      else if (phaseRef.current !== 'playing') restart();
    }
  }, { preventDefault: false });

  useGameLoop((dt, elapsed) => {
    const scene = sceneRef.current;
    if (!scene) return;
    // Lebar dunia mengikuti rasio layar; fisika dan gambar selalu memakai dunia yang sama.
    worldRef.current = scene.worldW;
    const s = stateRef.current;
    const worldW = worldRef.current;
    const current = phaseRef.current;
    const holdSet = holdRef.current;
    const input = { thrust: holdSet.has('thrust'), left: holdSet.has('left'), right: holdSet.has('right') };
    const side = input.right === input.left ? 0 : input.right ? 1 : -1;
    let impact: Impact | null = null;
    if (current === 'playing') impact = step(s, input, dt, worldW);
    const thrusting = current === 'playing' && input.thrust && s.fuel > 0 && impact === null;
    updateScene(scene, dt, thrusting, side, reduceRef.current);

    // Suara dorong: denyut noise pendek tiap 0,14 detik selama mesin menyala, bukan tiap bingkai.
    if (thrusting && elapsed - thrustSoundRef.current > 0.14) {
      thrustSoundRef.current = elapsed;
      soundRef.current.noise({ duration: 0.14, gain: 0.075, filterFreq: 520 });
      soundRef.current.tone({ freq: 72, duration: 0.14, type: 'sawtooth', gain: 0.025 });
    }
    if (impact) finish(s, impact);

    if (current === 'playing' && impact === null) {
      syncRef.current = Math.max(0, syncRef.current - dt);
      if (syncRef.current <= 0) {
        syncRef.current = SYNC_SECONDS;
        syncHud();
      }
      announceRef.current = Math.max(0, announceRef.current - dt);
      if (announceRef.current <= 0) {
        announceRef.current = ANNOUNCE_SECONDS;
        setAnnounce(announceFlight(s, worldW));
      }
    }
    const phaseNow = phaseRef.current;
    renderScene(canvasRef.current?.getContext('2d') ?? null, {
      state: s,
      scene,
      phase: phaseNow,
      thrusting: phaseNow === 'playing' && holdSet.has('thrust') && s.fuel > 0,
      reduced: reduceRef.current,
      time: elapsed,
    });
  }, { paused: shellPaused || phase === 'paused' || guideOpen, maxDt: 0.05 });

  const closeGuide = useCallback(() => setGuideOpen(false), []);

  return (
    <div ref={rootRef} className="darat-root" role="region" aria-label="Pendarat" data-phase={phase}>
      <canvas ref={canvasRef} className="darat-canvas" aria-hidden="true" />

      <HudBar alt={hud.alt} vy={hud.vy} vx={hud.vx} fuel={hud.fuel} best={best.score} held={held} phase={phase} onHold={hold} />
      <Tools
        phase={phase}
        muted={sound.muted}
        onPause={togglePause}
        onRestart={restart}
        onMute={sound.toggleMute}
        onGuide={() => setGuideOpen(true)}
      />
      <Hint />

      {phase === 'idle' ? <StartScreen cover={cover} best={best} onStart={() => startFlight(true)} /> : null}
      {phase === 'paused' ? <PausePanel onResume={togglePause} onRestart={restart} /> : null}
      {result && (phase === 'landed' || phase === 'crashed') ? (
        <ResultPanel result={result} best={best} newBest={newBest} onRestart={restart} />
      ) : null}

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announce}
      </p>
      <GuideModal open={guideOpen} onClose={closeGuide} />
    </div>
  );
}
