// Ayun: mesin permainan bandul ganda. State UI, loop fisika, tarikan, dan papan ketik.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useKeyboard } from '../../engine/input';
import { useGameLoop } from '../../engine/loop';
import { useGameAsset } from '../../lib/useGameAsset';
import {
  DEFAULT_A1, DEFAULT_A2, KEY_STEP, createGhost, createState, dragTo, liveSpeech,
  nudge, readoutOf, releaseHint, sameReadout, toWorld,
} from './physics';
import type { HudReadout, Phase, StatusKey, View } from './physics';
import { Stage, bobUnder, renderScene } from './Pendulum';
import type { RenderInput } from './Pendulum';
import { advanceSim, createSim, launchSim, parkSim, setGhost } from './sim';
import { HelpModal, Hud, Intro, META, isControl, useDark, useShellPaused } from './ui';
import './ayun.css';

const SPEECH_GAP_MS = 500;
const INITIAL_HUD: HudReadout = { a1: 120, a2: 120, energy: 14.7, sep: null };
const KEY_MAP: Record<string, string> = {
  ArrowLeft: 'left', ArrowRight: 'right', Space: 'space', Enter: 'enter',
  KeyR: 'reset', KeyT: 'trail', KeyC: 'compare', KeyP: 'pause', Escape: 'pause', Slash: 'help', '?': 'help',
};

