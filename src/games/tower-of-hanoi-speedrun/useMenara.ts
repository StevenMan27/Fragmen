// State, suara, simpan tunda, dan papan ketik Menara: semua aksi papan dihitung dari fungsi murni di logic.ts.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import { TOWER_COUNT, applyMove, finishIfSolved, formatTime, isSolved, loadGame, moveDisc, resetBoard, saveGame, timerRunning, topDisc } from './logic';
import type { GameState, Shake } from './logic';

type Action = { type: 'move'; from: number; to: number } | { type: 'tick'; delta: number } | { type: 'reset' };
const SAVE_DELAY_MS = 400;
const TICK_MS = 250;
const SHAKE_MS = 360;
const ELAPSED_CAP_MS = 86_400_000;

function reducer(state: GameState, action: Action): GameState {
  if (action.type === 'move') return finishIfSolved(applyMove(state, action.from, action.to));
  if (action.type === 'tick') return { ...state, elapsedMs: Math.min(ELAPSED_CAP_MS, state.elapsedMs + action.delta) };
  if (action.type === 'reset') return resetBoard(state);
  return state;
}

function initialAnnounce(state: GameState): string {
  if (isSolved(state.towers)) return 'Menara selesai. Semua cakram ada di tiang kanan. Tekan Main lagi untuk mengulang.';
  if (state.moves > 0) return `Melanjutkan menara, ${state.moves} langkah. Delapan cakram tersebar di tiga tiang.`;
  return 'Menara siap. Delapan cakram di tiang kiri. Pilih tiang sumber.';
}

// Bilah atas shell menulis data-paused pada pembungkus; versi ini membaca atribut itu dan ikut menjeda waktu.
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

