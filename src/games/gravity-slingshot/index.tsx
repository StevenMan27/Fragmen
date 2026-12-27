// Ketapel Gravitasi: mesin permainan, input seret dan papan ketik, loop fisika, suara, dan simpan progres.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { formatNumber } from '../../engine/format';
import { useKeyboard } from '../../engine/input';
import { useGameLoop } from '../../engine/loop';
import { clamp, wrap } from '../../engine/math';
import { clampInt } from '../../engine/save';
import { useSound } from '../../engine/sound';
import { useGameAsset } from '../../lib/useGameAsset';
import { LEVELS, WIN_NOTES, loadProgress, saveProgress } from './levels';
import { MIN_POWER, createShip, createView, defaultAim, emit, nearestGap, predictPath, stepFlight, stepParticles } from './physics';
import { Slingshot, renderScene } from './Slingshot';
import type { Scene } from './Slingshot';
import type { Aim, Level, LoseReason, Particle, ShipState, Status, TrailPoint } from './types';
import { Hint, Hud, IntroPanel, LostPanel, META, Tools, WonPanel, statusText } from './ui';
import './ketapel.css';

const KEY_MAP: Record<string, string> = {
  ArrowLeft: 'angleLeft', ArrowRight: 'angleRight', ArrowUp: 'powerUp', ArrowDown: 'powerDown',
  Space: 'launch', Enter: 'launch', KeyR: 'restart', KeyP: 'pause', Escape: 'pause',
};
const AIM_KEYS: Readonly<Record<string, readonly [number, number]>> = {
  angleLeft: [2, 0], angleRight: [-2, 0], powerUp: [0, 0.04], powerDown: [0, -0.04],
};
const TRAIL_MAX = 900;
const HUM_GAP = 150;
const HUM_EVERY = 0.4;
const SPARK_EVERY = 0.06;
const BURST_MS = 900;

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
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', sync); };
  }, [rootRef]);
  return paused;
}

function isControl(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a, dialog') !== null;
}
function levelAt(index: number): Level {
  return LEVELS[index] ?? LEVELS[0];
}

