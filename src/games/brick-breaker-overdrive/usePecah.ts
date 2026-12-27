// Pecah: mesin permainan. Loop, input, suara, simpan, dan perpindahan fase.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useGameLoop } from '../../engine/loop';
import { useKeyboard } from '../../engine/input';
import { useSound } from '../../engine/sound';
import { createFpsMonitor } from '../../engine/perf';
import { formatNumber } from '../../engine/format';
import { createScene, renderScene } from './BricksCanvas';
import {
  IDLE_HUD, createState, launch, readHud, resetGame, sameHud, startLevel, step,
} from './engine';
import {
  KEY_MAP, LEVELS, POWER_LABEL, announceText, betterBest, isNewBest, loadBest, playEvents, playLaunch, playLevel,
  playPower, playWin, saveBest,
} from './rules';
import type { Best, GameState, HudState, Phase, PowerKind, Scene } from './rules';

export interface PecahEngine {
  stateRef: RefObject<GameState>;
  sceneRef: RefObject<Scene>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  phase: Phase;
  hud: HudState;
  best: Best;
  newBest: boolean;
  slowMode: boolean;
  muted: boolean;
  toggleMute: () => void;
  announce: string;
  guideOpen: boolean;
  setGuideOpen: (open: boolean) => void;
  launchBall: () => void;
  togglePause: () => void;
  restart: () => void;
  nextLevel: () => void;
  toggleSlow: () => void;
}

const CLEAR_DELAY = 1.5;
const SYNC_SECONDS = 0.12;
const SLOW_FPS = 34;
// Spasi pada tombol atau tautan yang fokus tetap milik elemen itu.
function isControl(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a, dialog') !== null;
}

