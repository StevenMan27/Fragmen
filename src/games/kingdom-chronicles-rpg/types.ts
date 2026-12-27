// Bentuk data Kerajaan: satu dinasti, dua musim per tahun, satu kronik.
export type Season = 'semi' | 'dingin';
export type Phase = 'keputusan' | 'hasil' | 'selesai';
export type Tone = 'baik' | 'buruk' | 'netral';
export type Focus = 'kas' | 'rakyat' | 'pangan' | 'pasukan' | 'iman' | 'umum';
export type EndingKind = 'jaya' | 'stabil' | 'rapuh' | 'rakyat' | 'bangkrut' | 'takhta';

export interface StatEffect {
  kas?: number;
  rakyat?: number;
  pangan?: number;
  pasukan?: number;
  iman?: number;
  utang?: number;
}

export interface EventOption {
  label: string;
  outcome: string;
  effect: StatEffect;
  cost: number;
}

export interface GameEvent {
  id: string;
  kind: 'umum' | 'krisis' | 'warisan';
  focus: Focus;
  title: string;
  body: string;
  options: readonly EventOption[];
}

export interface Monarch {
  name: string;
  age: number;
  reign: number;
}

export interface Heir {
  name: string;
  age: number;
  trait: string;
}

export interface LogEntry {
  id: number;
  year: number;
  season: Season;
  text: string;
  tone: Tone;
}

export interface Outcome {
  label: string;
  text: string;
  effect: StatEffect;
}

export interface GameState {
  house: string;
  year: number;
  season: Season;
  phase: Phase;
  kas: number;
  rakyat: number;
  pangan: number;
  pasukan: number;
  iman: number;
  utang: number;
  pajak: number;
  monarch: Monarch;
  heir: Heir | null;
  eventId: string;
  recent: string[];
  notes: string[];
  log: LogEntry[];
  decisions: number;
  nextId: number;
  outcome: Outcome | null;
  ending: EndingKind | null;
  endingText: string;
}