export default function GravitySlingshot() {
  const { reducedMotion } = useApp();
  const sound = useSound();
  const cover = useGameAsset(META, 'cover');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef(createView());
  const shellPaused = useShellPaused(rootRef);
  const [index, setIndex] = useState<number>(loadProgress);
  const level = levelAt(index);
  const [status, setStatus] = useState<Status>('intro');
  const [aim, setAim] = useState<Aim>(() => defaultAim(level));
  const [attempts, setAttempts] = useState(0);
  const [reason, setReason] = useState<LoseReason | null>(null);
  const [paused, setPaused] = useState(false);
  const [burst, setBurst] = useState(false);
  const [announce, setAnnounce] = useState('Ketapel Gravitasi siap dimulai.');
  const shipRef = useRef<ShipState>(createShip(level));
  const trailRef = useRef<TrailPoint[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const engineRef = useRef({ acc: 0, heading: 0, time: 0, hum: 0, spark: 0 });
  const burstTimer = useRef(0);
  const live = useRef({ status, index, aim, paused, shell: shellPaused });
  live.current = { status, index, aim, paused, shell: shellPaused };
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const reduceRef = useRef(reducedMotion);
  reduceRef.current = reducedMotion;
  const preview = useMemo(() => predictPath(level, aim), [level, aim]);

  const resetRound = useCallback((next: number) => {
    const fresh = levelAt(next);
    const startAim = defaultAim(fresh);
    shipRef.current = createShip(fresh);
    trailRef.current = [];
    particlesRef.current = [];
    engineRef.current = { ...engineRef.current, acc: 0, heading: 0, hum: 0 };
    window.clearTimeout(burstTimer.current);
    setBurst(false);
    live.current = { ...live.current, index: next, status: 'aim', aim: startAim };
    setIndex(next); setStatus('aim'); setReason(null); setAim(startAim);
  }, []);

  const beginLevel = useCallback((next: number) => {
    const safe = clampInt(next, 0, LEVELS.length - 1, 0);
    resetRound(safe);
    setAttempts(0);
    saveProgress(safe);
    setAnnounce(`Level ${formatNumber(safe + 1)}: ${levelAt(safe).name}. ${levelAt(safe).hint}`);
  }, [resetRound]);

  const start = useCallback(() => {
    soundRef.current.unlock();
    setStatus('aim');
    setAnnounce(`Level ${formatNumber(live.current.index + 1)}: siap diluncurkan.`);
    rootRef.current?.focus();
  }, []);

  const launch = useCallback(() => {
    const now = live.current;
    if (now.status !== 'aim' || now.paused || now.shell) return;
    const ship = createShip(levelAt(now.index), now.aim);
    shipRef.current = ship;
    trailRef.current = [{ x: ship.x, y: ship.y }];
    particlesRef.current = [];
    engineRef.current = { ...engineRef.current, acc: 0, heading: Math.atan2(ship.vy, ship.vx), hum: 0 };
    live.current = { ...now, status: 'fly' };
    setStatus('fly'); setAttempts((value) => value + 1); setReason(null);
    setAnnounce(`Level ${formatNumber(now.index + 1)}: meluncur`);
    soundRef.current.unlock();
    soundRef.current.noise({ duration: 0.32, gain: 0.12, filterFreq: 1100 });
    soundRef.current.tone({ freq: 300, slideTo: 760, duration: 0.28, type: 'triangle', gain: 0.07 });
  }, []);

  const restart = useCallback(() => {
    if (live.current.status === 'intro') return;
    resetRound(live.current.index);
    setAnnounce(`Level ${formatNumber(live.current.index + 1)} diulang.`);
  }, [resetRound]);

  const finish = useCallback((outcome: 'won' | LoseReason) => {
    const ship = shipRef.current;
    const at = live.current.index;
    const won = outcome === 'won';
    live.current = { ...live.current, status: won ? 'won' : 'lost' };
    setStatus(won ? 'won' : 'lost');
    if (!won) setReason(outcome);
    emit(particlesRef.current, ship.x, ship.y, won ? 22 : 28, won ? '#67e8f9' : '#fb7185', won ? 190 : 280);
    if (won) {
      saveProgress(at + 1);
      soundRef.current.sequence(WIN_NOTES, { duration: 0.32, gain: 0.1, type: 'sine', gap: 0.09 });
      setAnnounce('Mencapai target');
      return;
    }
    window.clearTimeout(burstTimer.current);
    setBurst(true);
    burstTimer.current = window.setTimeout(() => setBurst(false), BURST_MS);
    soundRef.current.tone({ freq: 130, slideTo: 30, duration: 0.65, type: 'triangle', gain: 0.24 });
    soundRef.current.noise({ duration: 0.55, gain: 0.2, filterFreq: 340 });
    setAnnounce(outcome === 'crash' ? 'Menabrak planet' : outcome === 'bounds' ? 'Roket keluar medan' : 'Waktu habis');
  }, []);

  useEffect(() => () => window.clearTimeout(burstTimer.current), []);

  const onPullStart = useCallback((): Aim | null => {
    const now = live.current;
    if (now.status !== 'aim' || now.paused || now.shell) return null;
    soundRef.current.unlock();
    return now.aim;
  }, []);

  const drawFrame = (elapsed: number) => {
    const now = live.current;
    const scene: Scene = {
      level, status: now.status, aim: now.aim, preview: preview.points, previewEnd: preview.end,
      ship: shipRef.current, trail: trailRef.current, particles: particlesRef.current, heading: engineRef.current.heading,
    };
    renderScene(canvasRef.current, viewRef.current, scene, reduceRef.current, elapsed);
  };

  useKeyboard(KEY_MAP, (action, pressed, event) => {
    if (!pressed) return;
    const now = live.current;
    if (now.status === 'intro') {
      if (action === 'launch' && !isControl(event.target)) { event.preventDefault(); start(); }
      return;
    }
    const delta = AIM_KEYS[action];
    if (delta) {
      event.preventDefault();
      if (now.status === 'aim' && !now.paused && !now.shell) {
        setAim({ angle: wrap(now.aim.angle + delta[0], 0, 360), power: clamp(now.aim.power + delta[1], MIN_POWER, 1) });
      }
      return;
    }
    if (event.repeat) return;
    event.preventDefault();
    if (action === 'launch') { if (!isControl(event.target)) launch(); }
    else if (action === 'restart') restart();
    else if (action === 'pause') setPaused((value) => !value);
  });

  useGameLoop((dt, elapsed) => {
    const engine = engineRef.current;
    engine.time = elapsed;
    if (live.current.status === 'fly') {
      const fresh = levelAt(live.current.index);
      const ship = shipRef.current;
      const step = stepFlight(ship, fresh, engine.acc, dt);
      engine.acc = step.acc;
      engine.heading = Math.atan2(ship.vy, ship.vx);
      const trail = trailRef.current;
      const tail = trail[trail.length - 1];
      if (!tail || Math.hypot(ship.x - tail.x, ship.y - tail.y) > 2.5) {
        trail.push({ x: ship.x, y: ship.y });
        if (trail.length > TRAIL_MAX) trail.shift();
      }
      if (elapsed - engine.spark > SPARK_EVERY) {
        engine.spark = elapsed;
        emit(particlesRef.current, ship.x - ship.vx * 0.03, ship.y - ship.vy * 0.03, 1, '#fdba74', 26);
      }
      const gap = nearestGap(ship.x, ship.y, fresh.planets);
      if (gap < HUM_GAP && elapsed - engine.hum > HUM_EVERY) {
        engine.hum = elapsed;
        soundRef.current.tone({ freq: 150 + 140 * clamp(1 - gap / HUM_GAP, 0, 1), duration: 0.38, type: 'sine', gain: 0.035 });
      }
      if (step.outcome) finish(step.outcome);
    }
    stepParticles(particlesRef.current, dt);
    drawFrame(elapsed);
  }, { paused: shellPaused || paused || status === 'intro' || status === 'won' || status === 'lost', maxDt: 0.04 });

  useEffect(() => { if (paused) setAnnounce('Permainan dijeda.'); }, [paused]);

  const held = paused || shellPaused;
  const last = index === LEVELS.length - 1;
  const panel = status === 'intro' || status === 'won' || status === 'lost';

  return (
    <div ref={rootRef} className="ketapel-root" role="region" aria-label="Ketapel Gravitasi" tabIndex={-1} data-burst={burst ? 'true' : 'false'}>
      <Slingshot
        canvasRef={canvasRef} viewRef={viewRef} onResize={() => drawFrame(engineRef.current.time)}
        onPullStart={onPullStart} onPull={setAim} onPullEnd={launch} onPullCancel={() => undefined}
      />
      <Hud
        levelNo={formatNumber(index + 1)} total={formatNumber(LEVELS.length)} name={level.name}
        status={statusText(status, held, reason)} power={aim.power} attempts={attempts}
      />
      <Tools muted={sound.muted} onRestart={restart} onMute={sound.toggleMute} />
      <Hint />
      {held && !panel ? (
        <p className="ketapel-paused" role="status">
          Dijeda. {shellPaused ? 'Tekan tombol jeda di bilah atas untuk lanjut.' : 'Tekan P atau Esc untuk lanjut.'}
        </p>
      ) : null}
      {status === 'intro' ? (
        <IntroPanel
          cover={cover} levelNo={formatNumber(index + 1)} total={formatNumber(LEVELS.length)}
          level={level} onStart={start}
        />
      ) : null}
      {status === 'won' ? (
        <WonPanel
          levelNo={formatNumber(index + 1)} attempts={attempts} last={last}
          onNext={() => beginLevel(last ? 0 : index + 1)} onAgain={restart}
        />
      ) : null}
      {status === 'lost' ? (
        <LostPanel levelNo={formatNumber(index + 1)} reason={reason} attempts={attempts} onRetry={restart} />
      ) : null}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announce}</p>
    </div>
  );
}
