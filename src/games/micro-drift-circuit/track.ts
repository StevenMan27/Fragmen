// Sirkuit Drift: tiga lintasan tertutup di dunia 1000 x 600, checkpoint berurutan, dan jalur SVG halus.
import type { Point, TrackId } from './types';

export const WORLD_W = 1000;
export const WORLD_H = 600;
export const CP_PAD = 12;

export interface TrackDef {
  id: TrackId;
  name: string;
  blurb: string;
  halfWidth: number;
  points: readonly Point[];
  path: string;
}

function pt(x: number, y: number): Point {
  return { x, y };
}

function fmt(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

// Jalur halus Catmull-Rom tertutup yang melewati semua titik checkpoint.
function smoothPath(points: readonly Point[]): string {
  const n = points.length;
  const at = (index: number): Point => points[((index % n) + n) % n] ?? pt(0, 0);
  const first = at(0);
  const parts: string[] = [`M ${fmt(first.x)} ${fmt(first.y)}`];
  for (let i = 0; i < n; i += 1) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    parts.push(`C ${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(p2.x)} ${fmt(p2.y)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

// Oval: dua lintasan lurus panjang dengan tikungan lebar, titik start di sisi bawah menuju kanan.
const OVAL_POINTS: readonly Point[] = [
  pt(250, 450), pt(380, 450), pt(510, 450), pt(640, 450), pt(750, 450),
  pt(856, 406), pt(900, 300), pt(856, 194), pt(750, 150),
  pt(620, 150), pt(490, 150), pt(360, 150), pt(250, 150),
  pt(144, 194), pt(100, 300), pt(144, 406),
];

// S: lintasan atas turun lewat tikungan S ke lintasan tengah, lalu kembali lewat sisi bawah.
const SNAKE_POINTS: readonly Point[] = [
  pt(130, 370), pt(130, 280), pt(133, 200), pt(150, 142), pt(195, 110), pt(265, 100),
  pt(360, 100), pt(450, 104), pt(512, 126), pt(556, 166), pt(600, 215), pt(655, 240),
  pt(740, 248), pt(805, 268), pt(848, 318), pt(862, 385), pt(845, 442), pt(798, 476),
  pt(720, 490), pt(610, 490), pt(490, 490), pt(370, 490), pt(262, 488), pt(192, 468),
  pt(152, 425),
];

// Labirin: jepit rambut di tengah bawah, chicane di atas, dan tikungan rapat di kiri bawah.
const MAZE_POINTS: readonly Point[] = [
  pt(230, 490), pt(330, 490), pt(420, 487), pt(458, 468), pt(470, 425), pt(472, 365),
  pt(478, 318), pt(505, 292), pt(545, 292), pt(572, 318), pt(578, 365), pt(582, 425),
  pt(600, 466), pt(640, 486), pt(715, 490), pt(795, 482), pt(840, 452), pt(862, 400),
  pt(866, 330), pt(858, 250), pt(836, 180), pt(786, 130), pt(710, 108), pt(630, 104),
  pt(565, 104), pt(535, 112), pt(510, 140), pt(470, 152), pt(435, 138), pt(415, 110),
  pt(390, 102), pt(330, 100), pt(245, 104), pt(180, 130), pt(140, 180), pt(128, 250),
  pt(130, 330), pt(140, 400), pt(165, 455), pt(200, 483),
];

const OVAL_TRACK: TrackDef = {
  id: 'oval',
  name: 'Oval',
  blurb: 'Dua lintasan lurus dan tikungan lebar. Enak untuk pemanasan dan mengejar waktu.',
  halfWidth: 44,
  points: OVAL_POINTS,
  path: smoothPath(OVAL_POINTS),
};

const SNAKE_TRACK: TrackDef = {
  id: 'snake',
  name: 'S',
  blurb: 'Turun lewat tikungan S ke lintasan tengah, lalu memutar lebar di sisi bawah.',
  halfWidth: 40,
  points: SNAKE_POINTS,
  path: smoothPath(SNAKE_POINTS),
};

const MAZE_TRACK: TrackDef = {
  id: 'maze',
  name: 'Labirin',
  blurb: 'Jepit rambut sempit, chicane, dan tikungan rapat. Rem sebelum masuk, gas saat keluar.',
  halfWidth: 34,
  points: MAZE_POINTS,
  path: smoothPath(MAZE_POINTS),
};

export const TRACKS: readonly TrackDef[] = [OVAL_TRACK, SNAKE_TRACK, MAZE_TRACK];

export function isTrackId(value: unknown): value is TrackId {
  return value === 'oval' || value === 'snake' || value === 'maze';
}

export function getTrack(id: TrackId): TrackDef {
  if (id === 'snake') return SNAKE_TRACK;
  if (id === 'maze') return MAZE_TRACK;
  return OVAL_TRACK;
}
