// Layar utama Kapal Dagang: state, simpanan, suara, papan ketik, dan tata letak.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../../app/providers/AppProvider';
import { Button } from '../../components/ui/Button';
import { formatNumber } from '../../engine/format';
import { useSound } from '../../engine/sound';
import type { SoundApi } from '../../engine/sound';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { BankruptDialog, CoverCard, GuideDialog, HeroBanner, ResetDialog, WonDialog } from './Dialogs';
import { Hud, LogPanel, Market, RoutePanel, Upgrades } from './Panels';
import { StarMap } from './StarMap';
import {
  buy,
  cargoUsed,
  continueAfterWin,
  describe,
  hasProgress,
  loadSave,
  priceRows,
  refuel,
  restartGame,
  sell,
  systemById,
  tierCapacity,
  travel,
  travelQuote,
  upgradeCargo,
  upgradeTank,
  writeSave,
} from './economy';
import { COMMODITIES, HOME, SYSTEMS, WIN_CREDITS } from './types';
import type { ActionResult, Cue, State } from './types';
import './dagang.css';

const FALLBACK_META: GameMeta = {
  slug: 'galactic-merchant-odyssey', name: 'Kapal Dagang', tagline: 'Beli murah, jual mahal antar bintang.',
  description: 'Bawa kargo antar planet, hitung bahan bakar, dan hindari perompak di rute dagang.',
  category: 'ruang', shell: 'studio', priority: 'B', batch: 3,
  cover: 'images/covers/galactic-merchant-odyssey.webp', hero: 'images/heroes/galactic-merchant-odyssey.webp',
  controls: [
    { action: 'Pilih rute', keys: ['Klik', 'Panah'] },
    { action: 'Beli 1', keys: ['B'] },
    { action: 'Jual 1', keys: ['S'] },
    { action: 'Berlayar', keys: ['Enter'] },
    { action: 'Panduan', keys: ['?'] },
  ],
  duration: 'long', hasAudio: true, supportsKeyboard: true, supportsTouch: true,
  addedAt: '2026-12-27', version: '1.0.0',
};
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'galactic-merchant-odyssey')?.meta ?? FALLBACK_META;
const FIRST_COMMODITY = COMMODITIES[0]?.id ?? 'air';

function nearestOther(systemId: string): string {
  const from = systemById(systemId);
  let bestId = from.id === HOME.id ? 'kartika' : HOME.id;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const sys of SYSTEMS) {
    if (sys.id === from.id) continue;
    const dist = Math.hypot(sys.x - from.x, sys.y - from.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestId = sys.id;
    }
  }
  return bestId;
}

function stepSystem(currentId: string, step: number, hereId: string): string {
  const found = SYSTEMS.findIndex((item) => item.id === currentId);
  let index = found < 0 ? 0 : found;
  for (let i = 0; i < SYSTEMS.length; i += 1) {
    index = (index + step + SYSTEMS.length) % SYSTEMS.length;
    const sys = SYSTEMS[index];
    if (sys && sys.id !== hereId) return sys.id;
  }
  return currentId;
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]') !== null;
}

function isButtonTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a, [role="button"]') !== null;
}

function playCue(sound: SoundApi, cue: Cue): void {
  if (cue === 'buy') sound.sequence([784, 1047], { duration: 0.07, type: 'triangle', gain: 0.05, gap: 0.05 });
  else if (cue === 'sell') sound.sequence([988, 1319], { duration: 0.07, type: 'triangle', gain: 0.05, gap: 0.05 });
  else if (cue === 'travel') sound.sequence([523, 659, 784], { duration: 0.11, type: 'triangle', gain: 0.06, gap: 0.08 });
  else if (cue === 'danger') {
    sound.noise({ duration: 0.3, gain: 0.16, filterFreq: 900 });
    sound.tone({ freq: 220, slideTo: 110, duration: 0.45, type: 'sawtooth', gain: 0.09 });
  } else if (cue === 'ok') sound.tone({ freq: 660, duration: 0.08, type: 'sine', gain: 0.05 });
  else sound.tone({ freq: 170, duration: 0.14, type: 'square', gain: 0.045 });
}

