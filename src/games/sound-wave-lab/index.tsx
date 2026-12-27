import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { createVoice } from './audio';
import type { Voice } from './audio';
import { Controls, GuideModal, Hud, InfoPanel } from './Controls';
import { Oscilloscope } from './Oscilloscope';
import {
  DEFAULT_PARAMS,
  FREQ_STEP,
  createAnnouncer,
  formatAmpPercent,
  formatHz,
  keyContext,
  keyIntent,
  loadWave,
  normalizeAmp,
  normalizeFreq,
  paramLine,
  saveWave,
} from './wave';
import type { Announcer, WaveKind, WaveParams } from './wave';
import './getar.css';

const SAVE_MS = 400;

// Bilah atas shell menulis data-paused pada induk kanvas; tab tersembunyi ikut dianggap jeda.
function useSuspended(rootRef: RefObject<HTMLDivElement | null>): boolean {
  const [suspended, setSuspended] = useState(false);
  useEffect(() => {
    const host = rootRef.current?.closest('.game-canvas-host');
    const sync = () => setSuspended(host?.getAttribute('data-paused') === 'true' || document.hidden);
    sync();
    const observer = new MutationObserver(sync);
    if (host) observer.observe(host, { attributes: true, attributeFilter: ['data-paused'] });
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [rootRef]);
  return suspended;
}

export default function SoundWaveLab() {
  const { reducedMotion, muted } = useApp();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const voiceRef = useRef<Voice | null>(null);
  const initial = useMemo(loadWave, []);
  const vRef = useRef<WaveParams>({ freq: initial.freq, amp: initial.amp, wave: initial.wave });
  const playingRef = useRef(false);
  const mutedRef = useRef(muted);
  const saveTimerRef = useRef(0);
  const announcerRef = useRef<Announcer | null>(null);

  const [params, setParams] = useState<WaveParams>(vRef.current);
  const [playing, setPlaying] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [announce, setAnnounce] = useState('');
  const suspended = useSuspended(rootRef);
  const suspendedRef = useRef(suspended);
  suspendedRef.current = suspended;

  const audible = playing && !suspended;
  const statusText = audible ? 'Berbunyi' : suspended ? 'Dijeda' : 'Diam';

  // Teks yang sama tetap dibaca ulang dengan spasi ekor; perubahan beruntun ditahan agar tidak membanjiri pembaca layar.
  const say = useCallback((text: string, now: boolean) => {
    announcerRef.current?.say(text, now);
  }, []);

  const flushSave = useCallback(() => {
    if (!saveTimerRef.current) return;
    window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = 0;
    saveWave(vRef.current);
  }, []);

  const saveSoon = useCallback(() => {
    if (saveTimerRef.current) return;
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = 0;
      saveWave(vRef.current);
    }, SAVE_MS);
  }, []);

  // Menyimpan parameter baru ke ref, suara, state, dan jadwal simpan; false bila nilainya sama.
  const applyParams = useCallback(
    (next: WaveParams): boolean => {
      const cur = vRef.current;
      if (next.freq === cur.freq && next.amp === cur.amp && next.wave === cur.wave) return false;
      vRef.current = next;
      voiceRef.current?.update(next);
      setParams(next);
      saveSoon();
      return true;
    },
    [saveSoon],
  );

  const onFreq = useCallback(
    (value: number) => {
      const next = { ...vRef.current, freq: normalizeFreq(value) };
      if (applyParams(next)) say(paramLine(next), false);
    },
    [applyParams, say],
  );

  const onAmp = useCallback(
    (value: number) => {
      const next = { ...vRef.current, amp: normalizeAmp(value) };
      if (applyParams(next)) say(paramLine(next), false);
    },
    [applyParams, say],
  );

  const onAmpPercent = useCallback((percent: number) => onAmp(percent / 100), [onAmp]);

  const onWave = useCallback(
    (wave: WaveKind) => {
      const next = { ...vRef.current, wave };
      if (applyParams(next)) say(paramLine(next), true);
    },
    [applyParams, say],
  );

  const togglePlay = useCallback(() => {
    const next = !playingRef.current;
    if (next && suspendedRef.current) {
      say('Dijeda. Lanjutkan lewat tombol jeda di bilah atas.', true);
      return;
    }
    playingRef.current = next;
    // Dipanggil langsung di dalam gestur supaya AudioContext boleh lahir; efek di bawah menjaga sisanya.
    if (next) voiceRef.current?.start();
    else voiceRef.current?.stop();
    setPlaying(next);
    say(next ? 'Berbunyi' : 'Diam', true);
  }, [say]);

  const resetAll = useCallback(() => {
    vRef.current = { ...DEFAULT_PARAMS };
    voiceRef.current?.update(DEFAULT_PARAMS);
    setParams(DEFAULT_PARAMS);
    saveSoon();
    say(`Reset. ${paramLine(DEFAULT_PARAMS)}`, true);
  }, [saveSoon, say]);

  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const startFromGuide = useCallback(() => {
    setGuideOpen(false);
    say(paramLine(vRef.current), false);
  }, [say]);

  // Keyboard: Spasi putar atau jeda, 1 2 3 bentuk gelombang, R reset, ? panduan,
  // panah mengatur frekuensi (Shift untuk amplitudo). Slider yang fokus memakai panahnya sendiri.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const intent = keyIntent(event.key, keyContext(event.target, event.shiftKey, event.repeat));
      if (!intent) return;
      if (intent.kind === 'guide') {
        event.preventDefault();
        setGuideOpen((open) => !open);
      } else if (intent.kind === 'toggle') {
        event.preventDefault();
        togglePlay();
      } else if (intent.kind === 'reset') {
        event.preventDefault();
        resetAll();
      } else if (intent.kind === 'wave') {
        event.preventDefault();
        onWave(intent.wave);
      } else if (intent.kind === 'freq') {
        event.preventDefault();
        onFreq(vRef.current.freq + intent.dir * FREQ_STEP);
      } else {
        event.preventDefault();
        onAmp(vRef.current.amp + intent.dir * 0.05);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onAmp, onFreq, onWave, resetAll, togglePlay]);

  // Satu suara untuk seluruh umur komponen; AudioContext baru lahir saat Putar pertama ditekan.
  useEffect(() => {
    const announcer = createAnnouncer((text) => setAnnounce((prev) => (prev === text ? `${text} ` : text)));
    announcerRef.current = announcer;
    const voice = createVoice(vRef.current);
    voiceRef.current = voice;
    voice.setMuted(mutedRef.current);
    return () => {
      announcer.dispose();
      announcerRef.current = null;
      voice.dispose();
      voiceRef.current = null;
    };
  }, []);

  useEffect(() => {
    mutedRef.current = muted;
    voiceRef.current?.setMuted(muted);
  }, [muted]);

  // Jeda shell atau tab tersembunyi menghentikan nada yang sedang berbunyi; saat kembali ia tetap diam.
  useEffect(() => {
    if (!suspended) return;
    playingRef.current = false;
    setPlaying(false);
  }, [suspended]);

  // Penyelaras suara: hanya berbunyi saat audible; jeda menangguhkan konteks, kembali tidak menyambung nada.
  useEffect(() => {
    const voice = voiceRef.current;
    if (!voice) return;
    if (audible) {
      voice.start();
      return;
    }
    voice.stop();
    if (suspended) voice.suspend();
    else voice.resume();
  }, [audible, suspended]);

  useEffect(() => {
    window.addEventListener('pagehide', flushSave);
    return () => {
      window.removeEventListener('pagehide', flushSave);
      flushSave();
    };
  }, [flushSave]);

  return (
    <div
      ref={rootRef}
      className="getar-root"
      data-cat="alam"
      data-calm={reducedMotion ? 'true' : 'false'}
      data-status={audible ? 'live' : suspended ? 'held' : 'idle'}
      role="region"
      aria-label="Getar, osiloskop gelombang suara"
    >
      <header className="getar-head">
        <p className="getar-kicker">Alam · Osiloskop suara</p>
        <h2 className="getar-title">Lihat suara sebelum kamu dengar.</h2>
        <p className="getar-sub">
          Ubah frekuensi dan amplitudo, lalu bandingkan gelombang utama, gelombang kedua, dan jumlah keduanya. Tekan Putar untuk mendengar.
        </p>
      </header>

      <Controls
        freq={params.freq}
        ampPercent={Math.round(params.amp * 100)}
        wave={params.wave}
        playing={playing}
        suspended={suspended}
        onTogglePlay={togglePlay}
        onFreq={onFreq}
        onAmp={onAmpPercent}
        onWave={onWave}
        onReset={resetAll}
        onOpenGuide={openGuide}
      />

      <div className="getar-stage">
        <Oscilloscope canvasRef={canvasRef} params={params} playing={audible} calm={reducedMotion} />
        <p className="getar-stage-tag" aria-hidden="true">Osiloskop 30 ms</p>
        {!audible ? (
          <p className="getar-stage-note" role="status">
            {suspended ? 'Dijeda, nada berhenti sementara' : 'Diam, gelombang membeku'}
          </p>
        ) : null}
      </div>

      <Hud freqText={formatHz(params.freq)} ampText={formatAmpPercent(params.amp)} waveName={params.wave} statusText={statusText} />

      <InfoPanel />

      <span className="sr-only" aria-live="polite" aria-atomic="true">{announce}</span>

      <GuideModal open={guideOpen} onClose={closeGuide} onStart={startFromGuide} />
    </div>
  );
}
