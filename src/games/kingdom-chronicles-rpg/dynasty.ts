// Mesin Kerajaan: ekonomi tahunan, keputusan, warisan, dan ending.
import { hashString, pick, seededRandom } from '../../engine/random';
import type { Rng } from '../../engine/random';
import { clampInt } from '../../engine/save';
import { CRISIS, EVENTS, eventById } from './events';
import { ENDING_TEXT, endingTone, gradeReign } from './save';
import type { EndingKind, GameEvent, GameState, LogEntry, Season, StatEffect, Tone } from './types';

export const TARGET_YEARS = 100;
export const DEBT_LIMIT = 240;
export const TAX_LEVELS: readonly number[] = [20, 30, 40];
export const DEBT_RATE = 0.08;
export const MAX_LOG = 80;
export const SEASONS: readonly Season[] = ['semi', 'dingin'];

const HOUSE = 'Wangsa Cendana';
const MAX_RECENT = 26;
const HEIR_NAMES = ['Ananta', 'Ratna', 'Surya', 'Kencana', 'Wijaya', 'Puspa', 'Airlangga', 'Laras', 'Banyu', 'Dewi'];
const CROWN = ['Raja', 'Ratu'];

interface TraitDef {
  name: string;
  bonus: StatEffect;
}

const TRAITS: readonly TraitDef[] = [
  { name: 'bijaksana', bonus: { iman: 6, rakyat: 4 } },
  { name: 'pemberani', bonus: { pasukan: 7 } },
  { name: 'adil', bonus: { rakyat: 7 } },
  { name: 'cendekia', bonus: { kas: 40 } },
  { name: 'dermawan', bonus: { rakyat: 5, iman: 3 } },
  { name: 'tegas', bonus: { pasukan: 4, iman: 3 } },
];
const FALLBACK_TRAIT: TraitDef = { name: 'bijaksana', bonus: { iman: 4, rakyat: 3 } };
const FALLBACK_EVENT: GameEvent | undefined = EVENTS[0];

export function seasonOf(year: number): Season {
  return year % 2 === 1 ? 'semi' : 'dingin';
}

function traitDef(name: string): TraitDef {
  return TRAITS.find((trait) => trait.name === name) ?? FALLBACK_TRAIT;
}

function capRecent(list: readonly string[]): string[] {
  return list.slice(-MAX_RECENT);
}

function pushLog(log: readonly LogEntry[], entry: LogEntry): LogEntry[] {
  return [...log, entry].slice(-MAX_LOG);
}

function withLog(state: GameState, text: string, tone: Tone): GameState {
  const entry: LogEntry = { id: state.nextId, year: state.year, season: state.season, text, tone };
  return { ...state, log: pushLog(state.log, entry), nextId: state.nextId + 1 };
}

export function rngFor(state: GameState, salt: string): Rng {
  return seededRandom(hashString(`${state.house}:${state.year}:${state.season}:${state.decisions}:${salt}`));
}

function toneOf(effect: StatEffect): Tone {
  const score =
    (effect.rakyat ?? 0) + (effect.iman ?? 0) + (effect.pasukan ?? 0) +
    (effect.pangan ?? 0) / 2 + (effect.kas ?? 0) / 15 - (effect.utang ?? 0) / 10;
  if (score > 3) return 'baik';
  if (score < -3) return 'buruk';
  return 'netral';
}

export function applyEffect(state: GameState, effect: StatEffect, cost = 0): GameState {
  return {
    ...state,
    kas: clampInt(state.kas + (effect.kas ?? 0) - cost, 0, 99999, state.kas),
    rakyat: clampInt(state.rakyat + (effect.rakyat ?? 0), 0, 100, state.rakyat),
    pangan: clampInt(state.pangan + (effect.pangan ?? 0), 0, 150, state.pangan),
    pasukan: clampInt(state.pasukan + (effect.pasukan ?? 0), 0, 100, state.pasukan),
    iman: clampInt(state.iman + (effect.iman ?? 0), 0, 100, state.iman),
    utang: clampInt(state.utang + (effect.utang ?? 0), 0, 99999, state.utang),
  };
}

interface Draw {
  eventId: string;
  recent: string[];
}