export default function GalacticMerchantOdyssey() {
  const { reducedMotion } = useApp();
  const sound = useSound();
  const cover = useGameAsset(META, 'cover');
  const hero = useGameAsset(META, 'hero');
  const [state, setState] = useState<State>(() => loadSave());
  const [selectedId, setSelectedId] = useState<string>('');
  const [focused, setFocused] = useState<string>(FIRST_COMMODITY);
  const [announce, setAnnounce] = useState<string>('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    writeSave(state);
  }, [state]);

  // Bilah jeda shell menulis data-paused; tab tersembunyi ikut membekukan animasi.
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
  }, []);

  const rows = useMemo(() => priceRows(state), [state]);
  const targetId = selectedId !== '' && selectedId !== state.system ? selectedId : nearestOther(state.system);
  const quote = useMemo(() => travelQuote(state, targetId), [state, targetId]);

  const run = useCallback((result: ActionResult) => {
    setState(result.state);
    const used = cargoUsed(result.state);
    const cap = tierCapacity(result.state.ship.tier);
    setAnnounce(`${result.message} ${describe(result.state.credits, used, cap)}.`);
    playCue(sound, result.cue);
  }, [sound]);

  const onBuy = useCallback((id: string, qty: number) => run(buy(state, id, qty)), [run, state]);
  const onSell = useCallback((id: string, qty: number) => run(sell(state, id, qty)), [run, state]);
  const onTravel = useCallback(() => {
    const result = travel(state, targetId);
    if (result.ok) setSelectedId('');
    run(result);
  }, [run, state, targetId]);
  const onRefuel = useCallback((units: number | 'full') => run(refuel(state, units)), [run, state]);
  const onCargo = useCallback(() => run(upgradeCargo(state)), [run, state]);
  const onTank = useCallback(() => run(upgradeTank(state)), [run, state]);

  const requestReset = useCallback(() => setResetOpen(true), []);
  const confirmReset = useCallback(() => {
    setResetOpen(false);
    const next = restartGame(state);
    setState(next);
    setSelectedId('');
    setFocused(FIRST_COMMODITY);
    setAnnounce(`Rute baru di Bumi. ${describe(next.credits, 0, tierCapacity(next.ship.tier))}.`);
    playCue(sound, 'ok');
  }, [sound, state]);
  const requestRestart = useCallback(() => {
    if (hasProgress(state)) setResetOpen(true);
    else confirmReset();
  }, [confirmReset, state]);
  const onContinue = useCallback(() => {
    if (state.status !== 'won') return;
    setState(continueAfterWin(state));
    setAnnounce(`Lanjut berlayar. ${describe(state.credits, cargoUsed(state), tierCapacity(state.ship.tier))}.`);
    playCue(sound, 'ok');
  }, [sound, state]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (isTypingTarget(event.target)) return;
      if (document.querySelector('dialog[open]')) return;
      const key = event.key;
      if (key === '?') {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (state.status !== 'playing') return;
      if (key === 'r' || key === 'R') {
        event.preventDefault();
        requestReset();
        return;
      }
      if (key === 'ArrowLeft' || key === 'ArrowUp') {
        event.preventDefault();
        setSelectedId(stepSystem(targetId, -1, state.system));
        return;
      }
      if (key === 'ArrowRight' || key === 'ArrowDown') {
        event.preventDefault();
        setSelectedId(stepSystem(targetId, 1, state.system));
        return;
      }
      if (key === 'b' || key === 'B') {
        event.preventDefault();
        run(buy(state, focused, 1));
        return;
      }
      if (key === 's' || key === 'S') {
        event.preventDefault();
        run(sell(state, focused, 1));
        return;
      }
      if (key === 'Enter' && !isButtonTarget(event.target)) {
        event.preventDefault();
        onTravel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focused, onTravel, requestReset, run, state, targetId]);

  const liveText = announce || 'Pilih sistem tujuan di peta, lalu tekan Berlayar.';

  return (
    <div
      ref={rootRef}
      className="dagang-root"
      data-cat="ruang"
      data-paused={paused ? 'true' : 'false'}
      data-calm={reducedMotion ? 'true' : 'false'}
      role="region"
      aria-label="Kapal Dagang"
    >
      {hero ? <HeroBanner asset={hero} /> : null}

      <header className="dagang-head">
        <div className="dagang-head-copy">
          <p className="dagang-kicker">Ruang · Simulasi dagang</p>
          <h2 className="dagang-title">Kapal Dagang</h2>
          <p className="dagang-sub">
            Beli murah, jual mahal antar bintang. Kumpulkan {formatNumber(WIN_CREDITS)} kredit sebelum perompak lebih cepat.
          </p>
        </div>
        <div className="dagang-tools" role="group" aria-label="Alat permainan">
          <Button variant="ghost" onClick={() => setHelpOpen(true)} aria-label="Buka panduan" aria-keyshortcuts="?">
            <BookOpen size={16} aria-hidden="true" /> <span className="dagang-tool-label">Panduan</span>
          </Button>
          <Button
            variant="ghost"
            onClick={sound.toggleMute}
            aria-pressed={sound.muted}
            aria-label={sound.muted ? 'Nyalakan suara' : 'Matikan suara'}
          >
            {sound.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
            <span className="dagang-tool-label">{sound.muted ? 'Suara mati' : 'Suara nyala'}</span>
          </Button>
          <Button variant="ghost" onClick={requestReset} aria-label="Mulai ulang permainan" aria-keyshortcuts="R">
            <RotateCcw size={16} aria-hidden="true" /> <span className="dagang-tool-label">Ulang</span>
          </Button>
        </div>
      </header>

      <CoverCard cover={cover} onHelp={() => setHelpOpen(true)} />

      <div className="dagang-layout">
        <StarMap state={state} selectedId={targetId} quote={quote} paused={paused} onSelect={setSelectedId} />
        <div className="dagang-side">
          <Hud state={state} />
          <p className="dagang-live" role="status" aria-live="polite" aria-atomic="true">
            {liveText}
          </p>
          <Market rows={rows} focused={focused} onFocus={setFocused} onBuy={onBuy} onSell={onSell} />
          <RoutePanel state={state} selectedId={targetId} quote={quote} onTravel={onTravel} onRefuel={() => onRefuel('full')} />
          <Upgrades state={state} onRefuel={onRefuel} onCargo={onCargo} onTank={onTank} />
          <LogPanel state={state} />
        </div>
      </div>

      <p className="dagang-keys">
        <kbd className="kbd">Panah</kbd> pilih rute <span aria-hidden="true">·</span>
        <kbd className="kbd">B</kbd> beli <span aria-hidden="true">·</span>
        <kbd className="kbd">S</kbd> jual <span aria-hidden="true">·</span>
        <kbd className="kbd">Enter</kbd> berlayar <span aria-hidden="true">·</span>
        <kbd className="kbd">R</kbd> mulai ulang <span aria-hidden="true">·</span>
        <kbd className="kbd">?</kbd> panduan
      </p>

      <GuideDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      <ResetDialog open={resetOpen} onClose={() => setResetOpen(false)} onConfirm={confirmReset} />
      <WonDialog open={state.status === 'won' && !resetOpen} credits={state.credits} onContinue={onContinue} onRestart={requestRestart} />
      {state.status === 'bankrupt' && !resetOpen ? (
        <BankruptDialog credits={state.credits} best={Math.max(state.best, state.credits)} onRestart={requestRestart} />
      ) : null}
    </div>
  );
}
