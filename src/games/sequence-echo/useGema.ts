// State, suara, jadwal pola, simpan tunda, jeda host, dan papan ketik Gema: transisi dihitung fungsi murni di logic.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  GAP_MS,
  SHOW_MS,
  freqFor,
  initialAnnounce,
  loadGame,
  patternAnnounce,
  pressPad,
  resetStats as resetStatsPure,
  restartGame,
  restoreState,
  saveGame,
  showDone,
  startGame,
} from './logic';
import type { GameState } from './logic';

const SAVE_DELAY_MS = 400;
const PRESS_MS = 180;
const DIGITS = ['1', '2', '3', '4'];

// Bilah atas shell menulis data-paused pada pembungkus; akar permainan membaca atribut itu lewat MutationObserver.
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

export function useGema(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, setState] = useState<GameState>(() => restoreState(loadGame()));
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const [litPad, setLitPad] = useState<number | null>(null);
  const [hitPad, setHitPad] = useState<number | null>(null);
  const stateRef = useRef(state);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const noiseRef = useRef(sound.noise);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const prevPausedRef = useRef(false);
  const dirtyRef = useRef(false);
  const saveTimer = useRef(0);
  const showTimer = useRef(0);
  const hitTimer = useRef(0);
  stateRef.current = state;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  noiseRef.current = sound.noise;
  modalRef.current = helpOpen || confirmOpen;
  const paused = useHostPaused(rootRef) || hidden;
  pausedRef.current = paused;

  const commit = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
    dirtyRef.current = true;
  }, []);

  // Simpan tunda: perubahan ditulis setelah tenang 400 ms; sisa yang belum tertulis diflush saat tab tersembunyi, pagehide, atau unmount.
  useEffect(() => {
    dirtyRef.current = true;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveGame(stateRef.current);
      dirtyRef.current = false;
    }, SAVE_DELAY_MS);
  }, [state]);

  useEffect(() => {
    const flush = () => {
      if (!dirtyRef.current) return;
      saveGame(stateRef.current);
      dirtyRef.current = false;
    };
    const onVisibility = () => {
      if (document.hidden) flush();
      setHidden(document.hidden);
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(saveTimer.current);
      window.clearTimeout(showTimer.current);
      window.clearTimeout(hitTimer.current);
      flush();
    };
  }, []);

  // Fase show: pola dinyalakan satu tombol per SHOW_MS dengan jeda GAP_MS, dijadwalkan timer berantai.
  // Saat dijeda, tab tersembunyi, atau dialog terbuka, timer dibersihkan sehingga pola diulang dari langkah pertama setelah lanjut.
  useEffect(() => {
    window.clearTimeout(showTimer.current);
    if (state.phase !== 'show' || !state.started || paused || helpOpen || confirmOpen) {
      setLitPad(null);
      return;
    }
    let index = 0;
    const step = () => {
      if (pausedRef.current || modalRef.current) return;
      const cur = stateRef.current;
      if (cur.phase !== 'show' || !cur.started) return;
      const pad = cur.sequence[index];
      if (pad === undefined) {
        setLitPad(null);
        const next = showDone(cur);
        if (next === cur) return;
        commit(next);
        setAnnounce(`Giliranmu. Ulangi ${next.sequence.length} langkah.`);
        return;
      }
      setLitPad(pad);
      toneRef.current({ freq: freqFor(pad), duration: 0.3, type: 'sine', gain: 0.08 });
      index += 1;
      const last = index >= cur.sequence.length;
      showTimer.current = window.setTimeout(() => {
        if (pausedRef.current || modalRef.current) return;
        if (!last) setLitPad(null);
        step();
      }, last ? SHOW_MS : SHOW_MS + GAP_MS);
    };
    step();
    return () => window.clearTimeout(showTimer.current);
  }, [state.phase, state.started, state.sequence, paused, helpOpen, confirmOpen, commit]);

  // Pengumuman jeda dan lanjut hanya saat status jeda berubah.
  useEffect(() => {
    if (paused === prevPausedRef.current) return;
    prevPausedRef.current = paused;
    if (paused) {
      setAnnounce('Dijeda.');
      return;
    }
    const cur = stateRef.current;
    if (cur.phase === 'show' && cur.started) setAnnounce(`Lanjut. Pola ronde ${cur.round} diulang dari awal.`);
    else if (cur.phase === 'input') setAnnounce(`Lanjut. Giliranmu. Ulangi ${cur.sequence.length} langkah.`);
    else setAnnounce('Lanjut.');
  }, [paused]);

  const onStart = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const next = startGame(prev);
    if (next === prev) return;
    commit(next);
    toneRef.current({ freq: 520, duration: 0.07, type: 'sine', gain: 0.08 });
    setAnnounce(patternAnnounce(next));
  }, [commit]);

  const onRestart = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.phase !== 'done') return;
    const next = restartGame(prev);
    commit(next);
    toneRef.current({ freq: 520, duration: 0.07, type: 'sine', gain: 0.08 });
    setAnnounce(patternAnnounce(next));
  }, [commit]);

  const onPad = useCallback(
    (pad: number) => {
      const prev = stateRef.current;
      if (pausedRef.current || modalRef.current) return;
      if (prev.phase !== 'input' || !prev.started) return;
      const expected = prev.sequence[prev.input.length] ?? 0;
      const next = pressPad(prev, pad);
      if (next === prev) return;
      window.clearTimeout(hitTimer.current);
      if (next.phase === 'done') {
        setHitPad(null);
        commit(next);
        noiseRef.current({ duration: 0.2, gain: 0.06 });
        toneRef.current({ freq: 190, slideTo: 110, duration: 0.2, type: 'square', gain: 0.05 });
        const base = `Salah. Pola berikutnya tombol ${expected + 1}.`;
        setAnnounce(next.record ? `${base} Rekor baru: ronde ${next.best}.` : base);
        return;
      }
      commit(next);
      toneRef.current({ freq: freqFor(pad), duration: 0.2, type: 'sine', gain: 0.09 });
      if (next.phase === 'show') {
        setHitPad(null);
        seqRef.current([523, 659, 784], { duration: 0.14, type: 'triangle', gain: 0.1, gap: 0.08 });
        setAnnounce(`Benar. Ronde ${next.round}.`);
        return;
      }
      setHitPad(pad);
      hitTimer.current = window.setTimeout(() => setHitPad(null), PRESS_MS);
      setAnnounce(`Benar. Langkah ${next.input.length + 1} dari ${next.sequence.length}.`);
    },
    [commit],
  );

  const applyReset = useCallback(
    (message = 'Statistik direset.') => {
      window.clearTimeout(showTimer.current);
      window.clearTimeout(hitTimer.current);
      setConfirmOpen(false);
      setLitPad(null);
      setHitPad(null);
      commit(resetStatsPure(stateRef.current));
      setAnnounce(message);
    },
    [commit],
  );

  const resetNow = useCallback(() => applyReset(), [applyReset]);

  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (prev.best > 0 || prev.started) {
      setConfirmOpen(true);
      return;
    }
    applyReset();
  }, [applyReset]);

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  // Papan ketik: angka 1 sampai 4 menekan tombol saat fase input, R mereset statistik, ? membuka panduan.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('dialog, input, textarea, select, [contenteditable]')) return;
      const key = event.key;
      if (key === '?') {
        if (modalRef.current) return;
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (modalRef.current || pausedRef.current) return;
      if (key === 'r' || key === 'R') {
        if (event.repeat) return;
        event.preventDefault();
        requestReset();
        return;
      }
      const pad = DIGITS.indexOf(key);
      if (pad < 0) return;
      event.preventDefault();
      if (event.repeat) return;
      onPad(pad);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPad, requestReset]);

  return {
    state, paused, calm: reducedMotion, muted, toggleMute, helpOpen, confirmOpen, announce,
    litPad, hitPad, onStart, onPad, onRestart, requestReset, resetNow, cancelConfirm, openHelp, closeHelp,
  };
}
