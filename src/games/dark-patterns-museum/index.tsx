// Museum Gelap: galeri 18 ruang pola desain manipulatif. Mengatur state, simpan, input, suara, dan lampu sorot.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ArrowRight, Grid2X2, RotateCcw } from 'lucide-react';
import { useApp } from '../../app/providers/AppProvider';
import { formatNumber, formatPercent } from '../../engine/format';
import { useSound } from '../../engine/sound';
import { ExhibitView } from './ExhibitView';
import { EXHIBITS, TOTAL_ROOMS, exhibitAt } from './exhibits';
import { doneMark, loadMuseum, museumReducer, museumStats, roomCountLabel, saveMuseum, wingGroups } from './museum';
import './museum.css';

const WINGS = wingGroups();
const ANSWER_KEYS: Readonly<Record<string, number>> = { a: 0, b: 1, c: 2, '1': 0, '2': 1, '3': 2 };
const SWIPE_MIN = 48;

export default function DarkPatternsMuseum() {
  const { reducedMotion } = useApp();
  const sound = useSound();
  const [state, dispatch] = useReducer(museumReducer, undefined, loadMuseum);
  const [announce, setAnnounce] = useState('Selamat datang di Museum Gelap.');
  const [lit, setLit] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const toneRef = useRef(sound.tone);
  const noiseRef = useRef(sound.noise);
  const seqRef = useRef(sound.sequence);
  useEffect(() => {
    toneRef.current = sound.tone;
    noiseRef.current = sound.noise;
    seqRef.current = sound.sequence;
  }, [sound.tone, sound.noise, sound.sequence]);

  useEffect(() => {
    saveMuseum(state);
  }, [state]);

  const stepSound = useCallback(() => {
    noiseRef.current({ duration: 0.2, gain: 0.05, filterFreq: 420 });
    toneRef.current({ freq: 96, duration: 0.12, type: 'sine', gain: 0.05 });
  }, []);

  const openRoom = useCallback((index: number) => {
    const safe = Math.min(Math.max(index, 0), TOTAL_ROOMS - 1);
    dispatch({ type: 'open', index: safe });
    setAnnounce(roomCountLabel(safe));
    stepSound();
  }, [stepSound]);

  const goNext = useCallback(() => {
    if (state.index >= TOTAL_ROOMS - 1) {
      dispatch({ type: 'done' });
      setAnnounce('Kunjungan selesai. Semua ruang telah dijelajahi.');
      seqRef.current([261.63, 329.63, 392, 523.25], { duration: 0.6, type: 'triangle', gain: 0.07, gap: 0.08 });
      return;
    }
    dispatch({ type: 'next' });
    setAnnounce(roomCountLabel(state.index + 1));
    stepSound();
  }, [state.index, stepSound]);

  const goPrev = useCallback(() => {
    if (state.index <= 0) return;
    dispatch({ type: 'prev' });
    setAnnounce(roomCountLabel(state.index - 1));
    stepSound();
  }, [state.index, stepSound]);

  const toGallery = useCallback(() => {
    dispatch({ type: 'gallery' });
    setAnnounce('Daftar ruang pameran dibuka.');
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: 'reset' });
    setAnnounce('Kunjungan dimulai ulang dari ruang pertama.');
  }, []);

  const answer = useCallback((id: string, pick: number, correct: boolean) => {
    dispatch({ type: 'answer', id, pick, correct });
    setAnnounce(correct ? 'Jawaban benar.' : 'Jawaban belum tepat.');
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.closest('input') || target.closest('textarea') || target.closest('dialog'))) return;
      const key = event.key.toLowerCase();
      if (event.key === 'Escape') {
        if (state.view !== 'gallery') {
          event.preventDefault();
          toGallery();
        }
        return;
      }
      if (state.view !== 'room') return;
      const exhibit = exhibitAt(state.index);
      const pick = ANSWER_KEYS[key];
      if (event.key === 'ArrowRight' || key === 'n') {
        event.preventDefault();
        goNext();
      } else if (event.key === 'ArrowLeft' || key === 'p') {
        event.preventDefault();
        goPrev();
      } else if (pick !== undefined && state.quizAnswer[exhibit.id] === undefined) {
        event.preventDefault();
        answer(exhibit.id, pick, pick === exhibit.quiz.answer);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, goNext, goPrev, state.index, state.quizAnswer, state.view, toGallery]);

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || event.pointerType === 'touch') return;
    const root = rootRef.current;
    const spot = spotRef.current;
    if (!root || !spot) return;
    const rect = root.getBoundingClientRect();
    spot.style.transform = `translate3d(${Math.round(event.clientX - rect.left)}px, ${Math.round(event.clientY - rect.top)}px, 0)`;
    setLit(true);
  }, [reducedMotion]);

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch' || state.view !== 'room') return;
    swipeRef.current = { x: event.clientX, y: event.clientY };
  }, [state.view]);

  const onPointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start || event.pointerType !== 'touch') return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (dx < 0) goNext();
    else goPrev();
  }, [goNext, goPrev]);

  const stats = useMemo(() => museumStats(state), [state]);
  const exhibit = exhibitAt(state.index);
  const answered = state.quizAnswer[exhibit.id] !== undefined;
  const percent = stats.answered > 0 ? stats.correct / stats.answered : 0;
  const onDemoNote = useCallback((message: string) => setAnnounce(message), []);

  return (
    <div
      ref={rootRef}
      className={`mg-root${lit && !reducedMotion ? ' is-lit' : ''}`}
      data-cat="refleksi"
      aria-label="Museum Gelap, galeri 18 pola desain manipulatif"
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { swipeRef.current = null; }}
    >
      <div ref={spotRef} className="mg-spot" aria-hidden="true" />
      <p className="sr-only" aria-live="polite" aria-atomic="true">{announce}</p>

      <div className="mg-layer">
        {state.view === 'gallery' ? (
          <>
            <header className="mg-hero">
              <p className="mg-kicker">Museum Gelap · Koleksi tetap</p>
              <h2 className="mg-title">Delapan belas ruang, delapan belas trik.</h2>
              <p className="mg-lede">
                Setiap ruang memamerkan satu pola desain yang diam-diam merugikan pengunjung. Baca penjelasannya, coba contoh
                interaktifnya, lalu jawab satu kuis singkat. Semua contoh adalah simulasi edukatif berlabel Contoh.
              </p>
              <div className="mg-stats" aria-label="Kemajuan kunjungan">
                <div className="mg-stat"><span className="mg-stat-value num">{formatNumber(stats.visited)} / {formatNumber(TOTAL_ROOMS)}</span><span className="mg-stat-label">Ruang dikunjungi</span></div>
                <div className="mg-stat"><span className="mg-stat-value num">{formatNumber(stats.correct)} / {formatNumber(stats.answered)}</span><span className="mg-stat-label">Kuis benar</span></div>
                <div className="mg-stat"><span className="mg-stat-value num">{formatPercent(percent)}</span><span className="mg-stat-label">Ketepatan</span></div>
              </div>
              <div className="mg-bar" role="img" aria-label={`Kemajuan ${stats.visited} dari ${TOTAL_ROOMS} ruang`}>
                <span className="mg-bar-fill" style={{ width: `${Math.round((stats.visited / TOTAL_ROOMS) * 100)}%` }} />
              </div>
              <div className="mg-actions">
                <button type="button" className="mg-btn mg-btn-primary" onClick={() => openRoom(state.visited.length >= TOTAL_ROOMS ? 0 : state.index)}>
                  {state.visited.length === 0 ? 'Mulai dari ruang 1' : 'Lanjutkan kunjungan'}
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                {stats.answered > 0 ? <button type="button" className="mg-btn" onClick={() => dispatch({ type: 'done' })}>Lihat ringkasan</button> : null}
                {stats.visited > 0 ? (
                  <button type="button" className="mg-btn mg-btn-ghost" onClick={reset}>
                    <RotateCcw size={18} aria-hidden="true" />
                    Kunjungi ulang
                  </button>
                ) : null}
              </div>
            </header>

            {WINGS.map((wing) => (
              <section key={wing.name} className="mg-wing" aria-label={`${wing.name}, ${wing.rooms.length} ruang`}>
                <h3 className="mg-wing-title">{wing.name}</h3>
                <div className="mg-wall">
                  {wing.rooms.map((index) => {
                    const room = EXHIBITS[index];
                    if (!room) return null;
                    const visited = state.visited.includes(room.id);
                    const answerState = state.quizAnswer[room.id];
                    const isCurrent = state.index === index && visited;
                    const status = answerState === true ? 'Sudah dikunjungi, kuis benar' : answerState === false ? 'Sudah dikunjungi, kuis belum tepat' : visited ? 'Sudah dikunjungi' : 'Belum dikunjungi';
                    return (
                      <button
                        key={room.id}
                        type="button"
                        className={`mg-frame${visited ? ' is-visited' : ''}${isCurrent ? ' is-current' : ''}`}
                        onClick={() => openRoom(index)}
                        aria-label={`Ruang ${index + 1}: ${room.name}. ${status}.`}
                      >
                        <span className="mg-frame-no">Ruang {String(index + 1).padStart(2, '0')}</span>
                        <span className="mg-frame-name">{room.name}</span>
                        <span className="mg-frame-state">{visited ? 'Sudah dikunjungi' : 'Belum dikunjungi'}{answerState === true ? ' · benar' : answerState === false ? ' · belum' : ''}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </>
        ) : null}

        {state.view === 'room' ? (
          <>
            <div className="mg-room-top">
              <button type="button" className="mg-btn mg-btn-ghost" onClick={toGallery} aria-keyshortcuts="Escape">
                <Grid2X2 size={18} aria-hidden="true" />
                Daftar ruang
              </button>
              <span className="mg-caption">Kemajuan {formatNumber(stats.visited)} dari {formatNumber(TOTAL_ROOMS)} ruang</span>
            </div>
            <ExhibitView
              exhibit={exhibit}
              index={state.index}
              answered={answered}
              wasCorrect={state.quizAnswer[exhibit.id] === true}
              picked={state.picks[exhibit.id] ?? -1}
              onAnswer={(pick) => { if (!answered) answer(exhibit.id, pick, pick === exhibit.quiz.answer); }}
              onPrev={goPrev}
              onNext={goNext}
              onDemoNote={onDemoNote}
            />
          </>
        ) : null}

        {state.view === 'done' ? (
          <section className="mg-done" aria-labelledby="mg-done-title">
            <p className="mg-kicker">Kunjungan selesai</p>
            <h2 className="mg-title" id="mg-done-title">Kamu sudah mengenali delapan belas trik.</h2>
            <p className="mg-lede">
              Ketepatan kuis {formatPercent(percent)} dari {formatNumber(stats.answered)} jawaban. Bekal utamanya bukan hafalan nama,
              melainkan kebiasaan bertanya: siapa yang diuntungkan oleh desain ini?
            </p>
            <dl className="mg-stats">
              <div className="mg-stat"><dt className="mg-stat-label">Ruang dikunjungi</dt><dd className="mg-stat-value num">{formatNumber(stats.visited)} / {formatNumber(TOTAL_ROOMS)}</dd></div>
              <div className="mg-stat"><dt className="mg-stat-label">Kuis benar</dt><dd className="mg-stat-value num">{formatNumber(stats.correct)}</dd></div>
              <div className="mg-stat"><dt className="mg-stat-label">Kuis dijawab</dt><dd className="mg-stat-value num">{formatNumber(stats.answered)}</dd></div>
            </dl>
            <ul className="mg-done-list" aria-label="Ringkasan tiap ruang">
              {EXHIBITS.map((room, index) => {
                const mark = doneMark(state.quizAnswer[room.id]);
                return (
                  <li key={room.id} className="mg-done-item">
                    <span>{formatNumber(index + 1)}. {room.name}</span>
                    <span className={mark === 'Belum tepat' ? 'mg-done-mark is-miss' : 'mg-done-mark'}>{mark}</span>
                  </li>
                );
              })}
            </ul>
            <div className="mg-actions">
              <button type="button" className="mg-btn mg-btn-primary" onClick={toGallery}>
                <Grid2X2 size={18} aria-hidden="true" />
                Tinjau daftar ruang
              </button>
              <button type="button" className="mg-btn" onClick={reset}>
                <RotateCcw size={18} aria-hidden="true" />
                Kunjungi ulang
              </button>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
