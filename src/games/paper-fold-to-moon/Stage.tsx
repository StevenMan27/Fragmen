import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useCanvas } from '../../engine/canvas';
import { useGameLoop } from '../../engine/loop';
import { clamp, damp, lerp, TAU } from '../../engine/math';
import { seededRandom } from '../../engine/random';
import { logPosition, thicknessAt } from './fold';

interface Star { x: number; y: number; r: number; a: number; p: number; s: number }
interface Blob { x: number; y: number; rx: number; ry: number; rot: number }
interface StageSize { w: number; h: number; dpr: number }

function buildStars(): Star[] {
  const rnd = seededRandom(4212);
  const list: Star[] = [];
  for (let i = 0; i < 96; i += 1) {
    list.push({ x: rnd(), y: rnd(), r: 0.5 + rnd() * 1.1, a: 0.22 + rnd() * 0.5, p: rnd() * TAU, s: 0.4 + rnd() * 1.2 });
  }
  return list;
}

function buildCraters(): Blob[] {
  const rnd = seededRandom(77);
  const list: Blob[] = [];
  for (let i = 0; i < 16; i += 1) {
    const angle = rnd() * TAU;
    const dist = Math.sqrt(rnd()) * 0.78;
    const r = 0.05 + rnd() * 0.13;
    list.push({ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, rx: r, ry: r, rot: 0 });
  }
  return list;
}

const STARS = buildStars();
const CRATERS = buildCraters();
const MARIA: readonly Blob[] = [
  { x: -0.3, y: -0.28, rx: 0.34, ry: 0.26, rot: -0.4 },
  { x: -0.52, y: 0.18, rx: 0.24, ry: 0.3, rot: 0.2 },
  { x: -0.04, y: 0.34, rx: 0.3, ry: 0.17, rot: 0.1 },
  { x: -0.2, y: -0.62, rx: 0.2, ry: 0.12, rot: 0.3 },
];

