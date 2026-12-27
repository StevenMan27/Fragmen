// State, suara, dan papan ketik Kode: semua aksi papan dihitung dari fungsi murni di logic.ts.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  MAX_GUESSES,
  PEG_COUNT,
  addColor,
  colorName,
  feedbackText,
  guessText,
  loadGame,
  newGame,
  removePeg,
  saveGame,
  selectSlot,
  submitGuess,
} from './logic';
import type { GameState } from './logic';

type Action =
  | { type: 'color'; color: number }
  | { type: 'remove' }
  | { type: 'slot'; index: number }
  | { type: 'submit' }
  | { type: 'new' };

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'color':
      return addColor(state, action.color);
    case 'remove':
      return removePeg(state);
    case 'slot':
      return selectSlot(state, action.index);
    case 'submit':
      return submitGuess(state, state.current);
    case 'new':
      return newGame(state);
    default:
      return state;
  }
}

const COLOR_TONES: readonly number[] = [392, 440, 494, 523, 587, 659];
const SHAKE_MS = 340;

function initialAnnounce(state: GameState): string {
  if (state.status === 'won') return 'Kode terakhir sudah terbobol. Tekan Kode baru untuk main lagi.';
  if (state.status === 'lost') return 'Kesempatan habis di kode terakhir. Tekan Kode baru untuk main lagi.';
  if (state.guesses.length > 0) return `Melanjutkan kode. Tebakan ke-${state.guesses.length + 1} dari ${MAX_GUESSES}.`;
  return `Kode siap. Pilih warna untuk mengisi ${PEG_COUNT} slot.`;
}

// Bilah atas shell menulis data-paused pada pembungkus; versi game giliran cukup membaca atribut itu.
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