export function usePecah(reducedMotion: boolean): PecahEngine {
  const sound = useSound();
  const [initial] = useState(createState);
  const stateRef = useRef<GameState>(initial);
  const sceneRef = useRef<Scene>(createScene());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [best, setBest] = useState<Best>(loadBest);
  const bestRef = useRef<Best>(best);
  const [phase, setPhase] = useState<Phase>('jalan');
  const phaseRef = useRef<Phase>('jalan');
  const [hud, setHud] = useState<HudState>(IDLE_HUD);
  const hudRef = useRef<HudState>(hud);
  const [slowMode, setSlowMode] = useState(false);
  const slowRef = useRef(false);
  const [newBest, setNewBest] = useState(false);
  const [announce, setAnnounce] = useState('Pecah. Tekan Spasi untuk meluncurkan bola.');
  const [guideOpen, setGuideOpenState] = useState(false);
  const guideRef = useRef(false);
  const wasPausedRef = useRef(false);
  const leftRef = useRef(false);
  const rightRef = useRef(false);
  const clearTimerRef = useRef(0);
  const syncRef = useRef(0);
  const reducedRef = useRef(reducedMotion);
  const soundRef = useRef(sound);
  const fpsRef = useRef(createFpsMonitor());
  const lowRef = useRef(false);
  const stepOptionsRef = useRef({
    input: { left: false, right: false },
    opts: { reduced: reducedMotion, lowPower: false, slowMode: false },
  });
  const stepOptions = stepOptionsRef.current;
  reducedRef.current = reducedMotion;
  soundRef.current = sound;

  const goPhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const pushAnnounce = useCallback((message: string) => {
    const state = stateRef.current;
    setAnnounce(`${message} ${announceText(state.score, state.lives, state.level, state.bricksLeft)}`);
  }, []);

  const commitBest = useCallback((state: GameState, finished: boolean) => {
    const previous = bestRef.current;
    const next = betterBest(previous, state.score, state.level);
    if (next.score === previous.score && next.level === previous.level) return;
    if (finished) {
      setNewBest(isNewBest(previous, state.score));
      saveBest(next);
    }
    bestRef.current = next;
    setBest(next);
  }, []);

  const syncHud = useCallback(() => {
    const next = readHud(stateRef.current);
    if (sameHud(next, hudRef.current)) return;
    hudRef.current = next;
    setHud(next);
  }, []);

  const doLaunch = useCallback(() => {
    if (phaseRef.current !== 'jalan') return;
    if (!launch(stateRef.current)) return;
    soundRef.current.unlock();
    playLaunch(soundRef.current);
    syncHud();
  }, [syncHud]);

  const restart = useCallback(() => {
    resetGame(stateRef.current);
    setNewBest(false);
    clearTimerRef.current = 0;
    goPhase('jalan');
    pushAnnounce('Ulangi dari level 1.');
    syncHud();
  }, [goPhase, pushAnnounce, syncHud]);

  const togglePause = useCallback(() => {
    const current = phaseRef.current;
    if (current === 'jalan') { goPhase('jeda'); setAnnounce('Jeda. Tekan P atau Esc untuk lanjut.'); }
    else if (current === 'jeda') { goPhase('jalan'); setAnnounce('Lanjut.'); }
    else if (current === 'tamat' || current === 'juara') restart();
  }, [goPhase, restart]);

  const nextLevel = useCallback(() => {
    const state = stateRef.current;
    clearTimerRef.current = 0;
    startLevel(state, state.level + 1);
    goPhase('jalan');
    pushAnnounce(`Level ${formatNumber(state.level)}.`);
    syncHud();
  }, [goPhase, pushAnnounce, syncHud]);
  const toggleSlow = useCallback(() => {
    const next = !slowRef.current;
    slowRef.current = next;
    setSlowMode(next);
    setAnnounce(next ? 'Mode lambat menyala, kecepatan 70 persen.' : 'Mode lambat mati.');
  }, []);
  const setGuideOpen = useCallback(
    (open: boolean) => {
      guideRef.current = open;
      setGuideOpenState(open);
      if (open) {
        wasPausedRef.current = phaseRef.current !== 'jalan';
        if (phaseRef.current === 'jalan') {
          goPhase('jeda');
          setAnnounce('Panduan dibuka. Permainan dijeda.');
        }
        return;
      }
      if (wasPausedRef.current || phaseRef.current !== 'jeda') return;
      goPhase('jalan');
      setAnnounce('Panduan ditutup. Lanjut.');
    },
    [goPhase],
  );

  useKeyboard(
    KEY_MAP,
    (action, pressed, event) => {
      if (guideRef.current) return;
      // Panah menggerakkan papan dan tidak boleh menggulir halaman.
      if (action === 'left' || action === 'right') {
        event.preventDefault();
        if (action === 'left') leftRef.current = pressed;
        else rightRef.current = pressed;
        return;
      }
      if (!pressed) return;
      if (action === 'launch') {
        if (event.repeat || isControl(event.target)) return;
        event.preventDefault();
        if (phaseRef.current === 'jalan') doLaunch();
        else if (phaseRef.current === 'tamat' || phaseRef.current === 'juara') restart();
        return;
      }
      if (event.repeat) return;
      if (action === 'pause') { event.preventDefault(); togglePause(); }
      else if (action === 'restart') { event.preventDefault(); restart(); }
    },
    { preventDefault: false },
  );

  // Tab pindah saat bola berjalan: jeda otomatis.
  useEffect(() => {
    const onHidden = () => {
      if (!document.hidden) return;
      leftRef.current = false;
      rightRef.current = false;
      if (phaseRef.current !== 'jalan') return;
      goPhase('jeda');
      setAnnounce('Tab disembunyikan. Permainan dijeda.');
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [goPhase]);

  // Simpan skor terbaik saat komponen dilepas.
  useEffect(() => () => {
    const state = stateRef.current;
    const previous = bestRef.current;
    const next = betterBest(previous, state.score, state.level);
    if (next.score !== previous.score || next.level !== previous.level) saveBest(next);
  }, []);

  const endRound = useCallback(
    (state: GameState, won: boolean) => {
      commitBest(state, true);
      clearTimerRef.current = 0;
      goPhase(won ? 'juara' : 'tamat');
      if (won) playWin(soundRef.current);
      pushAnnounce(won ? 'Semua level tamat. Kamu juara!' : 'Bola habis. Permainan selesai.');
    },
    [commitBest, goPhase, pushAnnounce],
  );
  const onPower = useCallback((kind: PowerKind) => {
    playPower(soundRef.current, kind);
    pushAnnounce(`${POWER_LABEL[kind]} didapat.`);
  }, [pushAnnounce]);

  useGameLoop(
    (dt) => {
      const state = stateRef.current;
      const scene = sceneRef.current;
      const current = phaseRef.current;
      const reduced = reducedRef.current;
      if (fpsRef.current.sample(dt).fps < SLOW_FPS) lowRef.current = true;

      if (current === 'lengkap') {
        clearTimerRef.current -= dt;
        if (clearTimerRef.current <= 0) nextLevel();
      } else if (current === 'jalan') {
        stepOptions.input.left = leftRef.current;
        stepOptions.input.right = rightRef.current;
        stepOptions.opts.reduced = reduced;
        stepOptions.opts.lowPower = scene.lowPower || lowRef.current;
        stepOptions.opts.slowMode = slowRef.current;
        step(state, dt, stepOptions.input, stepOptions.opts);
        const ev = state.events;
        if (ev.paddleHit || ev.brickHit || ev.brickBreak || ev.lost || ev.cleared || ev.over) {
          playEvents(soundRef.current, ev);
        }
        if (ev.paddleHit || ev.brickHit || ev.brickBreak) commitBest(state, false);
        if (ev.power) onPower(ev.power);
        if (ev.lost) pushAnnounce(`Bola jatuh. ${state.lives} nyawa tersisa.`);
        if (ev.over) endRound(state, false);
        else if (ev.cleared) {
          playLevel(soundRef.current);
          clearTimerRef.current = CLEAR_DELAY;
          if (state.level >= LEVELS) {
            endRound(state, true);
          } else {
            commitBest(state, false);
            goPhase('lengkap');
            pushAnnounce(`Level ${formatNumber(state.level)} selesai.`);
          }
        }
        syncRef.current += dt;
        if (syncRef.current >= SYNC_SECONDS) {
          syncRef.current = 0;
          syncHud();
        }
      }

      renderScene(
        canvasRef.current?.getContext('2d') ?? null,
        scene,
        state,
        reduced,
        slowRef.current || state.slowTimer > 0,
      );
    },
    { maxDt: 0.04, paused: phase === 'jeda' },
  );

  return {
    stateRef, sceneRef, canvasRef, stageRef, phase, hud, best, newBest,
    slowMode, muted: sound.muted, toggleMute: sound.toggleMute, announce,
    guideOpen, setGuideOpen, launchBall: doLaunch,
    togglePause, restart, nextLevel, toggleSlow,
  };
}
