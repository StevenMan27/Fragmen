// 12 kota dunia untuk Hantaman, plus foto aerial dan simpanan kota terakhir.
import { formatDecimal } from '../../engine/format';
import { isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { loadAssets, type AssetRef } from '../../lib/assets';

type Landmark = 'spire' | 'twin' | 'dome' | 'sails' | 'peak' | 'eye' | 'arch';

export interface City {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  population: number;
  blurb: string;
  sky: string;
  haze: string;
  ink: string;
  landmark: Landmark;
}

export type CityPhotoMap = ReadonlyMap<string, AssetRef>;

const JAKARTA: City = {
  id: 'jakarta', name: 'Jakarta', country: 'Indonesia', lat: -6.21, lon: 106.85, population: 33_400_000,
  blurb: 'Kota pelabuhan di pesisir utara Jawa yang padat hingga ke Bekasi dan Tangerang.',
  sky: '#0c4a6e', haze: '#fb923c', ink: '#082338', landmark: 'spire',
};

const CITIES_RAW: readonly City[] = [
  JAKARTA,
  {
    id: 'tokyo', name: 'Tokyo', country: 'Jepang', lat: 35.68, lon: 139.69, population: 37_100_000,
    blurb: 'Metropolitan terbesar di dunia, membentang di sekitar Teluk Tokyo.',
    sky: '#1e1b4b', haze: '#f472b6', ink: '#0f0d2e', landmark: 'spire',
  },
  {
    id: 'new-york', name: 'New York', country: 'Amerika Serikat', lat: 40.71, lon: -74.01, population: 19_500_000,
    blurb: 'Manhattan penuh pencakar langit, dikelilingi lima borough dan teluk.',
    sky: '#0c4a6e', haze: '#fbbf24', ink: '#0a2540', landmark: 'twin',
  },
  {
    id: 'paris', name: 'Paris', country: 'Prancis', lat: 48.86, lon: 2.35, population: 13_100_000,
    blurb: 'Kota di tepi Seine dengan boulevard lebar dan Menara Eiffel di pusatnya.',
    sky: '#3b4a6b', haze: '#fbcfe8', ink: '#1e293b', landmark: 'spire',
  },
  {
    id: 'cairo', name: 'Kairo', country: 'Mesir', lat: 30.04, lon: 31.24, population: 22_200_000,
    blurb: 'Metropolitan terbesar di Afrika dan Timur Tengah, tumbuh di tepi Sungai Nil.',
    sky: '#1e3a5f', haze: '#fbbf24', ink: '#0f2233', landmark: 'dome',
  },
  {
    id: 'sydney', name: 'Sydney', country: 'Australia', lat: -33.87, lon: 151.21, population: 5_300_000,
    blurb: 'Pelabuhan alami dengan Opera House dan Harbour Bridge sebagai ikon.',
    sky: '#0b3b5a', haze: '#38bdf8', ink: '#062033', landmark: 'sails',
  },
  {
    id: 'rio-de-janeiro', name: 'Rio de Janeiro', country: 'Brasil', lat: -22.91, lon: -43.17, population: 13_700_000,
    blurb: 'Kota pantai di antara gunung granit, terkenal dengan pantainya yang melengkung.',
    sky: '#0e3a5c', haze: '#fb7185', ink: '#08243a', landmark: 'peak',
  },
  {
    id: 'london', name: 'London', country: 'Inggris', lat: 51.51, lon: -0.13, population: 14_800_000,
    blurb: 'Ibu kota di tepi Sungai Thames, pusat keuangan dan sejarah Inggris.',
    sky: '#334155', haze: '#94a3b8', ink: '#0f172a', landmark: 'eye',
  },
  {
    id: 'dubai', name: 'Dubai', country: 'Uni Emirat Arab', lat: 25.2, lon: 55.27, population: 3_600_000,
    blurb: 'Kota gurun di Teluk Persia yang tumbuh cepat dengan menara super tinggi.',
    sky: '#0c4a6e', haze: '#fbbf24', ink: '#0a2338', landmark: 'spire',
  },
  {
    id: 'moscow', name: 'Moskow', country: 'Rusia', lat: 55.76, lon: 37.62, population: 12_600_000,
    blurb: 'Ibu kota Rusia dengan lingkar jalan raya dan menara Kremlin di pusatnya.',
    sky: '#1e3a5f', haze: '#cbd5e1', ink: '#0f1d33', landmark: 'dome',
  },
  {
    id: 'mumbai', name: 'Mumbai', country: 'India', lat: 19.08, lon: 72.88, population: 21_700_000,
    blurb: 'Kota pelabuhan di Laut Arab, rumah bagi industri film Bollywood.',
    sky: '#0c4a6e', haze: '#fb923c', ink: '#0a2233', landmark: 'arch',
  },
  {
    id: 'cape-town', name: 'Cape Town', country: 'Afrika Selatan', lat: -33.92, lon: 18.42, population: 4_800_000,
    blurb: 'Kota pelabuhan di bawah Gunung Meja, di ujung barat daya Afrika.',
    sky: '#0c4a6e', haze: '#fdba74', ink: '#082032', landmark: 'peak',
  },
];

export const CITIES: readonly City[] = CITIES_RAW;
const DEFAULT_CITY_ID = JAKARTA.id;

export function findCity(id: string | null | undefined): City {
  return CITIES.find((city) => city.id === id) ?? JAKARTA;
}

export function photoKey(city: City): string {
  return `${city.id}-aerial`;
}

export function cityPhoto(photos: CityPhotoMap, city: City): AssetRef | undefined {
  return photos.get(photoKey(city));
}

export function formatCoords(city: City): string {
  const lat = `${formatDecimal(Math.abs(city.lat), 2)}° ${city.lat < 0 ? 'LS' : 'LU'}`;
  const lon = `${formatDecimal(Math.abs(city.lon), 2)}° ${city.lon < 0 ? 'BB' : 'BT'}`;
  return `${lat}, ${lon}`;
}

// Memuat foto detail yang memang tersedia di assetMap (12 foto aerial, kunci "<id>-aerial").
export async function loadCityPhotos(): Promise<CityPhotoMap> {
  const map = new Map<string, AssetRef>();
  try {
    const assets = await loadAssets();
    const entry = assets['asteroid-impact-lab'];
    for (const detail of entry?.details ?? []) {
      if (detail.source === 'local') map.set(detail.key, detail);
    }
  } catch {
    // Tanpa foto, kanvas menggambar latar prosedural.
  }
  return map;
}

const SAVE_KEY = 'game.asteroid-impact-lab.v1';
const SAVE_VERSION = 1;

interface CitySave {
  city: string;
}

function isCitySave(value: unknown): value is CitySave {
  if (!isRecord(value)) return false;
  const id = value.city;
  return typeof id === 'string' && CITIES.some((city) => city.id === id);
}

export function loadSavedCity(): string {
  const saved = unpackSave<CitySave>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isCitySave);
  return saved ? saved.city : DEFAULT_CITY_ID;
}

export function saveCity(cityId: string): void {
  const city = findCity(cityId);
  writeStorageRaw(SAVE_KEY, packSave<CitySave>({ city: city.id }, SAVE_VERSION));
}
