// State, suara, timer, mode, target tracking, simpan tunda, jeda host, dan papan ketik Bidik.
import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  HIT_FREQ, MISS_FREQ, MODE_LABEL, SESSION_MS, accuracyPercent, endRound, formatRemaining, hitTarget, initialTarget,
  loadGame, missTarget, resetStats as resetStatsPure, resizeTargets, saveGame, selectMode, startRound, targetSizeFor, trackAt,
} from './logic';
import type { GameState, Mode, Phase, Point } from './logic';

const SAVE_DELAY_MS = 400;
const TICK_MS = 100;
const SIZE = { w: 0, h: 0 };
const READY = 'Bidik siap. Tekan mulai untuk 30 detik.';

function loadInitial(): GameState {
  const loaded = loadGame();
  // Ronde yang terputus tidak dipulihkan; mode dan rekor tetap dibawa, target baru disiapkan.
  return { ...loaded, score: 0, hits: 0, misses: 0, timeMs: SESSION_MS, record: false, targets: [initialTarget(loaded.mode, 0, 0, 0)] };
}

// Bilah atas shell menulis data-paused pada pembungkus; akar membaca atributnya lewat MutationObserver.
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

export function useBidik(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, setState] = useState<GameState>(loadInitial);
  const [phase, setPhase] = useState<Phase>('idle');
  const [remaining, setRemaining] = useState(SESSION_MS);
  const [trackPos, setTrackPos] = useState<Point | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [announce, setAnnounce] = useState(READY);
  const stateRef = useRef(state), phaseRef = useRef(phase), modalRef = useRef(false), dirtyRef = useRef(false);
  const toneRef = useRef(sound.tone), seqRef = useRef(sound.sequence), saveTimer = useRef(0);
  const elapsedRef = useRef(0), lastStamp = useRef(0), remainingRef = useRef(SESSION_MS), boundsRef = useRef(SIZE);
  const hostAutoRef = useRef(false);
  stateRef.current = state;
  phaseRef.current = phase;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  modalRef.current = helpOpen || confirmOpen;
  const hostPaused = useHostPaused(rootRef);
  const hostPausedRef = useRef(hostPaused);
  hostPausedRef.current = hostPaused;

  // Semua aksi hanya membaca ref dan setter stabil, jadi aman dipanggil dari efek yang dipasang sekali.
  function snapshot(): GameState {
    const cur = stateRef.current;
    return phaseRef.current === 'playing' ? { ...cur, timeMs: Math.ceil(remainingRef.current) } : cur;
  }
  function commit(next: GameState) { stateRef.current = next; setState(next); dirtyRef.current = true; }
  function setPhaseNow(next: Phase) { phaseRef.current = next; setPhase(next); }
  function resetClock() {
    elapsedRef.current = 0; remainingRef.current = SESSION_MS; lastStamp.current = 0;
    setRemaining(SESSION_MS); setTrackPos(null);
  }
  function pauseNow(message: string) {
    if (phaseRef.current !== 'playing') return;
    setPhaseNow('paused');
    commit({ ...stateRef.current, timeMs: Math.ceil(remainingRef.current) });
    setAnnounce(message);
  }
  function resumeFromPause() {
    if (phaseRef.current !== 'paused' || hostPausedRef.current) return;
    setPhaseNow('playing');
    lastStamp.current = 0;
    setAnnounce('Dilanjutkan.');
  }
  // Mulai ronde: dari idle memakai target yang sudah tampil, selain itu target baru dibuat.
  function begin(reuseTarget: boolean) {
    if (hostPausedRef.current) return;
    const cur = stateRef.current, b = boundsRef.current;
    const base = reuseTarget && cur.targets.length > 0 ? cur : startRound(cur, cur.mode, b.w, b.h);
    commit({ ...base, score: 0, hits: 0, misses: 0, timeMs: SESSION_MS, record: false });
    resetClock(); setPhaseNow('playing');
    setAnnounce(`Mode ${MODE_LABEL[cur.mode].toLowerCase()} dimulai. Klik target.`);
  }
  const start = () => begin(false);
  function finish() {
    if (phaseRef.current !== 'playing') return;
    const prev = stateRef.current;
    const next = endRound({ ...prev, timeMs: 0 });
    const wasBest = next.record;
    elapsedRef.current = SESSION_MS; remainingRef.current = 0;
    setRemaining(0); setTrackPos(null); commit(next); setPhaseNow('done');
    setAnnounce(`Waktu habis. Skor ${next.score}, akurasi ${accuracyPercent(next.hits, next.misses)} persen.`);
    if (wasBest) seqRef.current([523, 659, 784], { duration: 0.16, type: 'triangle', gain: 0.1, gap: 0.09 });
    saveGame(next); dirtyRef.current = false;
  }
  function onHit() {
    const ph = phaseRef.current;
    if (ph === 'paused' || ph === 'done' || hostPausedRef.current) return;
    if (ph === 'idle') begin(true);
    const b = boundsRef.current;
    // Waktu kurva tracking disesuaikan dengan jam timer agar target tidak melompat.
    const live = elapsedRef.current + (lastStamp.current > 0 ? Math.max(0, performance.now() - lastStamp.current) : 0);
    const res = hitTarget(stateRef.current, b.w, b.h, live);
    commit(res.state);
    toneRef.current({ freq: HIT_FREQ, duration: 0.07, type: 'triangle', gain: 0.09 });
    setAnnounce(`Target kena. Skor ${res.state.score}.`);
  }
  function onBackground() {
    const ph = phaseRef.current;
    if (ph === 'idle') { begin(true); return; }
    if (ph !== 'playing' || hostPausedRef.current) return;
    commit(missTarget(stateRef.current));
    toneRef.current({ freq: MISS_FREQ, duration: 0.09, type: 'square', gain: 0.05 });
    setAnnounce('Meleset.');
  }
  function onBounds(w: number, h: number) {
    const first = boundsRef.current.w <= 0 || boundsRef.current.h <= 0;
    boundsRef.current = { w, h };
    const cur = stateRef.current;
    if (first && (phaseRef.current === 'idle' || phaseRef.current === 'done')) {
      commit({ ...cur, targets: [initialTarget(cur.mode, w, h, 0)] });
      return;
    }
    const next = resizeTargets(cur, w, h, elapsedRef.current);
    if (next !== cur) commit(next);
  }
  function togglePause() {
    const ph = phaseRef.current;
    if (ph === 'playing') pauseNow('Dijeda.');
    else if (ph === 'paused') resumeFromPause();
  }
  function onPrimary() {
    const ph = phaseRef.current;
    if (ph === 'idle' || ph === 'done') begin(false);
    else if (ph === 'paused') togglePause();
  }
  function pickMode(mode: Mode) {
    const ph = phaseRef.current;
    if (ph === 'playing' || ph === 'paused' || modalRef.current || hostPausedRef.current) return;
    const cur = stateRef.current, b = boundsRef.current;
    const next = ph === 'done' ? startRound(cur, mode, b.w, b.h) : selectMode(cur, mode, b.w, b.h);
    if (next !== cur) { resetClock(); commit(next); }
    if (ph === 'done') setPhaseNow('idle');
    setAnnounce(`Mode ${MODE_LABEL[mode].toLowerCase()} dipilih.`);
  }
  function resetNow() {
    resetClock(); setConfirmOpen(false);
    commit(resetStatsPure(stateRef.current, boundsRef.current.w, boundsRef.current.h));
    setPhaseNow('idle'); setAnnounce('Statistik direset.');
  }
  function requestReset() {
    if (modalRef.current || hostPausedRef.current) return;
    const cur = stateRef.current;
    const bestTotal = cur.best.grid + cur.best.flick + cur.best.tracking;
    if (cur.hits + cur.misses > 0 || cur.score > 0 || bestTotal > 0) { setConfirmOpen(true); return; }
    resetNow();
  }
  const openHelp = () => setHelpOpen(true), closeHelp = () => setHelpOpen(false), cancelConfirm = () => setConfirmOpen(false);

  // Simpan tunda 400 ms; sisa yang belum tertulis diflush saat tab tersembunyi, pagehide, atau unmount.
  useEffect(() => {
    dirtyRef.current = true;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => { saveGame(snapshot()); dirtyRef.current = false; }, SAVE_DELAY_MS);
  }, [state]);
  useEffect(() => {
    const flush = () => {
      if (!dirtyRef.current) return;
      saveGame(snapshot()); dirtyRef.current = false;
    };
    const onVisibility = () => { if (document.hidden) flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(saveTimer.current);
      flush();
    };
  }, []);

  // Timer 30 detik berbasis performance.now(); hitungan berhenti saat jeda host atau modal terbuka.
  useEffect(() => {
    if (phase !== 'playing') return;
    lastStamp.current = 0;
    const id = window.setInterval(() => {
      if (hostPausedRef.current || modalRef.current) { lastStamp.current = 0; return; }
      const now = performance.now(), prev = lastStamp.current;
      lastStamp.current = now;
      if (prev > 0) elapsedRef.current = Math.min(SESSION_MS, elapsedRef.current + (now - prev));
      remainingRef.current = Math.max(0, SESSION_MS - elapsedRef.current);
      setRemaining(remainingRef.current);
      if (remainingRef.current <= 0) finish();
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [phase]);

  // Tab tersembunyi dan jeda dari bilah atas menghentikan hitungan; lanjut bilah atas melanjutkan otomatis.
  useEffect(() => {
    const onHidden = () => { if (document.hidden) pauseNow('Dijeda.'); };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, []);
  useEffect(() => {
    if (hostPaused) {
      if (phaseRef.current === 'playing') { hostAutoRef.current = true; pauseNow('Dijeda.'); }
      return;
    }
    if (!hostAutoRef.current) return;
    hostAutoRef.current = false;
    resumeFromPause();
  }, [hostPaused]);
  useEffect(() => { lastStamp.current = 0; }, [helpOpen, confirmOpen]);

  // Target tracking bergerak mengikuti kurva; loop berhenti saat pause, selesai, modal, atau unmount.
  useEffect(() => {
    if (phase !== 'playing' || state.mode !== 'tracking' || helpOpen || confirmOpen) return;
    let raf = 0;
    const step = (now: number) => {
      const cur = stateRef.current, b = boundsRef.current;
      const elapsed = elapsedRef.current + (lastStamp.current > 0 ? now - lastStamp.current : 0);
      setTrackPos(trackAt(elapsed, b.w, b.h, targetSizeFor(cur.score), cur.score));
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [phase, state.mode, helpOpen, confirmOpen]);

  // Papan ketik: Esc jeda/lanjut, R reset, ? panduan, Spasi/Enter aksi utama di luar tombol dan tautan.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target, key = event.key;
      if (target instanceof HTMLElement && target.closest('dialog, input, textarea, select, [contenteditable]')) return;
      if (key === '?') {
        if (modalRef.current) return;
        event.preventDefault(); setHelpOpen(true); return;
      }
      if (modalRef.current) return;
      if (key === 'Escape') {
        if (phaseRef.current === 'playing' || phaseRef.current === 'paused') { event.preventDefault(); togglePause(); }
        return;
      }
      if (event.repeat) return;
      if (key === 'r' || key === 'R') { event.preventDefault(); requestReset(); return; }
      // Target, tombol, dan tautan yang sedang fokus memakai aktivasi bawaannya sendiri.
      if (key === ' ' || key === 'Enter' || key === 'Spacebar') {
        if (target instanceof HTMLElement && target.closest('button, a')) return;
        event.preventDefault();
        if (phaseRef.current === 'paused' && hostPausedRef.current) return;
        onPrimary();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return {
    state, phase, remaining, remainingText: formatRemaining(remaining), trackPos, hostPaused, calm: reducedMotion,
    muted, toggleMute, helpOpen, confirmOpen, announce, onHit, onBackground, onBounds, onPrimary, togglePause,
    start, pickMode, requestReset, resetNow, cancelConfirm, openHelp, closeHelp, best: state.best[state.mode],
  };
}
