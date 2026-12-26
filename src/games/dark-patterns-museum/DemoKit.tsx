// Komponen dasar contoh interaktif Museum Gelap. Semua adalah simulasi edukatif berlabel Contoh.
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { DemoNote } from './types';

export const rupiah = (value: number) => `Rp${value.toLocaleString('id-ID')}`;
export const clock = (total: number) => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

interface BtnProps { children: ReactNode; onClick: () => void; big?: boolean | undefined; link?: boolean | undefined }

export function Btn({ children, onClick, big = false, link = false }: BtnProps) {
  return <button type="button" className={link ? 'mg-linklike' : big ? 'mg-fbtn mg-big' : 'mg-fbtn'} onClick={onClick}>{children}</button>;
}

export function Note({ text }: { text: string }) {
  return <p className="mg-note" role="status">{text || 'Tekan elemen di atas untuk mencoba contoh ini.'}</p>;
}

// Pesan versi teks ditampilkan di layar sekaligus dikirim ke live region lewat onNote.
export function useDemo(onNote: DemoNote) {
  const [msg, setMsg] = useState('');
  const say = useCallback((text: string) => {
    setMsg(text);
    if (text) onNote(text);
  }, [onNote]);
  return { msg, say };
}

function useCount(seconds: number) {
  const [left, setLeft] = useState(seconds);
  const [round, setRound] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setLeft((v) => (v <= 1 ? seconds : v - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [seconds, round]);
  return { left, restart: () => { setLeft(seconds); setRound((r) => r + 1); } };
}

/* ---------- Dialog jebakan: tombol besar vs tautan kecil ---------- */

export interface TrapConfig {
  ad?: string;
  title: string;
  big: string;
  alt: string;
  bigMsg: string;
  altMsg: string;
  after?: string;
}

export function TrapDemo({ config, onNote }: { config: TrapConfig; onNote: DemoNote }) {
  const [state, setState] = useState<'idle' | 'big' | 'alt' | 'after'>('idle');
  const { msg, say } = useDemo(onNote);
  return (
    <div className="mg-demo">
      {config.ad ? <p className="mg-ad mg-blink">{config.ad}</p> : null}
      <div className="mg-dialog" role="group" aria-label={`Contoh dialog: ${config.title}`}>
        <p className="mg-dialog-title">{config.title}</p>
        {state === 'after' ? <p className="mg-banner">{config.after}</p> : (
          <div className="mg-dialog-row">
            <Btn big onClick={() => { setState('big'); say(config.bigMsg); }}>{config.big}</Btn>
            <Btn link onClick={() => { setState(config.after ? 'after' : 'alt'); say(config.altMsg); }}>{config.alt}</Btn>
          </div>
        )}
      </div>
      <Note text={msg} />
      {state === 'after' ? <div><Btn onClick={() => setState('idle')}>Ulangi contoh</Btn></div> : null}
    </div>
  );
}

/* ---------- Penghitung: hitung mundur palsu, tenggat, harga coret ---------- */

export interface CounterConfig {
  seconds: number;
  tag?: string;
  strike?: string;
  price?: string;
  caption: (time: string) => string;
  buy?: { label: string; msg: string };
  again: { label: string; msg: (round: number) => string };
}

export function CounterDemo({ config, onNote }: { config: CounterConfig; onNote: DemoNote }) {
  const { left, restart } = useCount(config.seconds);
  const [round, setRound] = useState(0);
  const { msg, say } = useDemo(onNote);
  const time = clock(left);
  const buy = config.buy;
  return (
    <div className="mg-demo">
      <div className="mg-offer mg-blink" key={round}>
        {config.tag ? <p className="mg-offer-tag">{config.tag}</p> : null}
        {config.strike ? <p className="mg-caption">Harga normal <s>{config.strike}</s></p> : null}
        {config.price
          ? <p className="mg-price">{config.price}</p>
          : <p className="mg-count" aria-label={`Sisa waktu ${left} detik`}>{time}</p>}
        <p className="mg-caption">{config.caption(time)}</p>
      </div>
      <div className="mg-row">
        {buy ? <Btn big onClick={() => say(buy.msg)}>{buy.label}</Btn> : null}
        <Btn big={!buy} onClick={() => { restart(); setRound((r) => r + 1); say(config.again.msg(round)); }}>{config.again.label}</Btn>
      </div>
      <Note text={msg} />
    </div>
  );
}

/* ---------- Formulir: centang bawaan, langganan, grup dipaksa ---------- */

export interface CheckConfig {
  intro: string;
  prefix?: string;
  fields: readonly { label: string; initial: boolean }[];
  submit: string;
  msg: (on: readonly boolean[]) => string;
}

export function CheckDemo({ config, onNote }: { config: CheckConfig; onNote: DemoNote }) {
  const [on, setOn] = useState<readonly boolean[]>(() => config.fields.map((field) => field.initial));
  const { msg, say } = useDemo(onNote);
  return (
    <div className="mg-demo">
      <div className="mg-form" role="group" aria-label={`Contoh formulir: ${config.intro}`}>
        <p className="mg-dialog-title">{config.intro}</p>
        {config.prefix ? <p className="mg-input" aria-label="Isian contoh">{config.prefix}</p> : null}
        {config.fields.map((field, index) => (
          <label key={field.label} className="mg-check">
            <input type="checkbox" checked={on[index] ?? false} onChange={() => setOn(on.map((v, i) => (i === index ? !v : v)))} />
            <span>{field.label}</span>
          </label>
        ))}
        <Btn big onClick={() => say(config.msg(on))}>{config.submit}</Btn>
      </div>
      <Note text={msg} />
    </div>
  );
}

/* ---------- Skrip bertahap: cookie berlapis, tawaran bertingkat, persetujuan, hapus akun ---------- */

export interface ScriptAction { label: string; to: number; msgs: string; big?: boolean; link?: boolean }
export interface ScriptStep { tag?: string; text: string; actions?: readonly ScriptAction[] }
export interface ScriptConfig {
  steps: readonly ScriptStep[];
  autoBack?: { from: number; ms: number; msg: string };
}

export function ScriptDemo({ config, onNote }: { config: ScriptConfig; onNote: DemoNote }) {
  const [step, setStep] = useState(0);
  const { msg, say } = useDemo(onNote);
  const back = config.autoBack;
  useEffect(() => {
    if (!back || step !== back.from) return;
    const timer = window.setTimeout(() => { setStep(0); say(back.msg); }, back.ms);
    return () => window.clearTimeout(timer);
  }, [step, back, say]);
  const current = config.steps[step] ?? config.steps[0];
  if (!current) return null;
  return (
    <div className="mg-demo">
      <div className="mg-banner">
        {current.tag ? <p className="mg-offer-tag">{current.tag}</p> : null}
        <p>{current.text}</p>
        {current.actions ? (
          <div className="mg-dialog-row">
            {current.actions.map((action) => (
              <Btn key={action.label} big={action.big} link={action.link} onClick={() => { setStep(action.to); say(action.msgs); }}>{action.label}</Btn>
            ))}
          </div>
        ) : null}
      </div>
      <Note text={msg} />
    </div>
  );
}
