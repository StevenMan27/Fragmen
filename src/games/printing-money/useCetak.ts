// Mesin Cetak Uang: state, loop simulasi, suara, simpanan, dan pintasan papan ketik.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useGameLoop } from '../../engine/loop';
import { useSound } from '../../engine/sound';
import {
  HISTORY_MAX,
  buyAsset,
  collapseRatio,
  effectsOf,
  formatCompactId,
  formatInflation,
  formatRupiah,
  freshGame,
  incomeRate,
  isCollapsed,
  isHyperinflation,
  loadGame,
  saveGame,
  stepEconomy,
} from './economy';
import type { AssetId, GameState } from './types';

// The accumulator below counts seconds (dt comes from useGameLoop in seconds);
// timers passed to setInterval count milliseconds. The suffixes keep them apart.
const COMMIT_EVERY_S = 0.1;
const HISTORY_EVERY_S = 0.25;
const SAVE_EVERY_S = 1;
const ANNOUNCE_EVERY_S = 2.5;
const WHIRR_EVERY_MS = 220;
const COIN_EVERY_MS = 420;
const ALARM_EVERY_MS = 1500;

function isSpaceKey(event: { key: string }): boolean {
  return event.key === ' ' || event.key === 'Spacebar';
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a, input, select, textarea, dialog, [role="button"]') !== null;
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('input, select, textarea, [contenteditable="true"]') !== null;
}

function announceLine(state: GameState): string {
  return `Uang ${formatCompactId(state.money)}. Inflasi ${formatInflation(state.inflation)}.`;
}

export interface CetakEngine {
  state: GameState;
  printing: boolean;
  hyper: boolean;
  collapsed: boolean;
  ratio: number;
  announce: string;
  notice: string;
  helpOpen: boolean;
  resetOpen: boolean;
  muted: boolean;
  rootRef: RefObject<HTMLDivElement | null>;
  startPrinting: () => void;
  stopPrinting: () => void;
  openHelp: () => void;
  openReset: () => void;
  closeModal: () => void;
  toggleMute: () => void;
  buy: (id: AssetId) => void;
  reset: () => void;
}