export default function DoublePendulumChaos() {
  const { reducedMotion } = useApp();
  const cover = useGameAsset(META, 'cover');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<View>({ w: 0, h: 0, dpr: 1, cx: 0, cy: 0, scale: 1 });
  const simRef = useRef(createSim(createState(DEFAULT_A1, DEFAULT_A2)));
  const dragRef = useRef<1 | 2 | null>(null);
  const focusRef = useRef<1 | 2>(1);
  const lastSpeechRef = useRef(0);
  const drawRef = useRef<() => void>(() => undefined);
  const shellPaused = useShellPaused(rootRef);
  const dark = useDark();
  const [started, setStarted] = useState(false);
  const [mode, setMode] = useState<Phase>('ready');
  const [trailOn, setTrailOn] = useState(true);
  const [ghostOn, setGhostOn] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [readout, setReadout] = useState<HudReadout>(INITIAL_HUD);
  const [announce, setAnnounce] = useState('Ayun siap. Atur sudut, lalu lepas.');

  const live = useRef({ mode, trailOn, ghostOn, helpOpen, shellPaused, started, reducedMotion, dark });
  live.current = { mode, trailOn, ghostOn, helpOpen, shellPaused, started, reducedMotion, dark };

  const say = useCallback((text: string) => {
    lastSpeechRef.current = performance.now();
    setAnnounce(text);
  }, []);
  const syncHud = useCallback(() => {
    const sim = simRef.current;
    const next = readoutOf(sim.state, live.current.ghostOn ? sim.ghost : null);
    setReadout((prev) => (sameReadout(prev, next) ? prev : next));
  }, []);
  const draw = useCallback(() => {
    const view = viewRef.current;
    if (view.w <= 0 || view.h <= 0) return;
    const sim = simRef.current;
    const l = live.current;
    const input: RenderInput = {
      state: sim.state, ghost: sim.ghost, ghostOn: l.ghostOn, trail: sim.trail, ghostTrail: sim.ghostTrail,
      trailOn: l.trailOn, ready: l.mode === 'ready' || l.mode === 'paused', dragging: l.mode === 'drag',
      focus: dragRef.current ?? focusRef.current, dark: l.dark, calm: l.reducedMotion, time: performance.now() / 1000,
    };
    renderScene(canvasRef.current, view, input);
  }, []);
  drawRef.current = draw;

  const parked = useCallback((fn: () => void) => {
    fn();
    setMode('ready');
    syncHud();
  }, [syncHud]);

  const release = useCallback(() => {
    const l = live.current;
    const idle = l.mode === 'ready' || l.mode === 'drag';
    if (!l.started || l.shellPaused || l.helpOpen || !idle) return;
    launchSim(simRef.current, l.ghostOn);
    setMode('swing');
    syncHud();
    say(`${releaseHint(simRef.current.state.a1, simRef.current.state.a2)} Bandul berayun.`);
  }, [say, syncHud]);

  const start = useCallback(() => {
    setStarted(true);
    say('Ayun siap. Seret bandul atau pakai panah, lalu lepas dengan Spasi.');
    rootRef.current?.focus();
  }, [say]);

  const togglePause = useCallback(() => {
    const l = live.current;
    if (!l.started || l.shellPaused || l.helpOpen) return;
    if (l.mode === 'swing') {
      simRef.current.acc = 0;
      setMode('paused');
      say('Ayun dijeda.');
    } else if (l.mode === 'paused') {
      setMode('swing');
      say('Ayun dilanjutkan.');
    }
  }, [say]);

  const reset = useCallback(() => {
    if (!live.current.started) return;
    dragRef.current = null;
    focusRef.current = 1;
    parked(() => parkSim(simRef.current, createState(DEFAULT_A1, DEFAULT_A2), live.current.ghostOn));
    say(`${releaseHint(DEFAULT_A1, DEFAULT_A2)} Ayun direset.`);
  }, [parked, say]);

  const toggleTrail = useCallback(() => {
    if (!live.current.started) return;
    const next = !live.current.trailOn;
    setTrailOn(next);
    say(next ? 'Jejak dinyalakan.' : 'Jejak dimatikan.');
  }, [say]);

  const toggleGhost = useCallback(() => {
    const l = live.current;
    if (!l.started) return;
    const next = !l.ghostOn;
    setGhost(simRef.current, next, l.mode);
    setGhostOn(next);
    syncHud();
    say(next ? 'Kembaran dengan selisih 0,5 derajat dinyalakan.' : 'Kembaran dimatikan.');
  }, [say, syncHud]);

  const adjust = useCallback((which: 1 | 2, delta: number) => {
    const next = nudge(simRef.current.state, which, delta);
    focusRef.current = which;
    parked(() => parkSim(simRef.current, next, live.current.ghostOn));
    say(releaseHint(next.a1, next.a2));
  }, [parked, say]);

  // Bandul boleh ditangkap kapan saja, termasuk saat berayun: ayunan membeku dan sudut mengikuti penunjuk.
  const onDown = useCallback((x: number, y: number): boolean => {
    const l = live.current;
    if (!l.started || l.shellPaused || l.helpOpen) return false;
    const view = viewRef.current;
    const which = bobUnder(view, simRef.current.state, x, y);
    if (!which) return false;
    const sim = simRef.current;
    parkSim(sim, dragTo(sim.state, which, toWorld(view, x, y)), l.ghostOn);
    dragRef.current = which;
    focusRef.current = which;
    setMode('drag');
    syncHud();
    return true;
  }, [syncHud]);

  const onMove = useCallback((x: number, y: number) => {
    const which = dragRef.current;
    if (which === null) return;
    const sim = simRef.current;
    sim.state = dragTo(sim.state, which, toWorld(viewRef.current, x, y));
    sim.start = sim.state;
    sim.ghost = live.current.ghostOn ? createGhost(sim.state) : null;
    sim.ghostTrail = [];
    syncHud();
    draw();
  }, [draw, syncHud]);

  // Bila jeda shell atau panduan menyela saat menyeret, bandul diturunkan kembali ke keadaan diam.
  const onUp = useCallback(() => {
    if (dragRef.current === null) return;
    dragRef.current = null;
    if (live.current.shellPaused || live.current.helpOpen) setMode('ready');
    else release();
  }, [release]);

  const onHover = useCallback((x: number, y: number): string => {
    const l = live.current;
    if (!l.started || l.shellPaused || l.helpOpen) return '';
    return bobUnder(viewRef.current, simRef.current.state, x, y) ? 'grab' : '';
  }, []);

  const onResize = useCallback(() => {
    syncHud();
    draw();
  }, [draw, syncHud]);

  const handleAction = useCallback((action: string, pressed: boolean, event: KeyboardEvent) => {
    if (!pressed) return;
    const l = live.current;
    if (action === 'help') {
      const question = event.key === '?' || (event.code === 'Slash' && event.shiftKey);
      if (!question) return;
      event.preventDefault();
      if (!event.repeat) setHelpOpen((open) => !open);
      return;
    }
    if (l.helpOpen) return;
    const control = isControl(event.target);
    if (!l.started) {
      if ((action === 'space' || action === 'enter') && !control && !event.repeat) { event.preventDefault(); start(); }
      return;
    }
    if (action === 'left' || action === 'right') {
      if (l.shellPaused || l.mode === 'swing' || l.mode === 'drag') return;
      event.preventDefault();
      adjust(event.shiftKey ? 2 : 1, (action === 'left' ? -1 : 1) * KEY_STEP);
      return;
    }
    if (action === 'space' || action === 'enter') {
      if (control || event.repeat) return;
      event.preventDefault();
      if (l.mode === 'ready' || l.mode === 'drag') release();
      else if (l.mode === 'paused') togglePause();
      return;
    }
    if (event.repeat) return;
    if (action === 'reset') { event.preventDefault(); reset(); }
    else if (action === 'trail') { event.preventDefault(); toggleTrail(); }
    else if (action === 'compare') { event.preventDefault(); toggleGhost(); }
    else if (action === 'pause') { event.preventDefault(); togglePause(); }
  }, [start, release, togglePause, reset, toggleTrail, toggleGhost, adjust]);

  useKeyboard(KEY_MAP, handleAction);

  // Jeda (shell, tab tersembunyi, atau panduan): buang sisa akumulator agar tidak melompat saat lanjut.
  useEffect(() => { simRef.current.acc = 0; }, [shellPaused, helpOpen, mode]);
  // Gambar ulang saat keadaan diam berubah walau loop sedang berhenti.
  useEffect(() => { drawRef.current(); }, [mode, trailOn, ghostOn, started, helpOpen, shellPaused]);

  // Loop berjalan juga saat siap agar cincin fokus bernapas pelan; fisika hanya maju saat berayun.
  useGameLoop((dt) => {
    const sim = simRef.current;
    const l = live.current;
    if (l.mode === 'swing' && !l.shellPaused && !l.helpOpen) {
      advanceSim(sim, dt);
      syncHud();
      if (performance.now() - lastSpeechRef.current >= SPEECH_GAP_MS) say(liveSpeech(sim.state.a1, sim.state.a2));
    }
    drawRef.current();
  // Langkah dan gambar membaca ref, jadi callback sengaja tidak berganti tiap render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, { paused: !started || shellPaused || helpOpen || (mode !== 'swing' && mode !== 'ready'), maxDt: 0.05 });

  const status: StatusKey = shellPaused || mode === 'paused' ? 'dijeda' : mode === 'swing' ? 'swing' : 'ready';
  const busy = shellPaused || helpOpen;

  return (
    <div
      ref={rootRef}
      className="ayun-root"
      role="region"
      aria-label="Ayun, bandul ganda"
      tabIndex={-1}
      data-calm={reducedMotion ? 'true' : 'false'}
      data-phase={status === 'dijeda' ? 'paused' : mode}
    >
      <Stage canvasRef={canvasRef} viewRef={viewRef} onResize={onResize} onDown={onDown} onMove={onMove} onUp={onUp} onHover={onHover} />
      <Hud
        readout={readout}
        status={status}
        trailOn={trailOn}
        ghostOn={ghostOn}
        canRelease={started && !busy && mode === 'ready'}
        canPause={started && !shellPaused && (mode === 'swing' || mode === 'paused')}
        paused={mode === 'paused'}
        onRelease={release}
        onPause={togglePause}
        onTrail={toggleTrail}
        onGhost={toggleGhost}
        onReset={reset}
        onHelp={() => setHelpOpen(true)}
      />
      {shellPaused && started ? (
        <p className="ayun-paused" role="status">Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan.</p>
      ) : mode === 'paused' ? (
        <p className="ayun-paused" role="status">Dijeda. Tekan Lanjut atau P untuk meneruskan ayunan.</p>
      ) : null}
      {!started ? <Intro cover={cover} onStart={start} /> : null}
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announce}</p>
    </div>
  );
}
