import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useApp } from '../../app/providers/AppProvider';
import { formatNumber } from '../../engine/format';
import { Modal } from '../../components/ui/Modal';
import { createWorld } from './boids';
import type { World } from './boids';
import { BoidsCanvas } from './BoidsCanvas';
import { ParamsPanel, loadParams, saveParams } from './Params';
import { AUTO_COUNT, DEFAULT_PARAMS, normalizeParams } from './types';
import type { ParamKey, Params } from './types';
import './boids.css';

function Guide() {
  return (
    <div className="boids-guide">
      <p className="boids-guide-lead">
        Setiap burung hanya tahu tiga hal: jangan terlalu rapat, ikuti arah tetangga, dan jangan berpisah dari
        rombongan. Dari aturan sesederhana itu muncul pola yang tak pernah sama.
      </p>
      <ol className="boids-guide-list">
        <li>
          <strong>Pemisahan</strong> mendorong burung menjauh dari tetangga yang terlalu dekat.
        </li>
        <li>
          <strong>Perataan</strong> menyamakan arah terbang dengan burung di sekitarnya.
        </li>
        <li>
          <strong>Kebersamaan</strong> menarik burung menuju titik tengah rombongan.
        </li>
      </ol>
      <p className="boids-guide-foot">
        Seret di atas kertas untuk mengaduk kawanan. Tekan P untuk jeda, R untuk atur ulang, A untuk mengaduk tanpa
        menunjuk, dan tanda tanya untuk membuka panduan ini.
      </p>
    </div>
  );
}

export default function BoidsFlockSimulator() {
  const { reducedMotion } = useApp();
  const initial = useMemo(loadParams, []);
  const worldRef = useRef<World>(createWorld());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paramsRef = useRef<Params>(initial);
  const pausedRef = useRef(false);

  const [params, setParams] = useState<Params>(initial);
  const [paused, setPaused] = useState(false);
  const [stirring, setStirring] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [fps, setFps] = useState(60);
  const [note, setNote] = useState('');
  const [announce, setAnnounce] = useState('');
  const [hintShown, setHintShown] = useState(true);
  const [night, setNight] = useState(false);

  paramsRef.current = params;
  pausedRef.current = paused;

  const commit = useCallback((next: Params) => {
    const normalized = normalizeParams(next);
    paramsRef.current = normalized;
    setParams(normalized);
    saveParams(normalized);
  }, []);

  const changeParam = useCallback(
    (key: ParamKey, value: number) => {
      if (key === 'count') setAnnounce(`Jumlah burung: ${formatNumber(value)}`);
      commit({ ...paramsRef.current, [key]: value });
    },
    [commit],
  );

  const togglePause = useCallback(() => {
    setPaused((value) => {
      pausedRef.current = !value;
      setAnnounce(value ? 'Kawanan terbang lagi.' : 'Kawanan dijeda.');
      return !value;
    });
  }, []);

  const reset = useCallback(() => {
    setStirring(false);
    setPaused(false);
    pausedRef.current = false;
    setNote('');
    commit({ ...DEFAULT_PARAMS });
    setAnnounce('Aturan dikembalikan ke bawaan.');
  }, [commit]);

  const toggleStir = useCallback(() => {
    setPaused(false);
    pausedRef.current = false;
    setStirring((value) => {
      const next = !value;
      setAnnounce(next ? 'Kawanan diaduk. Tekan A lagi untuk berhenti.' : 'Adukan berhenti.');
      return next;
    });
  }, []);

  const toggleTone = useCallback(() => {
    setNight((value) => {
      const next = !value;
      setAnnounce(next ? 'Kertas malam, burung terang.' : 'Kertas terang, burung gelap.');
      return next;
    });
  }, []);

  const onFps = useCallback((value: number) => {
    setFps((prev) => (prev === value ? prev : value));
  }, []);

  const onFirstDrag = useCallback(() => {
    setHintShown(false);
  }, []);

  const onAutoCount = useCallback(() => {
    const current = paramsRef.current;
    if (current.count <= AUTO_COUNT) return;
    setStirring(false);
    commit({ ...current, count: AUTO_COUNT });
    setNote('Jumlah diturunkan ke 400 karena laju gambar sempat di bawah 40 FPS.');
    setAnnounce('Terlalu berat. Jumlah burung diturunkan ke 400.');
  }, [commit]);

  useEffect(() => {
    if (guideOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
        if (tag === 'INPUT' && (target as HTMLInputElement).type !== 'range') return;
        if (target.closest('dialog')) return;
      }
      const key = event.key.toLowerCase();
      if (key === 'p') {
        event.preventDefault();
        togglePause();
      } else if (key === 'r') {
        event.preventDefault();
        reset();
      } else if (key === 'a') {
        event.preventDefault();
        toggleStir();
      } else if (key === '?') {
        event.preventDefault();
        setGuideOpen(true);
      } else if (key === 'escape') {
        setStirring(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [guideOpen, reset, togglePause, toggleStir]);

  // Persist quietly when the tab is hidden or the game unmounts.
  useEffect(() => {
    const write = () => saveParams(paramsRef.current);
    const onHidden = () => {
      if (document.hidden) write();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      write();
    };
  }, []);

  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const openGuide = useCallback(() => setGuideOpen(true), []);

  return (
    <div
      className="boids-root"
      data-paused={paused ? 'true' : 'false'}
      data-night={night ? 'true' : 'false'}
      role="region"
      aria-label="Kawanan burung"
    >
      <div className="boids-stage">
        <BoidsCanvas
          worldRef={worldRef}
          canvasRef={canvasRef}
          params={params}
          paused={paused}
          calm={reducedMotion}
          stirring={stirring}
          night={night}
          onFps={onFps}
          onAutoCount={onAutoCount}
          onFirstDrag={onFirstDrag}
        />

        <div className="boids-meta" aria-hidden="true">
          <span className="boids-kicker">Kawanan</span>
          <span className="boids-meta-rule" />
          <span className="num boids-meta-count">{formatNumber(params.count)} ekor</span>
          <span className="num boids-meta-fps">{formatNumber(fps)} FPS</span>
        </div>

        <div className="boids-tools">
          <button
            type="button"
            className="boids-tool"
            aria-pressed={night}
            aria-label={night ? 'Ganti ke kertas terang' : 'Ganti ke kertas malam'}
            onClick={toggleTone}
          >
            {night ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
        </div>

        {hintShown && !paused ? (
          <p className="boids-drag-hint" aria-hidden="true">
            Seret di atas kertas untuk mengaduk kawanan
          </p>
        ) : null}
        {paused ? (
          <p className="boids-paused" role="status">
            Dijeda
          </p>
        ) : null}
        {reducedMotion ? <p className="boids-calm">Gerak diperlambat 50 persen</p> : null}
      </div>

      <ParamsPanel
        params={params}
        paused={paused}
        stirring={stirring}
        note={note}
        onChange={changeParam}
        onPause={togglePause}
        onReset={reset}
        onStir={toggleStir}
        onGuide={openGuide}
      />

      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announce ? `${announce} ` : ''}Burung: {formatNumber(params.count)}.
      </span>

      <Modal open={guideOpen} title="Cara bermain Kawanan" onClose={closeGuide}>
        <Guide />
      </Modal>
    </div>
  );
}