export function useMenara(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, dispatch] = useReducer(reducer, undefined, loadGame);
  const [cursor, setCursor] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [shake, setShake] = useState<Shake | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const stateRef = useRef(state);
  const selectedRef = useRef<number | null>(null);
  const cursorRef = useRef(0);
  const wasSolvedRef = useRef(isSolved(state.towers));
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const calmRef = useRef(reducedMotion);
  const saveTimer = useRef(0);
  const shakeTimer = useRef(0);
  const shakeNonce = useRef(0);
  stateRef.current = state;
  selectedRef.current = selected;
  cursorRef.current = cursor;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  calmRef.current = reducedMotion;
  const modalOpen = helpOpen || confirmOpen;
  modalRef.current = modalOpen;
  const paused = useHostPaused(rootRef);
  pausedRef.current = paused;
  const solved = isSolved(state.towers);
  const running = timerRunning(state) && !paused && !modalOpen && !tabHidden;

  const persistNow = useCallback(() => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = 0;
    saveGame(stateRef.current);
  }, []);

  const schedulePersist = useCallback(() => {
    if (saveTimer.current) return;
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = 0;
      saveGame(stateRef.current);
    }, SAVE_DELAY_MS);
  }, []);

  // Simpan tertunda digabung per 400 ms; tab tersembunyi, pagehide, dan unmount langsung menulis papan terakhir.
  useEffect(() => { schedulePersist(); }, [state, schedulePersist]);

  useEffect(() => {
    const onVisibility = () => {
      setTabHidden(document.hidden);
      if (document.hidden) persistNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', persistNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', persistNow);
      window.clearTimeout(shakeTimer.current);
      persistNow();
    };
  }, [persistNow]);

  // Waktu baru berjalan setelah langkah pertama yang sah, dan berhenti saat dijeda, ada dialog, tab tersembunyi, atau selesai.
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(2000, now - last);
      last = now;
      dispatch({ type: 'tick', delta: Math.round(delta) });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [running]);

  // Suara lengkap menara dibunyikan sekali saat papan berubah dari belum selesai menjadi selesai.
  useEffect(() => {
    if (solved && !wasSolvedRef.current) {
      seqRef.current([523, 659, 784, 1047], { duration: 0.2, type: 'triangle', gain: 0.14, gap: 0.11 });
      setAnnounce(`Semua cakram tiba di tiang kanan dalam ${state.moves} langkah, waktu ${formatTime(state.elapsedMs)}.`);
    }
    wasSolvedRef.current = solved;
  }, [solved, state.moves, state.elapsedMs]);

  const buzz = useCallback((tower: number) => {
    toneRef.current({ freq: 170, slideTo: 110, duration: 0.16, type: 'square', gain: 0.05 });
    if (calmRef.current) return;
    shakeNonce.current += 1;
    setShake({ tower, nonce: shakeNonce.current });
    window.clearTimeout(shakeTimer.current);
    shakeTimer.current = window.setTimeout(() => setShake(null), SHAKE_MS);
  }, []);

  const onTowerClick = useCallback(
    (index: number) => {
      const prev = stateRef.current;
      if (pausedRef.current || modalRef.current || isSolved(prev.towers)) return;
      if (!Number.isInteger(index) || index < 0 || index >= TOWER_COUNT) return;
      setCursor(index);
      cursorRef.current = index;
      const current = selectedRef.current;
      if (current === null) {
        const top = topDisc(prev.towers[index] ?? []);
        if (top === null) {
          buzz(index);
          setAnnounce(`Tiang ${index + 1} kosong.`);
          return;
        }
        selectedRef.current = index;
        setSelected(index);
        toneRef.current({ freq: 620, duration: 0.06, type: 'sine', gain: 0.07 });
        setAnnounce(`Tiang ${index + 1} dipilih, cakram ${top} di atas.`);
        return;
      }
      if (current === index) {
        selectedRef.current = null;
        setSelected(null);
        toneRef.current({ freq: 420, duration: 0.05, type: 'sine', gain: 0.05 });
        setAnnounce('Pilihan tiang dibatalkan.');
        return;
      }
      const next = moveDisc(prev, current, index);
      if (next === prev) {
        // Pilihan sumber dipertahankan agar tujuan lain bisa langsung dicoba.
        const moving = topDisc(prev.towers[current] ?? []);
        const targetTop = topDisc(prev.towers[index] ?? []);
        buzz(index);
        const reason = moving !== null && targetTop !== null ? `Cakram ${moving} tidak boleh di atas cakram ${targetTop}.` : `Cakram tidak bisa dipindahkan ke tiang ${index + 1}.`;
        setAnnounce(reason);
        return;
      }
      stateRef.current = next;
      selectedRef.current = null;
      setSelected(null);
      dispatch({ type: 'move', from: current, to: index });
      if (isSolved(next.towers)) return;
      const disc = topDisc(next.towers[index] ?? []) ?? 1;
      toneRef.current({ freq: 300 + disc * 30, duration: 0.1, type: 'triangle', gain: 0.1 });
      setAnnounce(`Cakram ${disc} ke tiang ${index + 1}.`);
    },
    [buzz],
  );

  const cancelSelection = useCallback(() => {
    if (selectedRef.current === null) return;
    selectedRef.current = null;
    setSelected(null);
    setAnnounce('Pilihan tiang dibatalkan.');
  }, []);

  const resetNow = useCallback(() => {
    setConfirmOpen(false);
    setShake(null);
    setCursor(0);
    const next = resetBoard(stateRef.current);
    stateRef.current = next;
    selectedRef.current = null;
    setSelected(null);
    dispatch({ type: 'reset' });
    toneRef.current({ freq: 440, duration: 0.1, type: 'sine', gain: 0.08 });
    setAnnounce('Menara kembali ke posisi awal. Delapan cakram di tiang kiri.');
  }, []);

  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    if (prev.moves > 0 && !isSolved(prev.towers)) setConfirmOpen(true);
    else resetNow();
  }, [resetNow]);

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  // Papan ketik: 1, 2, 3 pilih tiang kursor, Enter atau Spasi memilih lalu memindah, Esc batal, R mulai ulang, ? panduan.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (modalRef.current || pausedRef.current) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('dialog, input, textarea, select, [contenteditable="true"]')) return;
      const key = event.key;
      if (key === '?') {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (key === '1' || key === '2' || key === '3') {
        event.preventDefault();
        const index = Number(key) - 1;
        setCursor(index);
        cursorRef.current = index;
        setAnnounce(`Tiang ${index + 1} disorot.`);
        return;
      }
      if (key === 'Enter' || key === ' ') {
        // Tombol tiang yang sedang fokus dan sama dengan kursor dibiarkan memakai klik bawaan agar tidak pindah dua kali.
        const focusedTower = target instanceof HTMLElement ? target.closest('.menara-tower') : null;
        if (focusedTower) {
          if (Number(focusedTower.getAttribute('data-tower')) === cursorRef.current) return;
        } else if (target instanceof HTMLElement && target.closest('button, a, select')) {
          return;
        }
        if (event.repeat) return;
        event.preventDefault();
        onTowerClick(cursorRef.current);
        return;
      }
      if (key === 'Escape') {
        if (selectedRef.current === null) return;
        event.preventDefault();
        cancelSelection();
        return;
      }
      if (event.repeat) return;
      if (key === 'r' || key === 'R') {
        event.preventDefault();
        requestReset();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cancelSelection, onTowerClick, requestReset]);

  return {
    state, solved, calm: reducedMotion, muted, toggleMute, paused, cursor, selected, shake, helpOpen, confirmOpen, announce,
    onTowerClick, requestReset, resetNow, cancelConfirm, openHelp, closeHelp,
  };
}
