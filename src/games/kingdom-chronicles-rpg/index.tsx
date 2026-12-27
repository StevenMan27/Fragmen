// Kerajaan: satu dinasti, seratus tahun, dan keputusan yang menentukan nasibnya.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, RotateCcw, Snowflake, Sprout, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../../app/providers/AppProvider';
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { useSound } from '../../engine/sound';
import { DecisionCard } from './DecisionCard';
import { StatusPanel } from './StatusPanel';
import { TARGET_YEARS, TAX_LEVELS, chooseOption, freshGame, nextYear, setPajak } from './dynasty';
import { eventById } from './events';
import { ENDING_TITLE, isDefeat, loadGame, saveGame } from './save';
import { CastleScene } from './CastleScene';
import type { GameState } from './types';
import './kerajaan.css';

type Cue = 'pilih' | 'tahun' | 'runtuh' | 'jaya';

export default function KingdomChroniclesRpg() {
  const { reducedMotion } = useApp();
  const sound = useSound();
  const { tone, sequence } = sound;
  const [state, setState] = useState<GameState>(loadGame);
  const [picked, setPicked] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [flashYear, setFlashYear] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => { saveGame(state); }, [state]);

  const cue = useCallback((kind: Cue) => {
    if (kind === 'pilih') tone({ freq: 540, duration: 0.09, type: 'triangle', gain: 0.16 });
    else if (kind === 'tahun') sequence([523.25, 659.25, 783.99], { duration: 0.34, type: 'sine', gain: 0.13, gap: 0.1 });
    else if (kind === 'runtuh') sequence([329.63, 261.63, 196, 146.83], { duration: 0.42, type: 'triangle', gain: 0.16, gap: 0.16 });
    else sequence([523.25, 659.25, 783.99, 1046.5], { duration: 0.38, type: 'sine', gain: 0.14, gap: 0.11 });
  }, [tone, sequence]);

  const choose = useCallback((index: number) => {
    if (state.phase !== 'keputusan') return;
    const next = chooseOption(state, index);
    if (next === state) return;
    setState(next);
    setPicked(0);
    cue(next.phase === 'selesai' ? (isDefeat(next.ending) ? 'runtuh' : 'jaya') : 'pilih');
  }, [state, cue]);

  const advance = useCallback(() => {
    if (state.phase !== 'hasil') return;
    const next = nextYear(state);
    if (next === state) return;
    setState(next);
    setPicked(0);
    if (next.phase === 'selesai') cue(isDefeat(next.ending) ? 'runtuh' : 'jaya');
    else {
      cue('tahun');
      if (!reducedMotion) setFlashYear(next.year);
    }
  }, [state, cue, reducedMotion]);

  const restart = useCallback(() => {
    setState(freshGame());
    setPicked(0);
    setFlashYear(0);
    setResetOpen(false);
    setMenuOpen(false);
  }, []);

  const changeTax = useCallback((level: number) => { setState((prev) => setPajak(prev, level)); }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('dialog')) return;
      if (menuOpen || resetOpen) return;
      if (rootRef.current?.parentElement?.getAttribute('data-paused') === 'true') return;
      const key = event.key;
      if (key === 'Escape') {
        event.preventDefault();
        setMenuOpen(true);
        return;
      }
      const interactive = target instanceof HTMLElement && target.closest('button, a, input, select, textarea, [role="radio"]') !== null;
      if (state.phase === 'keputusan') {
        const count = eventById(state.eventId)?.options.length ?? 0;
        if (/^[1-4]$/.test(key) && Number(key) - 1 < count) {
          event.preventDefault();
          choose(Number(key) - 1);
        } else if (key === 'Enter' && !interactive) {
          event.preventDefault();
          choose(picked);
        }
      } else if (state.phase === 'hasil' && !interactive && (key === ' ' || key === 'Spacebar' || key === 'Enter')) {
        event.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, picked, menuOpen, resetOpen, choose, advance]);

  const winter = state.season === 'dingin';
  const finished = state.phase === 'selesai' && state.ending !== null;
  const event = eventById(state.eventId);

  return (
    <div ref={rootRef} className="kerajaan-root" data-cat="cerita" data-season={state.season} data-calm={reducedMotion ? 'true' : 'false'}>
      <header className="kerajaan-head">
        <div className="kerajaan-head-copy">
          <p className="kerajaan-kicker">{state.house}</p>
          <h2 className="kerajaan-year">
            Tahun <span className="kerajaan-year-num num">{formatNumber(state.year)}</span>
            <span className="kerajaan-year-of"> dari {TARGET_YEARS}</span>
          </h2>
          <p className="kerajaan-sub">{winter ? 'Musim dingin: lumbung menipis dan dingin menguji rakyat.' : 'Musim semi: ladang ditanami dan pajak tahunan dipungut.'}</p>
        </div>
        <div className="kerajaan-head-actions">
          <span className="kerajaan-season" data-season={state.season}>
            {winter ? <Snowflake size={16} aria-hidden="true" /> : <Sprout size={16} aria-hidden="true" />}
            {winter ? 'Musim dingin' : 'Musim semi'}
          </span>
          <button type="button" className="kerajaan-icon-btn" onClick={sound.toggleMute} aria-label={sound.muted ? 'Nyalakan suara' : 'Matikan suara'} aria-pressed={sound.muted}>
            {sound.muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
          </button>
          <button type="button" className="kerajaan-icon-btn" onClick={() => setMenuOpen(true)} aria-label="Buka menu dan bantuan" aria-keyshortcuts="Escape">
            <Menu size={18} aria-hidden="true" />
          </button>
          <button type="button" className="kerajaan-icon-btn" onClick={() => setResetOpen(true)} aria-label="Mulai dinasti baru">
            <RotateCcw size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="kerajaan-progress" role="progressbar" aria-label="Tahun pemerintahan" aria-valuemin={1} aria-valuemax={TARGET_YEARS} aria-valuenow={state.year}>
          <span className="kerajaan-progress-bar" style={{ width: `${(state.year / TARGET_YEARS) * 100}%` }} />
        </div>
      </header>

      <CastleScene winter={winter} />

      <div className="kerajaan-grid">
        <div className="kerajaan-main">
          {!finished && state.notes.length > 0 ? (
            <ul className="kerajaan-notes" aria-label="Catatan bendahara tahun ini">
              {state.notes.map((note, index) => <li key={`${state.year}-${index}`} className="kerajaan-note">{note}</li>)}
            </ul>
          ) : null}
          {finished && state.ending ? (
            <GameOver title={ENDING_TITLE[state.ending]} score={`Tahun ${formatNumber(state.year)}`} message={state.endingText} onRestart={restart} restartLabel="Dinasti baru">
              <dl className="kerajaan-final">
                <div className="kerajaan-final-item"><dt>Rakyat</dt><dd className="num">{formatNumber(state.rakyat)}</dd></div>
                <div className="kerajaan-final-item"><dt>Iman</dt><dd className="num">{formatNumber(state.iman)}</dd></div>
                <div className="kerajaan-final-item"><dt>Kas</dt><dd className="num">{formatNumber(state.kas)}</dd></div>
                <div className="kerajaan-final-item"><dt>Utang</dt><dd className="num">{formatNumber(state.utang)}</dd></div>
                <div className="kerajaan-final-item"><dt>Keputusan</dt><dd className="num">{formatNumber(state.decisions)}</dd></div>
              </dl>
            </GameOver>
          ) : null}
          {!finished && event ? (
            <DecisionCard
              key={`${state.eventId}-${state.phase}-${state.year}`}
              event={event}
              phase={state.phase}
              outcome={state.outcome}
              picked={picked}
              onPick={setPicked}
              onChoose={choose}
              onAdvance={advance}
              advanceLabel={state.year >= TARGET_YEARS ? 'Tutup kronik' : 'Lanjut ke tahun berikutnya'}
            />
          ) : null}
        </div>
        <StatusPanel state={state} onPajak={changeTax} taxLevels={TAX_LEVELS} taxScale={state.phase !== 'selesai'} />
      </div>

      <p className="kerajaan-shortcuts">
        <kbd className="kbd">1</kbd> sampai <kbd className="kbd">4</kbd> pilih titah
        <span aria-hidden="true"> · </span>
        <kbd className="kbd">Enter</kbd> sahkan
        <span aria-hidden="true"> · </span>
        <kbd className="kbd">Spasi</kbd> lanjut tahun
        <span aria-hidden="true"> · </span>
        <kbd className="kbd">Esc</kbd> menu
      </p>

      <p className="sr-only" role="status" aria-live="polite">
        {finished && state.ending
          ? `Pemerintahan berakhir. ${ENDING_TITLE[state.ending]}. ${state.endingText}`
          : state.phase === 'keputusan'
            ? `Tahun ${formatNumber(state.year)}, ${winter ? 'musim dingin' : 'musim semi'}. ${event?.title ?? ''}`
            : state.outcome
              ? `${state.outcome.label}. ${state.outcome.text}`
              : ''}
      </p>

      {flashYear > 0 && !reducedMotion ? (
        <div key={flashYear} className="kerajaan-yearfade" aria-hidden="true" onAnimationEnd={() => setFlashYear(0)}>
          <span className="kerajaan-yearfade-num">Tahun {formatNumber(flashYear)}</span>
        </div>
      ) : null}

      <Modal open={menuOpen} title="Menu kerajaan" onClose={() => setMenuOpen(false)}>
        <div className="kerajaan-menu">
          <p>Pimpin Wangsa Cendana selama {TARGET_YEARS} tahun. Setiap tahun ada satu keputusan yang menggeser kas, rakyat, pangan, pasukan, dan iman.</p>
          <ul className="kerajaan-menu-list">
            <li><strong>Menang:</strong> bertahan sampai tahun {TARGET_YEARS}. Akhir cerita bergantung pada rakyat, iman, kas, dan utang.</li>
            <li><strong>Kalah:</strong> rakyat jatuh ke 0, utang menumpuk sampai kas tak bisa diselamatkan, atau raja wafat tanpa ahli waris.</li>
            <li><strong>Pajak:</strong> ringan menenangkan rakyat tetapi memperlambat kas; berat mempercepat kas tetapi membuat rakyat marah.</li>
            <li><strong>Musim:</strong> semi menambah pangan dan memungut pajak; dingin menguras lumbung.</li>
            <li><strong>Kontrol:</strong> <kbd className="kbd">1</kbd> sampai <kbd className="kbd">4</kbd> memilih titah, <kbd className="kbd">Enter</kbd> mengesahkan, <kbd className="kbd">Spasi</kbd> lanjut tahun, <kbd className="kbd">Esc</kbd> membuka menu.</li>
          </ul>
          <div className="kerajaan-menu-actions">
            <Button variant="secondary" onClick={() => { setMenuOpen(false); setResetOpen(true); }}>
              <RotateCcw size={18} aria-hidden="true" />
              Dinasti baru
            </Button>
            <Button variant="ghost" onClick={sound.toggleMute}>
              {sound.muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
              {sound.muted ? 'Nyalakan suara' : 'Matikan suara'}
            </Button>
            <Button variant="primary" onClick={() => setMenuOpen(false)}>Kembali memerintah</Button>
          </div>
        </div>
      </Modal>

      <Modal open={resetOpen} title="Mulai dinasti baru?" onClose={() => setResetOpen(false)}>
        <div className="kerajaan-reset">
          <p>Kronik Wangsa Cendana saat ini, termasuk tahun {formatNumber(state.year)} dan {formatNumber(state.log.length)} catatan, akan dihapus.</p>
          <div className="kerajaan-menu-actions">
            <Button variant="secondary" onClick={() => setResetOpen(false)}>Batal</Button>
            <Button variant="primary" onClick={restart}>Ya, mulai dinasti baru</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
