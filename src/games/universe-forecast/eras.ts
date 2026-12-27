// Dua belas era kosmik Prakiraan Semesta, dari hari ini sampai 1 kuadriliun tahun.
// Angka mengikuti literatur standar (Adams dan Laughlin 1997; Schroeder dan Smith 2008;
// Wolf dan Toon 2015; van der Marel dkk. 2012) dan dibulatkan agar mudah dibaca.
import { clampFinite, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { formatDecimal, formatNumber } from '../../engine/format';
import { MAX_YEAR, NEAR_T, NEAR_YEAR } from './types';
import type { Era, State } from './types';

export const ERAS: readonly Era[] = [
  {
    id: 'today', year: 0, chip: 'Hari ini', title: 'Hari ini di Bumi',
    forecast: 'Cerah berawan tipis, angin matahari kencang, peluang kiamat nol persen.',
    body: 'Bumi berada di puncak masa produktifnya. Matahari masih membakar hidrogen dengan tenang, lautan menutupi dua pertiga permukaan, dan lempeng benua bergerak pelan tanpa pernah berhenti. Prakiraan untuk 24 jam ke depan: tidak ada yang perlu dikhawatirkan.',
    uncertainty: 'Tidak ada ketidakpastian berarti untuk 24 jam ke depan.',
    figures: [
      { label: 'Suhu rata-rata permukaan', value: 'sekitar 15 °C' },
      { label: 'Bintang yang tampak mata', value: 'sekitar 6.000' },
      { label: 'Sisa usia Matahari', value: 'sekitar 5 miliar tahun' },
    ],
    look: { top: '#0b1026', bottom: '#1b2452', accent: '#7dd3fc', ink: '#e8eefc', sun: '#fde68a', starCount: 230, drift: 0.25, pulse: 0.4 },
    motif: 'earth',
  },
  {
    id: 'benua', year: 1e8, chip: '100 juta', title: 'Benua pindah rumah',
    forecast: 'Cerah, angin pasat berubah arah, laut baru dibuka untuk umum.',
    body: 'Afrika terus menabrak Eurasia, sehingga Laut Tengah menyempit dan pegunungan baru tumbuh. Australia bergeser ke utara mendekati Asia, sementara Amerika Selatan dan Afrika perlahan berpisah dan membuka Samudra Atlantik yang lebih lebar. Dalam sejuta abad, peta dunia sudah sulit dikenali.',
    uncertainty: 'Bentuk benua bergantung pada laju dan arah tumbukan lempeng yang tidak bisa diramalkan presisi sejauh itu.',
    figures: [
      { label: 'Pergeseran daratan', value: 'ratusan kilometer' },
      { label: 'Panjang hari', value: '24 jam 28 menit' },
      { label: 'Terang Matahari', value: 'sekitar 1,01 kali hari ini' },
    ],
    look: { top: '#0a1a2b', bottom: '#123a4a', accent: '#5eead4', ink: '#e6f6f4', sun: '#fde68a', starCount: 215, drift: 0.3, pulse: 0.4 },
    motif: 'earth',
  },
  {
    id: 'fotosintesis', year: 6e8, chip: '600 juta', title: 'Fotosintesis mulai redup',
    forecast: 'Berawan tebal karbon dioksida, suhu turun perlahan, hujan deras di sore hari.',
    body: 'Pelapukan batuan dan penguburan karbon terus mengunci karbon dioksida di kerak Bumi. Tumbuhan C3, yang mencakup sebagian besar pohon dan padi-padian, mulai kesulitan berfotosintesis ketika kadarnya menipis. Rantai makanan yang bergantung padanya ikut menyusut, jauh sebelum Matahari sempat membesar.',
    uncertainty: 'Ambang CO2 untuk kegagalan C3 masih diperdebatkan; perkiraan para ahli berkisar antara 600 juta dan 1 miliar tahun dari sekarang.',
    figures: [
      { label: 'Kadar karbon dioksida', value: 'di bawah 150 ppm' },
      { label: 'Terang Matahari', value: 'sekitar 1,06 kali hari ini' },
      { label: 'Tumbuhan C3', value: 'mulai kalah bersaing' },
    ],
    look: { top: '#0d1b1a', bottom: '#243b2f', accent: '#a3e635', ink: '#eef7e6', sun: '#fde68a', starCount: 195, drift: 0.3, pulse: 0.35 },
    motif: 'co2',
  },
  {
    id: 'laut', year: 1e9, chip: '1 miliar', title: 'Laut menguap ke angkasa',
    forecast: 'Cerah, kelembapan hilang total, angin kering bertiup dari daratan.',
    body: 'Matahari yang makin terang memanaskan permukaan sampai atmosfer menahan uap air dalam jumlah besar. Uap itu naik ke stratosfer, dipecah sinar ultraviolet, lalu hidrogennya lolos ke angkasa. Samudra menyusut menjadi kolam-kolam asin, dan zona layak huni bergeser ke luar, melewati Bumi dan menuju Mars.',
    uncertainty: 'Waktu tepatnya laut hilang bergantung pada model awan dan siklus karbon; perkiraan berkisar 1 sampai 2 miliar tahun dari sekarang.',
    figures: [
      { label: 'Terang Matahari', value: 'sekitar 1,1 kali hari ini' },
      { label: 'Zona layak huni', value: 'mulai melewati Bumi' },
      { label: 'Suhu permukaan', value: '70 °C atau lebih' },
    ],
    look: { top: '#06131f', bottom: '#1a2f3a', accent: '#38bdf8', ink: '#e6f4ff', sun: '#fca5a5', starCount: 185, drift: 0.35, pulse: 0.5 },
    motif: 'ocean',
  },
  {
    id: 'andromeda', year: 2e9, chip: '2 miliar', title: 'Andromeda makin dekat',
    forecast: 'Cerah, langit malam makin ramai, tidak perlu payung.',
    body: 'Galaksi Andromeda kini sudah tampak jauh lebih besar dan terang di langit malam. Ia mendekat dengan kecepatan lebih dari 100 kilometer per detik, ditarik gravitasi Milky Way. Bintang-bintang masih terbentuk dengan tenang, dan tabrakan pertama kedua galaksi baru akan terjadi beberapa miliar tahun kemudian.',
    uncertainty: 'Kecepatan mendekat dilambatkan oleh energi gelap, tetapi gravitasi lokal cukup kuat untuk tetap mempertemukan keduanya.',
    figures: [
      { label: 'Jarak Andromeda sekarang', value: '2,5 juta tahun cahaya' },
      { label: 'Kecepatan mendekat', value: 'sekitar 110 km per detik' },
      { label: 'Jarak 2 miliar tahun lagi', value: 'sekitar 1,8 juta tahun cahaya' },
    ],
    look: { top: '#120a2a', bottom: '#3b1d5c', accent: '#f0abfc', ink: '#f5eaff', sun: '#fde68a', starCount: 250, drift: 0.7, pulse: 0.7 },
    motif: 'collide',
  },
  {
    id: 'hidrogen', year: 5e9, chip: '5 miliar', title: 'Matahari kehabisan hidrogen',
    forecast: 'Panas ekstrem, angin bintang kencang, matahari sore berwarna jingga menyala.',
    body: 'Hidrogen di inti Matahari akhirnya habis. Inti menyusut dan memanas, sementara selubung mengembang serta mendingin di permukaan. Bumi sudah lama menjadi gurun steril, dan Milky Way mulai bertabrakan dengan Andromeda sehingga langit dipenuhi pita bintang yang kacau.',
    uncertainty: 'Detail akhir masa hidup Matahari bergantung pada kehilangan massa lewat angin bintang, yang modelnya masih terus disempurnakan.',
    figures: [
      { label: 'Bahan bakar inti', value: 'hidrogen habis' },
      { label: 'Terang Matahari', value: 'hampir 2 kali hari ini' },
      { label: 'Bumi', value: 'sudah tanpa lautan' },
    ],
    look: { top: '#1a0f08', bottom: '#4a2410', accent: '#fdba74', ink: '#fff1e2', sun: '#fb923c', starCount: 175, drift: 0.3, pulse: 0.9 },
    motif: 'sun',
  },
  {
    id: 'raksasa', year: 8e9, chip: '8 miliar', title: 'Matahari jadi raksasa merah',
    forecast: 'Panas sekali, ukuran matahari membesar, tabir surya tidak akan cukup.',
    body: 'Pembakaran hidrogen pindah ke kulit tipis di sekeliling inti, dan Matahari mengembang menjadi raksasa merah. Merkurius dan Venus ditelan. Bumi kemungkinan hangus total, atau ikut ditelan bila orbitnya tidak cukup longgar. Matahari memancarkan cahaya ribuan kali lebih terang dari hari ini, meski permukaannya lebih dingin.',
    uncertainty: 'Apakah Bumi ikut ditelan masih terbuka, karena Matahari kehilangan massa dan orbit planet ikut mengembang. Yang jelas, permukaannya sudah hangus.',
    figures: [
      { label: 'Radius Matahari', value: 'lebih dari 100 kali' },
      { label: 'Suhu permukaannya', value: 'sekitar 3.000 °C' },
      { label: 'Terang Matahari', value: 'lebih dari 1.000 kali' },
    ],
    look: { top: '#200806', bottom: '#6b1d12', accent: '#fca5a5', ink: '#ffe9e4', sun: '#ef4444', starCount: 145, drift: 0.3, pulse: 1 },
    motif: 'sunRed',
  },
  {
    id: 'katai', year: 1e10, chip: '10 miliar', title: 'Matahari menanggalkan selubungnya',
    forecast: 'Berangin nebula, langit berpendar lembut, inti putih mungil muncul di tengah.',
    body: 'Raksasa merah membuang selubung gasnya ke angkasa. Gas itu bersinar sebagai nebula planet selama puluhan ribu tahun, lalu memudar. Yang tersisa adalah katai putih sebesar Bumi dengan panas yang luar biasa dan tanpa bahan bakar fusi. Ia hanya akan mendingin, perlahan sekali, selama sisa umur alam semesta.',
    uncertainty: 'Massa sisa dan komposisi selubung Matahari diperkirakan dari model evolusi bintang; angka pastinya belum bisa diukur langsung.',
    figures: [
      { label: 'Radius katai putih', value: 'sekitar ukuran Bumi' },
      { label: 'Massa sisa', value: 'sekitar setengah massa Matahari' },
      { label: 'Kepadatan', value: 'sekitar 1 ton per cm³' },
    ],
    look: { top: '#0a1024', bottom: '#1f2b4d', accent: '#bae6fd', ink: '#eaf2ff', sun: '#dbeafe', starCount: 150, drift: 0.25, pulse: 0.3 },
    motif: 'sunDwarf',
  },
  {
    id: 'tenang', year: 2e10, chip: '20 miliar', title: 'Langit malam kembali tenang',
    forecast: 'Cerah, langit malam tenang, sisa tabrakan galaksi sudah rapi.',
    body: 'Milky Way dan Andromeda sudah menyatu menjadi satu galaksi elips raksasa. Penggabungan yang dimulai sekitar 4 sampai 6 miliar tahun dari sekarang meninggalkan aliran bintang panjang dan inti galaksi yang tenang. Bintang-bintang baru masih terbentuk, tetapi jauh lebih lambat, dari sisa gas yang belum terpakai atau terlempar.',
    uncertainty: 'Bentuk akhir galaksi hasil penggabungan bergantung pada simulasi; yang pasti, langit tidak lagi menampilkan dua galaksi spiral terpisah.',
    figures: [
      { label: 'Galaksi', value: 'satu galaksi elips' },
      { label: 'Suhu latar semesta', value: 'di bawah 1 K' },
      { label: 'Pembentukan bintang', value: 'masih berlangsung pelan' },
    ],
    look: { top: '#0b0a1f', bottom: '#2a2150', accent: '#a5b4fc', ink: '#eef0ff', sun: '#fef3c7', starCount: 205, drift: 0.5, pulse: 0.4 },
    motif: 'spiral',
  },
  {
    id: 'quench', year: 1e11, chip: '100 miliar', title: 'Pabrik bintang tutup',
    forecast: 'Mendung gas, pasokan hidrogen menipis, produksi bintang berhenti total.',
    body: 'Awan gas dingin yang menjadi bahan bakar bintang sudah lama habis. Bintang-bintang terakhir yang lahir hanyalah katai merah kecil yang membakar hidrogen dengan sangat hemat. Katai putih yang lebih tua terus mendingin. Alam semesta perlahan berubah menjadi lautan cahaya merah redup yang makin sepi.',
    uncertainty: 'Perkiraan berhentinya pembentukan bintang berkisar dari beberapa puluh miliar hingga 100 miliar tahun, tergantung berapa banyak gas yang tetap dingin.',
    figures: [
      { label: 'Laju pembentukan bintang', value: 'praktis nol' },
      { label: 'Bintang yang tersisa', value: 'katai merah dan katai putih' },
      { label: 'Suhu latar semesta', value: 'di bawah 0,1 K' },
    ],
    look: { top: '#080612', bottom: '#1b1430', accent: '#c4b5fd', ink: '#ece8f8', sun: '#e9d5ff', starCount: 140, drift: 0.3, pulse: 0.3 },
    motif: 'quench',
  },
  {
    id: 'triliun', year: 1e12, chip: '1 triliun', title: 'Galaksi lenyap dari pandangan',
    forecast: 'Berkabut kosmik, horizon makin dekat, tetangga menghilang satu per satu.',
    body: 'Ekspansi yang dipercepat oleh energi gelap merenggangkan ruang di antara gugus-gugus galaksi. Galaksi di luar Kelompok Lokal kita menjauh makin cepat, sampai cahayanya tidak pernah lagi sampai ke Bumi. Pengamat di masa itu hanya melihat satu galaksi raksasa di langit, dikelilingi kegelapan, dan mungkin mengira itulah seluruh alam semesta.',
    uncertainty: 'Nasib ini bertumpu pada asumsi energi gelap adalah konstanta kosmologis. Jika sifatnya berubah terhadap waktu, hasilnya bisa berbeda.',
    figures: [
      { label: 'Galaksi yang bisa diamati', value: 'hanya sisa Kelompok Lokal' },
      { label: 'Suhu latar semesta', value: 'mendekati nol mutlak' },
      { label: 'Bintang yang masih bersinar', value: 'katai merah' },
    ],
    look: { top: '#05040d', bottom: '#0f0c1f', accent: '#fda4af', ink: '#f3e8ee', sun: '#fecdd3', starCount: 95, drift: 0.12, pulse: 0.25 },
    motif: 'void',
  },
  {
    id: 'malam', year: 1e15, chip: '1 kuadriliun', title: 'Malam yang sangat dingin',
    forecast: 'Gelap, dingin, sunyi total, tidak ada ramalan lanjutan yang tersedia.',
    body: 'Bintang terakhir sudah padam miliaran tahun lalu. Katai putih mendingin menjadi katai hitam yang tak lagi memancarkan cahaya. Lubang hitam masih ada, tetapi menguap sangat lambat lewat radiasi Hawking. Alam semesta terus mengembang, makin dingin dan makin kosong, tanpa cuaca yang bisa diramalkan lagi.',
    uncertainty: 'Apakah proton benar-benar meluruh dan apakah energi gelap tetap konstan belum diketahui. Jika proton meluruh, sisa bintang dan planet pun ikut menguap.',
    figures: [
      { label: 'Bintang yang bersinar', value: 'nol' },
      { label: 'Suhu latar semesta', value: 'praktis nol mutlak' },
      { label: 'Lubang hitam seukuran Matahari', value: 'baru menguap dalam 10^67 tahun' },
    ],
    look: { top: '#020205', bottom: '#0a0812', accent: '#94a3b8', ink: '#e2e8f0', sun: '#64748b', starCount: 45, drift: 0.05, pulse: 0.15 },
    motif: 'blackhole',
  },
];

export const TODAY: Era = {
  id: 'today', year: 0, chip: 'Hari ini', title: 'Hari ini di Bumi', forecast: '', body: '',
  uncertainty: '', figures: [], motif: 'earth',
  look: { top: '#0b1026', bottom: '#1b2452', accent: '#7dd3fc', ink: '#e8eefc', sun: '#fde68a', starCount: 200, drift: 0.25, pulse: 0.4 },
};

export const DEFAULT_STATE: State = { year: 0, era: 'today' };

export function eraIndexAt(year: number): number {
  const y = clampFinite(year, 0, MAX_YEAR, 0);
  let found = 0;
  for (let i = 0; i < ERAS.length; i += 1) {
    const era = ERAS[i];
    if (era && era.year <= y) found = i;
  }
  return found;
}

export function eraAt(year: number): Era {
  return ERAS[eraIndexAt(year)] ?? TODAY;
}

// Posisi slider 0..1 ke tahun 0..1e15: linear untuk sejuta tahun pertama, lalu logaritmik
// dari 1 juta ke 1 kuadriliun (9 dekade). Kedua cabang bertemu mulus di NEAR_YEAR.
const LOG_SPAN = Math.log10(MAX_YEAR / NEAR_YEAR);

export function yearFromT(t: number): number {
  const x = clampFinite(t, 0, 1, 0);
  if (x <= 0) return 0;
  if (x >= 1) return MAX_YEAR;
  if (x < NEAR_T) return Math.round(NEAR_YEAR * x / NEAR_T);
  const y = NEAR_YEAR * Math.pow(10, LOG_SPAN * (x - NEAR_T) / (1 - NEAR_T));
  return Math.min(MAX_YEAR, Math.max(NEAR_YEAR, Math.round(y)));
}

export function tFromYear(year: number): number {
  const y = clampFinite(year, 0, MAX_YEAR, 0);
  if (y <= 0) return 0;
  if (y < NEAR_YEAR) return NEAR_T * y / NEAR_YEAR;
  return NEAR_T + (1 - NEAR_T) * Math.log10(y / NEAR_YEAR) / LOG_SPAN;
}

// Satuan tahun yang enak dibaca; angka di bawah sejuta tahun tetap ditulis penuh.
const YEAR_UNITS: readonly [number, string][] = [
  [1e15, 'kuadriliun tahun'],
  [1e12, 'triliun tahun'],
  [1e9, 'miliar tahun'],
  [1e6, 'juta tahun'],
];

function scaleText(amount: number): string {
  const rounded = Math.round(amount * 10) / 10;
  return Number.isInteger(rounded) ? formatNumber(rounded) : formatDecimal(rounded, 1);
}

export function yearWords(year: number): { amount: string; unit: string } {
  const y = Math.round(clampFinite(year, 0, MAX_YEAR, 0));
  for (let i = 0; i < YEAR_UNITS.length; i += 1) {
    const unit = YEAR_UNITS[i];
    if (!unit) continue;
    const [div, name] = unit;
    if (y < div) continue;
    const amount = y / div;
    // Hindari "1.000,0 juta tahun": naik satu satuan bila pembulatan menyentuh seribu.
    if (amount >= 999.95 && i > 0) {
      const bigger = YEAR_UNITS[i - 1];
      if (bigger) return { amount: scaleText(y / bigger[0]), unit: bigger[1] };
    }
    return { amount: scaleText(amount), unit: name };
  }
  return { amount: formatNumber(y), unit: 'tahun' };
}

// Teks besar di layar: "Hari ini" atau "10 miliar tahun".
export function yearReadout(year: number): string {
  const y = Math.round(clampFinite(year, 0, MAX_YEAR, 0));
  if (y <= 0) return 'Hari ini';
  const words = yearWords(y);
  return `${words.amount} ${words.unit}`;
}

// Teks untuk pembaca layar: "Tahun 10 miliar", "Tahun nol".
export function yearSpeech(year: number): string {
  const y = Math.round(clampFinite(year, 0, MAX_YEAR, 0));
  if (y <= 0) return 'Tahun nol';
  const words = yearWords(y);
  if (words.unit === 'tahun') return `Tahun ${words.amount}`;
  return `Tahun ${words.amount} ${words.unit.replace(' tahun', '')}`;
}

const SAVE_KEY = 'game.universe-forecast.v1';
const SAVE_VERSION = 1;

function isState(value: unknown): value is State {
  if (!isRecord(value)) return false;
  if (typeof value.year !== 'number' || !Number.isFinite(value.year)) return false;
  return typeof value.era === 'string' && value.era.length > 0;
}

// Simpanan rusak atau hilang selalu kembali ke hari ini.
export function loadForecast(): State {
  const data = unpackSave<State>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isState);
  if (!data) return DEFAULT_STATE;
  const year = clampFinite(data.year, 0, MAX_YEAR, 0);
  return { year, era: eraAt(year).id };
}

export function saveForecast(state: State): void {
  writeStorageRaw(SAVE_KEY, packSave({ year: state.year, era: state.era }, SAVE_VERSION));
}