export function useKode(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, dispatch] = useReducer(reducer, undefined, loadGame);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const stateRef = useRef(state);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const shakeTimer = useRef(0);
  stateRef.current = state;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  modalRef.current = helpOpen || confirmOpen;
  const paused = useHostPaused(rootRef);
  pausedRef.current = paused;

  useEffect(() => {
    saveGame(state);
  }, [state]);

  useEffect(() => () => window.clearTimeout(shakeTimer.current), []);

  const shake = useCallback(() => {
    window.clearTimeout(shakeTimer.current);
    setShaking(false);
    window.requestAnimationFrame(() => setShaking(true));
    shakeTimer.current = window.setTimeout(() => setShaking(false), SHAKE_MS);
  }, []);

  const onPick = useCallback((color: number) => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.status !== 'playing') return;
    const next = addColor(prev, color);
    if (next === prev) {
      if (prev.current.length >= PEG_COUNT && prev.selected < 0) {
        toneRef.current({ freq: 170, duration: 0.12, type: 'square', gain: 0.06 });
        setAnnounce('Keempat slot sudah terisi. Tekan Cek tebakan atau pilih slot untuk mengganti.');
      }
      return;
    }
    dispatch({ type: 'color', color });
    toneRef.current({ freq: COLOR_TONES[color] ?? 440, duration: 0.07, type: 'sine', gain: 0.09 });
    const replaced = prev.selected >= 0 && prev.selected < prev.current.length;
    setAnnounce(replaced ? `Slot ${prev.selected + 1} diganti menjadi ${colorName(color)}.` : `Pin ke-${next.current.length} diisi ${colorName(color)}.`);
  }, []);

  const onRemove = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.status !== 'playing') return;
    const next = removePeg(prev);
    if (next === prev) {
      setAnnounce('Belum ada pin yang bisa dihapus.');
      return;
    }
    dispatch({ type: 'remove' });
    toneRef.current({ freq: 300, duration: 0.06, type: 'sine', gain: 0.08 });
    setAnnounce(`Pin dicabut. ${next.current.length} dari ${PEG_COUNT} slot terisi.`);
  }, []);

  const onSlot = useCallback((index: number) => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.status !== 'playing') return;
    if (index < prev.current.length) {
      const selected = prev.selected === index ? -1 : index;
      dispatch({ type: 'slot', index: selected });
      toneRef.current({ freq: 600, duration: 0.05, type: 'sine', gain: 0.06 });
      const fill = prev.current[index];
      setAnnounce(
        selected >= 0
          ? `Slot ${index + 1} dipilih, berisi ${colorName(fill ?? 0)}. Pilih warna untuk menggantinya.`
          : `Pilihan slot ${index + 1} dilepas. Warna berikutnya mengisi slot kosong paling kiri.`,
      );
      return;
    }
    if (prev.selected >= 0) {
      dispatch({ type: 'slot', index: -1 });
      setAnnounce('Pilihan slot dilepas. Warna berikutnya mengisi slot kosong paling kiri.');
    }
  }, []);

  const onSubmit = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.status !== 'playing') return;
    if (prev.current.length < PEG_COUNT) {
      shake();
      toneRef.current({ freq: 160, duration: 0.14, type: 'square', gain: 0.07 });
      setAnnounce(`Tebakan belum lengkap. Isi ${PEG_COUNT - prev.current.length} slot lagi.`);
      return;
    }
    const next = submitGuess(prev, prev.current);
    if (next === prev) return;
    dispatch({ type: 'submit' });
    const row = next.guesses[next.guesses.length - 1];
    if (next.status === 'won') {
      seqRef.current([523, 659, 784, 1047], { duration: 0.2, type: 'triangle', gain: 0.15, gap: 0.11 });
      setAnnounce(`Kode terbobol dalam ${next.guesses.length} tebakan. ${guessText(prev.current)}.`);
    } else if (next.status === 'lost') {
      seqRef.current([392, 311, 233], { duration: 0.24, type: 'sine', gain: 0.14, gap: 0.16 });
      setAnnounce(`Kesempatan habis. Kode rahasia: ${guessText(next.secret)}.`);
    } else {
      toneRef.current({ freq: 520, duration: 0.2, type: 'triangle', gain: 0.11, slideTo: 340 });
      setAnnounce(`Tebakan ${next.guesses.length}: ${guessText(prev.current)}. ${row ? feedbackText(row) : ''}. Sisa ${MAX_GUESSES - next.guesses.length} tebakan.`);
    }
  }, [shake]);

  const startNew = useCallback((force: boolean) => {
    const prev = stateRef.current;
    if (!force && prev.status === 'playing' && (prev.guesses.length > 0 || prev.current.length > 0)) {
      setConfirmOpen(true);
      return;
    }
    window.clearTimeout(shakeTimer.current);
    setShaking(false);
    setConfirmOpen(false);
    dispatch({ type: 'new' });
    toneRef.current({ freq: 660, duration: 0.1, type: 'sine', gain: 0.1 });
    setAnnounce(`Kode rahasia baru siap. Papan dikosongkan. Tebakan 1 dari ${MAX_GUESSES}.`);
  }, []);

  const requestNew = useCallback(() => startNew(false), [startNew]);
  const confirmNew = useCallback(() => startNew(true), [startNew]);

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
      if (key === 'Enter') {
        // Enter pada tombol atau tautan yang sedang fokus tetap menjadi aktivasi tombol itu sendiri.
        if (target instanceof HTMLElement && target.closest('button, a')) return;
        if (event.repeat) return;
        event.preventDefault();
        onSubmit();
        return;
      }
      if (key === 'Backspace' || key === 'Delete') {
        event.preventDefault();
        onRemove();
        return;
      }
      if (key >= '1' && key <= '6') {
        event.preventDefault();
        onPick(Number(key) - 1);
        return;
      }
      if ((key === 'r' || key === 'R') && !event.repeat) {
        event.preventDefault();
        requestNew();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPick, onRemove, onSubmit, requestNew]);

  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);

  return {
    state,
    calm: reducedMotion,
    muted,
    toggleMute,
    paused,
    helpOpen,
    confirmOpen,
    openHelp,
    closeHelp,
    cancelConfirm,
    shaking,
    announce,
    onPick,
    onRemove,
    onSlot,
    onSubmit,
    requestNew,
    confirmNew,
  };
}
