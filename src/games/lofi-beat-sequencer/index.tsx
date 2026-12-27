// Irama: sequencer lo-fi delapan jalur. Alur, penyimpanan, dan pemutaran ada di sini.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { formatNumber } from '../../engine/format';
import { useGameLoop } from '../../engine/loop';
import { useSound } from '../../engine/sound';
import { useGameAsset } from '../../lib/useGameAsset';
import { createIramaAudio } from './audio';
import type { IramaAudio } from './audio';
import { buildSaved } from './store';
import { GuideModal, Library, ResetModal, SideNotes, Transport } from './Panels';
import { Sequencer } from './Sequencer';
import {
  BUILTINS,
  IRAMA_META,
  clearGrid,
  cloneGrid,
  countActive,
  defaultSave,
  gridsEqual,
  loadIrama,
  normalizeName,
  saveIrama,
  toggleCell,
} from './store';
import type { Grid, IramaSave } from './types';
import { DEFAULT_BPM, TRACKS } from './types';
import './irama.css';

export default function LofiBeatSequencer() {
  const { reducedMotion } = useApp();
  const sound = useSound();
  const [save, setSave] = useState<IramaSave>(loadIrama);
  const [name, setName] = useState('');
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(-1);
  const [levels, setLevels] = useState<number[]>(() => TRACKS.map(() => 0));
  const [announce, setAnnounce] = useState('Grid kosong. Nyalakan sel untuk mulai menyusun pola.');
  const [helpOpen, setHelpOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const cover = useGameAsset(IRAMA_META, 'cover');
  const engineRef = useRef<IramaAudio | null>(null);
  const decayRef = useRef(0);
  const { bpm, grid, presets } = save;
  const activeCount = countActive(grid);
  const activeBuiltin = BUILTINS.find((preset) => gridsEqual(preset.grid, grid))?.name ?? null;

  useEffect(() => {
    saveIrama(save);
  }, [save]);

  // Graf audio dibuat sekali; pola, tempo, dan bisu disalin setiap berubah.
  if (!engineRef.current) engineRef.current = createIramaAudio(bpm, grid);
  const engine = engineRef.current;

  useEffect(() => {
    engine.setGrid(grid);
    engine.setBpm(bpm);
    engine.setMuted(sound.muted);
  }, [engine, grid, bpm, sound.muted]);

  const togglePlay = useCallback(() => {
    const live = engineRef.current;
    if (!live) return;
    if (playing) {
      live.stop();
      setPlaying(false);
      setStep(-1);
      setLevels(TRACKS.map(() => 0));
      setAnnounce('Pemutaran berhenti.');
      return;
    }
    sound.unlock();
    live.start();
    setPlaying(true);
  }, [playing, sound]);

  const stopPlay = useCallback(() => {
    if (!playing) return;
    engineRef.current?.stop();
    setPlaying(false);
    setStep(-1);
    setLevels(TRACKS.map(() => 0));
    setAnnounce('Pemutaran berhenti karena halaman dijeda.');
  }, [playing]);

  const toggle = useCallback((track: number, cellStep: number) => {
    const wasActive = grid[track]?.[cellStep] === true;
    const trackName = TRACKS[track]?.name ?? 'Jalur';
    setSave((prev) => ({ ...prev, grid: toggleCell(prev.grid, track, cellStep) }));
    setAnnounce(`${trackName}, langkah ${formatNumber(cellStep + 1)}: ${wasActive ? 'mati' : 'aktif'}.`);
    if (!playing) engineRef.current?.preview(track);
  }, [grid, playing]);

  const loadPreset = useCallback((presetGrid: Grid, nextBpm: number, label: string) => {
    setSave((prev) => ({ ...prev, grid: cloneGrid(presetGrid), bpm: nextBpm }));
    setAnnounce(`Preset ${label} dimuat: ${formatNumber(nextBpm)} BPM.`);
  }, []);

  const savePreset = useCallback(() => {
    const label = normalizeName(name, presets);
    setSave(buildSaved(bpm, grid, presets, name));
    setName('');
    setAnnounce(`Preset ${label} tersimpan: ${formatNumber(bpm)} BPM.`);
  }, [bpm, grid, name, presets]);

  const clearPattern = useCallback(() => {
    setSave((prev) => ({ ...prev, grid: clearGrid(prev.grid) }));
    setAnnounce('Pola dikosongkan. Tempo dan preset tetap.');
  }, []);

  const resetAll = useCallback(() => {
    engineRef.current?.stop();
    setSave(defaultSave());
    setPlaying(false);
    setStep(-1);
    setLevels(TRACKS.map(() => 0));
    setName('');
    setResetOpen(false);
    setAnnounce(`Irama direset. Grid kosong pada ${formatNumber(DEFAULT_BPM)} ketukan per menit.`);
  }, []);

  // Tab disembunyikan menghentikan pemutaran, bukan menjeda diam-diam.
  useEffect(() => {
    const onHidden = () => {
      if (document.hidden) stopPlay();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [stopPlay]);

  useEffect(() => () => engineRef.current?.dispose(), []);

  // Tombol jeda di bilah atas ikut menghentikan pola.
  useEffect(() => {
    const host = document.querySelector('.game-canvas-host');
    if (!host) return;
    const sync = () => {
      if (host.getAttribute('data-paused') === 'true') stopPlay();
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(host, { attributes: true, attributeFilter: ['data-paused'] });
    return () => observer.disconnect();
  }, [stopPlay]);

  // Playhead, VU, dan pengumuman pembaca layar mengikuti langkah yang benar-benar dibunyikan.
  useGameLoop(() => {
    const event = engineRef.current?.takeVisual() ?? null;
    if (!event) {
      // Redaman VU cukup ~20 kali per detik agar papan tidak digambar ulang tiap frame.
      const stamp = performance.now();
      if (stamp - decayRef.current < 48) return;
      decayRef.current = stamp;
      setLevels((prev) => (prev.some((level) => level > 0.01) ? prev.map((level) => level * 0.72) : prev));
      return;
    }
    setStep(event.step);
    setLevels((prev) => prev.map((level, index) => (event.tracks.includes(index) ? 1 : level * 0.55)));
    setAnnounce(`BPM ${formatNumber(bpm)}, langkah ${formatNumber(event.step + 1)}.`);
  }, { paused: !playing });

  useEffect(() => {
    if (playing) setAnnounce(`Memutar pola pada ${formatNumber(bpm)} ketukan per menit.`);
  }, [bpm, playing]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        const field = target.closest('dialog, textarea, select, input');
        const range = field instanceof HTMLInputElement && field.type === 'range';
        if (field && !range) return;
      }
      if (helpOpen || resetOpen) return;
      const host = document.querySelector('.game-canvas-host');
      if (host?.getAttribute('data-paused') === 'true') return;
      const key = event.key.toLowerCase();
      if (key === 'p') {
        event.preventDefault();
        togglePlay();
      } else if (key === 's') {
        event.preventDefault();
        savePreset();
      } else if (key === '?') {
        event.preventDefault();
        setHelpOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpOpen, resetOpen, savePreset, togglePlay]);

  return (
    <div
      className="irama-root"
      data-cat="kreasi"
      data-calm={reducedMotion ? 'true' : 'false'}
      aria-label="Irama, sequencer lo-fi"
    >
      <header className="irama-head">
        <div className="irama-head-copy">
          <p className="irama-kicker">Sequencer lo-fi</p>
          <h2 className="irama-title">Empat ketuk, satu suasana.</h2>
          <p className="irama-lede">Nyalakan sel di grid, atur tempo, lalu biarkan satu putaran kecil mengulang suasana.</p>
        </div>
        <span className="irama-badge">{sound.muted ? 'Suara dibisukan' : playing ? 'Sedang memutar' : 'Siap menyusun'}</span>
      </header>

      <Transport
        bpm={bpm}
        onBpm={(value) => setSave((prev) => ({ ...prev, bpm: value }))}
        playing={playing}
        step={step}
        activeCount={activeCount}
        muted={sound.muted}
        onTogglePlay={togglePlay}
        onMute={sound.toggleMute}
        onClear={clearPattern}
        onReset={() => setResetOpen(true)}
        onHelp={() => setHelpOpen(true)}
      />

      <div className="irama-layout">
        <div className="irama-main">
          <Sequencer grid={grid} playing={playing} step={step} levels={levels} reducedMotion={reducedMotion} onToggle={toggle} />
          <p className="irama-grid-note">Klik sel, atau pindah dengan panah lalu tekan Spasi. Saat berhenti, sel yang dinyalakan langsung berbunyi.</p>
        </div>
        <SideNotes cover={cover} />
      </div>

      <Library
        activeBuiltin={activeBuiltin}
        presets={presets}
        name={name}
        onName={setName}
        onSave={savePreset}
        onLoadBuiltin={(label) => {
          const preset = BUILTINS.find((item) => item.name === label);
          if (preset) loadPreset(preset.grid, preset.bpm, preset.name);
        }}
        onLoadPreset={(index) => {
          const preset = presets[index];
          if (preset) loadPreset(preset.grid, preset.bpm, preset.name);
        }}
        onDeletePreset={(index) => {
          setSave((prev) => ({ ...prev, presets: prev.presets.filter((_, item) => item !== index) }));
          setAnnounce('Preset dihapus.');
        }}
      />

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announce}
      </p>

      <GuideModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <ResetModal
        open={resetOpen}
        activeCount={activeCount}
        presetCount={presets.length}
        onCancel={() => setResetOpen(false)}
        onConfirm={resetAll}
      />
    </div>
  );
}