// Bulan digambar prosedural: piringan, maria, kawah, fase sabit, dan cahaya lembut.
function drawMoon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, time: number, complete: boolean, reduced: boolean): void {
  ctx.save();
  const breath = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(time * 0.9);
  const baseGlow = complete ? 0.2 : 0.12;
  ctx.fillStyle = '#f8fafc';
  for (let i = 3; i >= 1; i -= 1) {
    ctx.globalAlpha = baseGlow / i + (complete ? breath * 0.03 : 0);
    ctx.beginPath();
    ctx.arc(cx, cy, r * (1 + i * 0.2), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  ctx.fillStyle = '#e7e5e4';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = 'rgb(148 143 136 / 0.34)';
  for (const blob of MARIA) {
    ctx.beginPath();
    ctx.ellipse(cx + blob.x * r, cy + blob.y * r, blob.rx * r, blob.ry * r, blob.rot, 0, TAU);
    ctx.fill();
  }
  for (const crater of CRATERS) {
    const x = cx + crater.x * r;
    const y = cy + crater.y * r;
    const cr = Math.max(1.2, crater.rx * r);
    ctx.fillStyle = 'rgb(120 113 108 / 0.3)';
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgb(250 250 249 / 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, TAU);
    ctx.stroke();
  }
  // Fase sabit: sisi kanan diselimuti bayangan, sisi kiri yang terang menghadap kertas.
  ctx.fillStyle = 'rgb(15 23 42 / 0.5)';
  ctx.beginPath();
  ctx.arc(cx + r * 0.72, cy, r * 1.05, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgb(248 250 252 / 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 0.5, 0, TAU);
  ctx.stroke();
}

function paintScene(ctx: CanvasRenderingContext2D, w: number, h: number, shown: number, pulse: number, complete: boolean, time: number, reduced: boolean): void {
  ctx.clearRect(0, 0, w, h);
  const t = clamp(shown, 0, 1);
  const pad = Math.max(10, Math.min(16, w * 0.035));
  const moonR = clamp(Math.min(w, h) * 0.17, 28, 74);
  const moonX = w - pad - moonR - 2;
  const moonY = pad + moonR + 2;
  const baseY = h - 12;
  const stackX = Math.max(w * 0.24, pad + 32);
  const stackH = 8 + t * Math.max(20, baseY - moonY - 10);
  const topY = baseY - stackH;
  const stackW = Math.round(lerp(54, 22, t));

  ctx.fillStyle = '#f8fafc';
  const fieldH = Math.max(1, h - 26);
  for (const star of STARS) {
    const twinkle = reduced ? 1 : 0.7 + 0.3 * Math.sin(time * star.s + star.p);
    ctx.globalAlpha = star.a * twinkle;
    ctx.beginPath();
    ctx.arc(star.x * w, star.y * fieldH, star.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Bukit gelap dan garis tanah.
  ctx.fillStyle = '#0f1a36';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, baseY + 4);
  ctx.quadraticCurveTo(w * 0.2, baseY - 14, w * 0.42, baseY - 2);
  ctx.quadraticCurveTo(w * 0.62, baseY + 8, w * 0.82, baseY - 8);
  ctx.quadraticCurveTo(w * 0.93, baseY - 16, w, baseY - 4);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgb(248 250 252 / 0.1)';
  ctx.fillRect(0, baseY, w, 1);

  drawMoon(ctx, moonX, moonY, moonR, time, complete, reduced);

  // Titik sentuh: tinggi tumpukan diproyeksikan ke tepi kiri Bulan.
  const dy = clamp(topY - moonY, -moonR * 0.85, moonR * 0.85);
  const contactX = moonX - Math.sqrt(Math.max(0, moonR * moonR - dy * dy));
  const contactY = moonY + dy;

  if (t > 0.004) {
    ctx.save();
    ctx.strokeStyle = complete ? '#f5f1ea' : 'rgb(248 250 252 / 0.42)';
    ctx.lineWidth = complete ? 3 : 1;
    if (!complete) ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(stackX + stackW / 2, complete ? contactY : topY);
    ctx.lineTo(complete ? contactX : moonX - moonR, complete ? contactY : topY);
    ctx.stroke();
    ctx.restore();
  }

  // Bayangan, tumpukan kertas, tepi lipatan, dan garis lembaran.
  ctx.fillStyle = 'rgb(2 6 23 / 0.55)';
  ctx.beginPath();
  ctx.ellipse(stackX, baseY + 2, stackW * 0.72, 4, 0, 0, TAU);
  ctx.fill();
  const left = stackX - stackW / 2;
  const edge = Math.max(3, Math.round(stackW * 0.2));
  if (pulse > 0.01) {
    ctx.fillStyle = `rgb(245 241 234 / ${(pulse * 0.22).toFixed(3)})`;
    ctx.beginPath();
    ctx.roundRect(left - 7, topY - 7, stackW + 14, stackH + 12, 8);
    ctx.fill();
  }
  ctx.fillStyle = '#f5f1ea';
  ctx.beginPath();
  ctx.roundRect(left, topY, stackW, stackH + 2, 1.5);
  ctx.fill();
  ctx.fillStyle = '#b8b0a2';
  ctx.fillRect(left + stackW - edge, topY, edge, stackH);
  ctx.fillStyle = '#fdfbf7';
  ctx.fillRect(left, topY, stackW - edge, 2);
  ctx.strokeStyle = 'rgb(68 64 60 / 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = baseY - 5; y > topY + 3; y -= 5) {
    ctx.moveTo(left + 0.5, Math.round(y) + 0.5);
    ctx.lineTo(left + stackW - edge - 0.5, Math.round(y) + 0.5);
  }
  ctx.stroke();

  if (complete) {
    const breath = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(time * 1.6);
    ctx.strokeStyle = 'rgb(253 186 116 / 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(left - 2, topY - 2, stackW + 4, stackH + 6, 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(contactX, contactY, 10 + breath * 6, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#fdba74';
    ctx.beginPath();
    ctx.arc(contactX, contactY, 3.5, 0, TAU);
    ctx.fill();
  }
}

// Bilah atas shell menandai jeda lewat data-paused pada induk; tab tersembunyi ikut menghentikan animasi.
export function useShellPaused(rootRef: RefObject<HTMLDivElement | null>): boolean {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const host = rootRef.current?.closest('.game-canvas-host');
    const sync = () => setPaused(host?.getAttribute('data-paused') === 'true' || document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    if (!host) return () => document.removeEventListener('visibilitychange', sync);
    const observer = new MutationObserver(sync);
    observer.observe(host, { attributes: true, attributeFilter: ['data-paused'] });
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [rootRef]);
  return paused;
}

interface FoldSceneProps {
  folds: number;
  complete: boolean;
  paused: boolean;
  reduced: boolean;
  onFold: () => void;
}

// Panggung yang bisa diklik: langit malam, Bulan prosedural, dan tumpukan kertas yang tumbuh.
export function FoldScene({ folds, complete, paused, reduced, onFold }: FoldSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef<StageSize>({ w: 0, h: 0, dpr: 1 });
  const liveRef = useRef({ folds, complete, reduced });
  const animRef = useRef({ shown: logPosition(thicknessAt(folds)), pulse: 0, prev: folds });
  liveRef.current.folds = folds;
  liveRef.current.complete = complete;
  liveRef.current.reduced = reduced;

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d') ?? null;
    const { w, h, dpr } = sizeRef.current;
    if (!ctx || w < 2 || h < 2) return;
    const live = liveRef.current;
    const anim = animRef.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintScene(ctx, w, h, anim.shown, anim.pulse, live.complete, live.reduced ? 0 : performance.now() / 1000, live.reduced);
  }, []);

  const handleResize = useCallback((size: { width: number; height: number; dpr: number }) => {
    sizeRef.current = { w: size.width, h: size.height, dpr: size.dpr };
    draw();
  }, [draw]);
  useCanvas(canvasRef, handleResize);

  // Gerak dikurangi: tumpukan langsung ke tinggi baru tanpa animasi skala.
  useEffect(() => {
    const anim = animRef.current;
    const target = logPosition(thicknessAt(folds));
    if (folds !== anim.prev) {
      anim.prev = folds;
      anim.pulse = reduced ? 0 : 1;
    }
    if (reduced) {
      anim.shown = target;
      anim.pulse = 0;
      draw();
    }
  }, [folds, reduced, draw]);

  useGameLoop(
    (dt) => {
      const anim = animRef.current;
      const target = logPosition(thicknessAt(liveRef.current.folds));
      anim.shown = damp(anim.shown, target, 12, dt);
      if (Math.abs(anim.shown - target) < 0.0004) anim.shown = target;
      anim.pulse = Math.max(0, anim.pulse - dt * 1.7);
      draw();
    },
    { paused: reduced || paused },
  );

  return (
    <button
      type="button"
      className="lipat-stage"
      onClick={onFold}
      disabled={complete || paused}
      aria-label={complete ? 'Kertas sudah menyentuh Bulan' : 'Lipat kertas sekali lagi'}
    >
      <canvas ref={canvasRef} className="lipat-canvas" aria-hidden="true" />
    </button>
  );
}