export function useCetak(): CetakEngine {
  const sound = useSound();
  const { tone, sequence, noise, muted } = sound;
  const soundRef = useRef({ tone, sequence, noise });
  soundRef.current = { tone, sequence, noise };

  const [state, setState] = useState<GameState>(loadGame);
  const stateRef = useRef(state);
  const [printing, setPrinting] = useState(false);
  const printingRef = useRef(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [announce, setAnnounce] = useState('');
  const [notice, setNotice] = useState('Tahan Spasi atau tombol cetak untuk mulai mencetak.');
  const rootRef = useRef<HTMLDivElement>(null);
  const accRef = useRef({ commit: 0, history: 0, save: 0, announce: 0 });
  const whirrRef = useRef(0);
  const coinRef = useRef(0);
  const collapsedRef = useRef(isCollapsed(state));
  collapsedRef.current = isCollapsed(state);

  const clearSoundTimers = useCallback(() => {
    window.clearInterval(whirrRef.current);
    window.clearInterval(coinRef.current);
    whirrRef.current = 0;
    coinRef.current = 0;
  }, []);

  const stopPrinting = useCallback(() => {
    if (!printingRef.current) return;
    printingRef.current = false;
    setPrinting(false);
    clearSoundTimers();
  }, [clearSoundTimers]);

  const startPrinting = useCallback(() => {
    if (printingRef.current || collapsedRef.current) return;
    if (rootRef.current?.parentElement?.getAttribute('data-paused') === 'true') return;
    printingRef.current = true;
    setPrinting(true);
    const api = soundRef.current;
    const whirr = () => {
      api.noise({ duration: 0.2, gain: 0.04, filterFreq: 900 });
      api.tone({ freq: 110, duration: 0.18, type: 'sawtooth', gain: 0.04, slideTo: 90 });
    };
    const coin = () => api.sequence([988, 1319], { duration: 0.07, type: 'triangle', gain: 0.045, gap: 0.05 });
    clearSoundTimers();
    whirr();
    coin();
    whirrRef.current = window.setInterval(whirr, WHIRR_EVERY_MS);
    coinRef.current = window.setInterval(coin, COIN_EVERY_MS);
  }, [clearSoundTimers]);

  useEffect(() => () => clearSoundTimers(), [clearSoundTimers]);

  useEffect(() => {
    // Autosave ticks once a second; on leave (hidden, blur, pagehide) save the
    // latest state so a reload never loses the last fraction of a second.
    const persist = () => { stopPrinting(); saveGame(stateRef.current); };
    const onVisibility = () => { if (document.hidden) persist(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', persist);
    window.addEventListener('pagehide', persist);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', persist);
      window.removeEventListener('pagehide', persist);
      saveGame(stateRef.current);
    };
  }, [stopPrinting]);

  useGameLoop((dt) => {
    if (rootRef.current?.parentElement?.getAttribute('data-paused') === 'true') {
      if (printingRef.current) stopPrinting();
      return;
    }
    const current = stateRef.current;
    if (isCollapsed(current)) {
      if (printingRef.current) stopPrinting();
      return;
    }
    const next = stepEconomy(current, dt, printingRef.current);
    const acc = accRef.current;
    acc.history += dt;
    acc.commit += dt;
    acc.save += dt;
    acc.announce += dt;
    let updated = next;
    // The accumulator below tracks seconds; convert the ms timer period first.
    if (acc.history >= HISTORY_EVERY_S) {
      acc.history = 0;
      const history = [...next.history, next.priceLevel];
      updated = { ...next, history: history.length > HISTORY_MAX ? history.slice(history.length - HISTORY_MAX) : history };
    }
    stateRef.current = updated;

    if (isCollapsed(updated) && !isCollapsed(current)) {
      stopPrinting();
      soundRef.current.sequence([392, 311, 247, 196], { duration: 0.4, type: 'triangle', gain: 0.14, gap: 0.16 });
      setNotice('Hiperinflasi meruntuhkan nilai uang. Mulai lagi dari awal.');
      setAnnounce(`Uang tidak berharga. Inflasi ${formatInflation(updated.inflation)}.`);
    } else if (acc.announce >= ANNOUNCE_EVERY_S) {
      acc.announce = 0;
      setAnnounce(announceLine(updated));
    }

    if (acc.commit >= COMMIT_EVERY_S || isCollapsed(updated)) {
      acc.commit = 0;
      setState(updated);
    }
    if (acc.save >= SAVE_EVERY_S) {
      acc.save = 0;
      saveGame(updated);
    }
  }, { maxDt: 0.05 });

  const buy = useCallback((id: AssetId) => {
    if (collapsedRef.current) return;
    const result = buyAsset(stateRef.current, id);
    if (!result.bought || !result.asset) {
      soundRef.current.tone({ freq: 160, duration: 0.1, type: 'square', gain: 0.05 });
      return;
    }
    const next = result.state;
    stateRef.current = next;
    setState(next);
    saveGame(next);
    const name = result.asset.name;
    const income = incomeRate(effectsOf(next.assets).income, next.priceLevel);
    setNotice(`${name} dibeli. Penghasilan ${formatRupiah(income)} per detik.`);
    setAnnounce(`Membeli ${name}. ${announceLine(next)}`);
    soundRef.current.sequence([523, 659, 784], { duration: 0.12, type: 'triangle', gain: 0.1, gap: 0.06 });
  }, []);

  const openHelp = useCallback(() => {
    stopPrinting();
    setHelpOpen(true);
  }, [stopPrinting]);

  const openReset = useCallback(() => {
    stopPrinting();
    setResetOpen(true);
  }, [stopPrinting]);

  const closeModal = useCallback(() => { setHelpOpen(false); setResetOpen(false); }, []);

  const reset = useCallback(() => {
    clearSoundTimers();
    printingRef.current = false;
    setPrinting(false);
    const fresh = freshGame();
    stateRef.current = fresh;
    accRef.current = { commit: 0, history: 0, save: 0, announce: 0 };
    setState(fresh);
    saveGame(fresh);
    setResetOpen(false);
    setHelpOpen(false);
    setNotice('Cetakan baru dimulai. Tahan Spasi untuk mencetak.');
    setAnnounce('Permainan direset. Uang 0. Inflasi 2%.');
    soundRef.current.sequence([392, 523, 659], { duration: 0.22, type: 'triangle', gain: 0.1, gap: 0.1 });
  }, [clearSoundTimers]);

  const collapsed = isCollapsed(state);
  const hyper = isHyperinflation(state) && !collapsed;

  useEffect(() => {
    if (!hyper || muted) return;
    const api = soundRef.current;
    const ring = () => api.sequence([880, 660, 880, 660], { duration: 0.16, type: 'square', gain: 0.06, gap: 0.16 });
    ring();
    const id = window.setInterval(ring, ALARM_EVERY_MS);
    return () => window.clearInterval(id);
  }, [hyper, muted]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest('dialog')) return;
      if (helpOpen || resetOpen) return;
      if (isSpaceKey(event)) {
        if (isInteractiveTarget(event.target)) return;
        event.preventDefault();
        if (!event.repeat) startPrinting();
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'r') {
        if (event.repeat || isTypingTarget(event.target)) return;
        event.preventDefault();
        openReset();
      } else if (key === '?') {
        event.preventDefault();
        openHelp();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (isSpaceKey(event) && !isInteractiveTarget(event.target)) stopPrinting();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [helpOpen, resetOpen, startPrinting, stopPrinting, openHelp, openReset]);

  return {
    state,
    printing,
    hyper,
    collapsed,
    ratio: collapseRatio(state),
    announce,
    notice,
    helpOpen,
    resetOpen,
    muted,
    rootRef,
    startPrinting,
    stopPrinting,
    openHelp,
    openReset,
    closeModal,
    toggleMute: sound.toggleMute,
    buy,
    reset,
  };
}