export function drawEvent(state: GameState, rng: Rng): Draw | null {
  const broke = state.kas <= 25;
  if (broke) {
    const crisis = CRISIS.find((event) => !state.recent.includes(event.id)) ?? CRISIS[0];
    if (crisis) return { eventId: crisis.id, recent: capRecent([...state.recent, crisis.id]) };
  }
  const heirReady = state.heir !== null && state.heir.age >= 8;
  const eligible = EVENTS.filter((event) => event.kind !== 'krisis' && (event.kind !== 'warisan' || heirReady));
  const fresh = eligible.filter((event) => !state.recent.includes(event.id));
  const pool = fresh.length > 0 ? fresh : eligible;
  const chosen = pick(rng, pool) ?? FALLBACK_EVENT;
  if (!chosen) return null;
  return {
    eventId: chosen.id,
    recent: fresh.length > 0 ? capRecent([...state.recent, chosen.id]) : [chosen.id],
  };
}

export function freshGame(): GameState {
  const base: GameState = {
    house: HOUSE,
    year: 1,
    season: 'semi',
    phase: 'keputusan',
    kas: 120,
    rakyat: 68,
    pangan: 60,
    pasukan: 42,
    iman: 58,
    utang: 0,
    pajak: 30,
    monarch: { name: 'Raja Baskara', age: 34, reign: 1 },
    heir: { name: 'Ananta', age: 8, trait: 'bijaksana' },
    eventId: '',
    recent: [],
    notes: ['Tahun pertama pemerintahan. Kas kerajaan 120 koin dan rakyat menanti titah raja.'],
    log: [],
    decisions: 0,
    nextId: 1,
    outcome: null,
    ending: null,
    endingText: '',
  };
  const drawn = drawEvent(base, seededRandom(hashString(`${HOUSE}:awal`)));
  return drawn ? { ...base, ...drawn } : base;
}

export function chooseOption(state: GameState, index: number): GameState {
  if (state.phase !== 'keputusan') return state;
  const event = eventById(state.eventId);
  const option = event?.options[index];
  if (!event || !option) return state;
  const after = applyEffect(state, option.effect, option.cost);
  const effect: StatEffect = {
    kas: after.kas - state.kas,
    rakyat: after.rakyat - state.rakyat,
    pangan: after.pangan - state.pangan,
    pasukan: after.pasukan - state.pasukan,
    iman: after.iman - state.iman,
    utang: after.utang - state.utang,
  };
  const entry: LogEntry = {
    id: state.nextId,
    year: state.year,
    season: state.season,
    text: `${option.label}: ${option.outcome}`,
    tone: toneOf(effect),
  };
  const next: GameState = {
    ...after,
    phase: 'hasil',
    decisions: state.decisions + 1,
    nextId: state.nextId + 1,
    outcome: { label: option.label, text: option.outcome, effect },
    log: pushLog(state.log, entry),
  };
  if (next.rakyat <= 0) return endGame(next, 'rakyat');
  if (next.utang >= DEBT_LIMIT) return endGame(next, 'bangkrut');
  return next;
}

export function setPajak(state: GameState, level: number): GameState {
  if (state.phase === 'selesai') return state;
  const pajak = TAX_LEVELS.includes(level) ? level : 30;
  if (pajak === state.pajak) return state;
  return { ...state, pajak };
}

export function endGame(state: GameState, ending: EndingKind): GameState {
  const text = ENDING_TEXT[ending];
  return { ...withLog(state, text, endingTone(ending)), phase: 'selesai', ending, endingText: text };
}

