// Satu ruang pameran: teks kuratorial, contoh interaktif berlabel Contoh, pelajaran, dan kuis.
import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { formatNumber } from '../../engine/format';
import { ExhibitExample } from './Examples';
import { TOTAL_ROOMS, wingAt } from './exhibits';
import type { DemoNote, Exhibit } from './types';

interface ExhibitViewProps {
  exhibit: Exhibit;
  index: number;
  answered: boolean;
  wasCorrect: boolean;
  picked: number;
  onAnswer: (pick: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onDemoNote: DemoNote;
}

const KEYS = ['A', 'B', 'C'] as const;

function Quiz({ exhibit, answered, wasCorrect, picked, onAnswer }: { exhibit: Exhibit; answered: boolean; wasCorrect: boolean; picked: number; onAnswer: (pick: number) => void }) {
  const { quiz } = exhibit;
  return (
    <section className="mg-quiz" aria-labelledby={`${exhibit.id}-quiz`}>
      <p className="mg-kicker">Kuis ruang</p>
      <p className="mg-quiz-q" id={`${exhibit.id}-quiz`}>{quiz.question}</p>
      <div className="mg-options" role="group" aria-label="Pilihan jawaban">
        {quiz.options.map((option, i) => {
          const isPicked = answered && picked === i;
          const isAnswer = answered && quiz.answer === i;
          const state = isAnswer ? 'is-correct' : isPicked ? 'is-wrong' : answered ? 'is-dim' : '';
          const mark = isAnswer ? ' (jawaban benar)' : isPicked ? ' (pilihanmu, kurang tepat)' : '';
          return (
            <button
              key={option}
              type="button"
              className={`mg-option ${state}`.trim()}
              onClick={() => onAnswer(i)}
              disabled={answered}
              aria-label={`${KEYS[i]}. ${option}${mark}`}
            >
              <span className="mg-option-key" aria-hidden="true">{KEYS[i]}</span>
              <span>{option}</span>
            </button>
          );
        })}
      </div>
      {answered ? (
        <p className="mg-feedback" role="status">
          <strong>{wasCorrect ? 'Benar. ' : 'Belum tepat. '}</strong>
          {quiz.why}
          {wasCorrect ? null : <span> Jawaban yang tepat: {quiz.options[quiz.answer]}.</span>}
        </p>
      ) : (
        <p className="mg-caption">Pilih satu jawaban. Jawaban dicatat sekali, lalu kamu bisa lanjut ke ruang berikutnya.</p>
      )}
    </section>
  );
}

export function ExhibitView(props: ExhibitViewProps) {
  const { exhibit, index, answered, wasCorrect, picked, onAnswer, onPrev, onNext, onDemoNote } = props;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isLast = index >= TOTAL_ROOMS - 1;

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [index]);

  return (
    <section className="mg-room" aria-labelledby="mg-room-name" key={exhibit.id}>
      <p className="mg-kicker">
        {wingAt(index)} · Ruang {formatNumber(index + 1)} dari {formatNumber(TOTAL_ROOMS)}
      </p>

      <div>
        <h2 className="mg-room-name" id="mg-room-name" ref={headingRef} tabIndex={-1}>{exhibit.name}</h2>
        <p className="mg-desc">{exhibit.description}</p>
      </div>

      <div className="mg-exhibit">
        <div className="mg-exhibit-head">
          <span className="mg-badge">Contoh</span>
          <span className="mg-exhibit-note">Simulasi edukatif, bukan layanan sungguhan</span>
        </div>
        <p className="mg-textver">{exhibit.exampleLabel}</p>
        <div className="mg-stage">
          <ExhibitExample id={exhibit.id} onNote={onDemoNote} />
        </div>
      </div>

      <div className="mg-lesson">
        <p className="mg-lesson-label">Pelajaran</p>
        <p className="mg-lesson-text">{exhibit.lesson}</p>
      </div>

      <Quiz exhibit={exhibit} answered={answered} wasCorrect={wasCorrect} picked={picked} onAnswer={onAnswer} />

      <div className="mg-room-nav">
        <button type="button" className="mg-btn" onClick={onPrev} disabled={index === 0} aria-keyshortcuts="ArrowLeft P">
          <ArrowLeft size={18} aria-hidden="true" />
          Ruang sebelumnya
        </button>
        <div className="mg-actions">
          <button type="button" className="mg-btn mg-btn-primary" onClick={onNext} aria-keyshortcuts="ArrowRight N">
            {isLast ? 'Selesaikan kunjungan' : 'Ruang berikutnya'}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="mg-keys" aria-label="Tombol pintas">
        <span><kbd className="mg-kbd">Panah kanan</kbd> atau <kbd className="mg-kbd">N</kbd> ruang berikut</span>
        <span><kbd className="mg-kbd">Panah kiri</kbd> atau <kbd className="mg-kbd">P</kbd> ruang sebelumnya</span>
        <span><kbd className="mg-kbd">Esc</kbd> daftar ruang</span>
        <span><kbd className="mg-kbd">A</kbd> <kbd className="mg-kbd">B</kbd> <kbd className="mg-kbd">C</kbd> jawab kuis</span>
      </p>
    </section>
  );
}
