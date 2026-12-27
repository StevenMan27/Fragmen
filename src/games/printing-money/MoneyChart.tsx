// Grafik harga barang (SVG) untuk Cetak Uang: skala log agar lonjakan hiperinflasi tetap terbaca.
import { formatCompactId, formatInflation } from './economy';
import type { ChartPoint } from './types';

interface MoneyChartProps {
  history: readonly number[];
  priceLevel: number;
  inflation: number;
  hyper: boolean;
}

const W = 640;
const H = 200;
const PAD_X = 12;
const PAD_Y = 18;

function buildPoints(history: readonly number[], priceLevel: number): ChartPoint[] {
  const source = history.length >= 2 ? history : [1, priceLevel];
  const points: ChartPoint[] = source.map((price, index) => ({
    t: source.length > 1 ? index / (source.length - 1) : 0,
    price: Math.max(0.01, price),
  }));
  if (points.length > 0) {
    const last = points[points.length - 1];
    if (last) last.price = Math.max(0.01, priceLevel);
  }
  return points;
}

export function MoneyChart({ history, priceLevel, inflation, hyper }: MoneyChartProps) {
  const points = buildPoints(history, priceLevel);
  const logs = points.map((point) => Math.log10(point.price));
  let minLog = Math.min(...logs);
  let maxLog = Math.max(...logs);
  if (maxLog - minLog < 1) {
    const mid = (minLog + maxLog) / 2;
    minLog = mid - 0.5;
    maxLog = mid + 0.5;
  }
  const span = maxLog - minLog;
  const coords = points.map((point) => {
    const log = Math.log10(point.price);
    const x = PAD_X + point.t * (W - PAD_X * 2);
    const y = H - PAD_Y - ((log - minLog) / span) * (H - PAD_Y * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = coords.join(' ');
  const lastCoord = coords[coords.length - 1] ?? `${W - PAD_X},${H - PAD_Y}`;
  const [lastX, lastY] = lastCoord.split(',');
  const area = `${PAD_X},${H - PAD_Y} ${line} ${lastX ?? W - PAD_X},${H - PAD_Y}`;
  const top = Math.pow(10, maxLog);
  const bottom = Math.pow(10, minLog);
  const mid = Math.pow(10, (minLog + maxLog) / 2);
  const startPrice = points[0]?.price ?? 1;

  return (
    <figure className="cetak-chart" data-hyper={hyper ? 'true' : 'false'}>
      <svg
        className="cetak-chart-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Grafik harga barang, dari Rp ${formatCompactId(startPrice)} menjadi Rp ${formatCompactId(priceLevel)}.`}
        preserveAspectRatio="none"
      >
        <line className="cetak-chart-grid" x1={PAD_X} y1={PAD_Y} x2={W - PAD_X} y2={PAD_Y} />
        <line className="cetak-chart-grid" x1={PAD_X} y1={H / 2} x2={W - PAD_X} y2={H / 2} />
        <line className="cetak-chart-grid" x1={PAD_X} y1={H - PAD_Y} x2={W - PAD_X} y2={H - PAD_Y} />
        <polygon className="cetak-chart-area" points={area} />
        <polyline className="cetak-chart-line" points={line} />
        <circle className="cetak-chart-dot" cx={lastX ?? W - PAD_X} cy={lastY ?? H - PAD_Y} r={5} />
      </svg>
      <div className="cetak-chart-axis" aria-hidden="true">
        <span className="cetak-chart-tick num">Rp {formatCompactId(top)}</span>
        <span className="cetak-chart-tick num">Rp {formatCompactId(mid)}</span>
        <span className="cetak-chart-tick num">Rp {formatCompactId(bottom)}</span>
      </div>
      <figcaption className="cetak-chart-cap">
        <span>Harga barang</span>
        <span className="num">
          {hyper ? 'Hiperinflasi, inflasi ' : 'Inflasi '}
          {formatInflation(inflation)}
        </span>
      </figcaption>
    </figure>
  );
}