export function runEconomy(state: GameState): { next: GameState; notes: string[] } {
  const notes: string[] = [];
  const factor = state.pajak <= 20 ? 0.7 : state.pajak >= 40 ? 1.35 : 1;
  const income = Math.round((10 + state.rakyat * 0.38) * factor);
  const upkeep = Math.round(8 + state.pasukan * 0.36);
  const interest = state.utang > 0 ? Math.max(1, Math.round(state.utang * DEBT_RATE)) : 0;
  const pay = state.utang > 0 ? Math.min(state.utang, Math.max(1, Math.round(income * 0.2))) : 0;
  const semi = state.season === 'semi';
  const harvest = Math.round((semi ? 12 : 4) + state.rakyat * (semi ? 0.14 : 0.06));
  const eat = Math.round(6 + state.rakyat * 0.13 + state.pasukan * 0.035);
  let kas = state.kas + income - upkeep - interest - pay;
  let pangan = state.pangan + harvest - eat;
  let rakyat = state.rakyat - 1;
  let pasukan = state.pasukan - 1;
  let iman = state.iman - 1;
  const utang = Math.max(0, state.utang - pay);
  notes.push(`Pajak masuk ${income} kas, upah tentara ${upkeep} kas.`);
  if (state.utang > 0) notes.push(`Utang: angsuran ${pay} kas dan bunga ${interest} kas.`);
  if (kas < 0) {
    notes.push('Kas tak cukup menutup upah tahunan. Tentara kecewa.');
    pasukan -= 4;
    rakyat -= 2;
    kas = 0;
  }
  if (pangan < 0) {
    notes.push('Lumbung kosong sebelum panen berikutnya.');
    rakyat -= 8;
    iman -= 2;
    pangan = 0;
  } else if (pangan < 20) {
    notes.push('Pangan mulai menipis.');
    rakyat -= 3;
  } else if (pangan >= 80) {
    rakyat += 2;
  }
  if (state.pajak <= 20) rakyat += 1;
  else if (state.pajak >= 40) rakyat -= 3;
  if (pasukan >= 85) rakyat -= 2;
  if (pasukan < 15) {
    notes.push('Penjaga gerbang terlalu sedikit, bandit berani.');
    rakyat -= 2;
  }
  if (iman >= 70 && pangan >= 30) rakyat += 1;
  if (iman < 25) {
    notes.push('Kuil-kuil hampir kosong.');
    rakyat -= 2;
  }
  const next: GameState = {
    ...state,
    kas: clampInt(kas, 0, 99999, state.kas),
    pangan: clampInt(pangan, 0, 150, state.pangan),
    rakyat: clampInt(rakyat, 0, 100, state.rakyat),
    pasukan: clampInt(pasukan, 0, 100, state.pasukan),
    iman: clampInt(iman, 0, 100, state.iman),
    utang: clampInt(utang, 0, 99999, state.utang),
    notes,
  };
  return { next, notes };
}

export function ageRealm(state: GameState, rng: Rng, notes: string[]): { state: GameState; ending: EndingKind | null } {
  let heir = state.heir ? { ...state.heir, age: state.heir.age + 1 } : null;
  let monarch = { ...state.monarch, age: state.monarch.age + 1, reign: state.monarch.reign + 1 };
  let next = state;
  if (heir && rng() < 0.04) {
    notes.push(`Ahli waris ${heir.name} wafat mendadak. Istana berkabung.`);
    next = withLog(next, `Ahli waris ${heir.name} wafat mendadak.`, 'buruk');
    heir = null;
  }
  if (monarch.age >= 72) {
    if (!heir || heir.age < 12) return { state: { ...next, monarch, heir }, ending: 'takhta' };
    const def = traitDef(heir.trait);
    const title = pick(rng, CROWN) ?? 'Raja';
    const born = heir.name;
    notes.push(`${monarch.name} wafat di usia ${monarch.age}. ${title} ${born} naik takhta.`);
    notes.push(`Bekal sifat ${def.name} membawa berkah bagi kerajaan.`);
    next = applyEffect(withLog(next, `${monarch.name} wafat. ${title} ${born} melanjutkan dinasti.`, 'netral'), def.bonus);
    monarch = { name: `${title} ${born}`, age: heir.age, reign: 1 };
    heir = null;
  }
  if (!heir && monarch.age <= 55 && rng() < 0.45) {
    const name = pick(rng, HEIR_NAMES) ?? 'Ananda';
    const def = pick(rng, TRAITS) ?? FALLBACK_TRAIT;
    heir = { name, age: 0, trait: def.name };
    notes.push(`Seorang anak lahir di istana: ${name}, kelak mewarisi takhta.`);
  }
  return { state: { ...next, monarch, heir }, ending: null };
}

export function finishReign(state: GameState): GameState {
  return endGame({ ...state, notes: ['Seratus tahun berlalu. Kronik pemerintahan ditutup.'] }, gradeReign(state));
}

export function nextYear(state: GameState): GameState {
  if (state.phase !== 'hasil') return state;
  if (state.year >= TARGET_YEARS) return finishReign(state);
  const year = state.year + 1;
  const season = seasonOf(year);
  const econ = runEconomy(state);
  let next: GameState = { ...econ.next, year, season };
  const notes = [...econ.notes];
  if (next.rakyat <= 0) return endGame({ ...next, notes }, 'rakyat');
  if (next.utang >= DEBT_LIMIT) return endGame({ ...next, notes }, 'bangkrut');
  const aged = ageRealm(next, rngFor({ ...next, season }, 'usia'), notes);
  next = aged.state;
  if (aged.ending) return endGame({ ...next, notes }, aged.ending);
  const drawn = drawEvent(next, rngFor({ ...next, season }, 'kabar'));
  if (!drawn) return endGame({ ...next, notes }, 'takhta');
  return { ...next, ...drawn, notes, phase: 'keputusan', outcome: null };
}
