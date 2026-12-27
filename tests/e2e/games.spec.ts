import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// Every game that is wired into the registry (has a lazy load). Read straight from
// the file so new games are covered automatically without editing this test.
function wiredSlugs(): string[] {
  const text = readFileSync(new URL('../../src/registry/gamesRegistry.ts', import.meta.url), 'utf8');
  const slugs: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/entry\('([a-z0-9-]+)'.*import\('\.\.\/games\/[a-z0-9-]+\/index'\)\)/);
    if (match?.[1]) slugs.push(match[1]);
  }
  return slugs;
}

const SLUGS = wiredSlugs();

test('ada game yang siap untuk diuji', () => {
  expect(SLUGS.length).toBeGreaterThan(0);
});

for (const slug of SLUGS) {
  test(`${slug} tampil utuh tanpa error`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto(`/g/${slug}`);
    const host = page.locator('.game-canvas-host');
    // Chunk lazy game bisa lambat di mesin sibuk (banyak worker paralel); beri ruang muat.
    await expect(host).toBeVisible({ timeout: 15_000 });
    await expect(host.locator(':scope > *').first()).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(700);

    const report = await page.evaluate(() => {
      const host = document.querySelector('.game-canvas-host');
      const first = host?.firstElementChild;
      const box = first?.getBoundingClientRect();
      const controls = host
        ? [...host.querySelectorAll('button, [role="button"], [role="radio"], [role="tab"], a[href]')]
        : [];
      const tiny = controls
        .filter((el) => {
          // WCAG 2.5.8 exempts links inline in a text flow (e.g. photo credits)
          // from the 24px minimum: only standalone targets count. A flex caption
          // blockifies its anchor, so judge by the caption container, not display.
          if (el.tagName === 'A') {
            const parent = el.parentElement;
            const inCaption = Boolean(parent && (parent.tagName === 'FIGCAPTION' || /caption|credit/i.test(parent.className)));
            if (inCaption) return false;
          }
          const r = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && (r.width < 24 || r.height < 24);
        })
        .map((el) => {
          const r = el.getBoundingClientRect();
          return `${el.tagName.toLowerCase()}.${el.className || '-'} ${Math.round(r.width)}x${Math.round(r.height)}`;
        });
      return {
        width: box ? Math.round(box.width) : 0,
        height: box ? Math.round(box.height) : 0,
        viewport: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        controls: controls.length,
        tiny: tiny.slice(0, 5),
      };
    });

    expect(errors, `console errors di ${slug}`).toEqual([]);
    expect(report.width, `lebar ${slug}`).toBeGreaterThan(240);
    expect(report.height, `tinggi ${slug}`).toBeGreaterThan(160);
    expect(report.scrollWidth, `overflow horizontal di ${slug}`).toBeLessThanOrEqual(report.viewport + 1);
    expect(report.controls, `kontrol ${slug}`).toBeGreaterThan(0);
    expect(report.tiny, `kontrol terlalu kecil di ${slug}`).toEqual([]);

    await page.screenshot({
      path: `test-results/game-${slug}-${testInfo.project.name}.png`,
      fullPage: false,
    });
  });
}

// Canvas-led games must paint their subject, not just a background. Measured at
// 1440x900: boids 2.34%, deep sea 9.5%, space 6%, lift 44%, valley 74%, rhythm 99%.
// (kinetic-sand-sandbox is empty until sand is dropped and campur's canvas is a
// decorative starfield, so they are not listed.)
const CANVAS_INK: Record<string, number> = {
  'boids-flock-simulator': 0.015,
  'the-deep-sea': 0.03,
  'size-of-space': 0.02,
  'space-elevator': 0.1,
  'pixel-valley-sim': 0.2,
  'rhythm-pulse-tapper': 0.3,
};

for (const [slug, minRatio] of Object.entries(CANVAS_INK)) {
  test(`${slug}: kanvas menggambar elemen utamanya`, async ({ page }) => {
    await page.goto(`/g/${slug}`);
    const close = page.getByRole('button', { name: /Tutup|Mengerti|Mulai|Paham/ });
    if (await close.count()) await close.first().click().catch(() => {});
    // Tunggu game lazy selesai me-render kanvasnya sebelum mengukur piksel.
    await page.locator('.game-canvas-host canvas').first().waitFor({ state: 'attached' });
    await page.waitForTimeout(1200);

    const painted = await page.evaluate(() => {
      const canvas = document.querySelector('.game-canvas-host canvas');
      if (!(canvas instanceof HTMLCanvasElement)) return -1;
      const ctx = canvas.getContext('2d');
      if (!ctx) return -1;
      const { width, height } = canvas;
      if (width === 0 || height === 0) return -1;
      const data = ctx.getImageData(0, 0, width, height).data;
      const br = data[0] ?? 240;
      const bg = data[1] ?? 240;
      const bb = data[2] ?? 240;
      let hits = 0;
      let total = 0;
      for (let y = 0; y < height; y += 4) {
        for (let x = 0; x < width; x += 4) {
          const i = (y * width + x) * 4;
          total += 1;
          const diff = Math.abs((data[i] ?? 0) - br) + Math.abs((data[i + 1] ?? 0) - bg) + Math.abs((data[i + 2] ?? 0) - bb);
          if (diff > 60) hits += 1;
        }
      }
      return hits / total;
    });

    expect(painted, `kanvas ${slug} hampir kosong, elemen utama tidak terlihat`).toBeGreaterThan(minRatio);
  });
}

test('campur: dua wadah lega dan tombol campur selebar barisnya', async ({ page }, testInfo) => {
  await page.goto('/g/campur');
  // Game dimuat lazy; tunggu wadah benar-benar ter-render sebelum mengukur, jangan pakai jeda tetap.
  await page.locator('.campur-slot').first().waitFor({ state: 'attached' });
  await expect(page.locator('.campur-slot')).toHaveCount(2);
  // Guide modal bisa terbuka di kunjungan pertama; tutup dulu.
  const close = page.getByRole('button', { name: /Tutup|Close/ });
  if (await close.count()) await close.first().click().catch(() => {});
  await page.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});

  const m = await page.evaluate(() => {
    const slots = document.querySelector('.campur-slots');
    const slotEls = [...document.querySelectorAll('.campur-slot')];
    const mix = document.querySelector('.campur-mix');
    const overflow = [...(slots?.querySelectorAll('span') ?? [])].some(
      (s) => s.clientWidth > 0 && s.scrollWidth > s.clientWidth + 1,
    );
    const side = document.querySelector('.campur-side');
    const bench = document.querySelector('.campur-bench');
    const sideRect = side?.getBoundingClientRect();
    const benchRect = bench?.getBoundingClientRect();
    return {
      slotWidths: slotEls.map((el) => Math.round(el.getBoundingClientRect().width)),
      slotHeights: slotEls.map((el) => Math.round(el.getBoundingClientRect().height)),
      slotsWidth: slots ? Math.round(slots.getBoundingClientRect().width) : 0,
      mixWidth: mix ? Math.round(mix.getBoundingClientRect().width) : 0,
      overflow,
      side: sideRect ? { x: Math.round(sideRect.x), y: Math.round(sideRect.y), w: Math.round(sideRect.width), h: Math.round(sideRect.height) } : null,
      bench: benchRect ? { x: Math.round(benchRect.x), y: Math.round(benchRect.y), w: Math.round(benchRect.width), h: Math.round(benchRect.height) } : null,
    };
  });

  expect(m.slotWidths).toHaveLength(2);
  expect(Math.min(...m.slotWidths)).toBeGreaterThanOrEqual(70);
  expect(Math.min(...m.slotHeights)).toBeGreaterThanOrEqual(56);
  expect(m.mixWidth).toBeGreaterThanOrEqual(m.slotsWidth - 30);
  expect(m.overflow).toBe(false);

  if (testInfo.project.name === 'desktop') {
    expect(m.side).not.toBeNull();
    expect(m.bench).not.toBeNull();
    if (m.side && m.bench) {
      expect(m.bench.x).toBeGreaterThan(m.side.x + m.side.w - 1);
      expect(m.bench.w).toBeGreaterThan(m.side.w);
    }
  } else if (m.side && m.bench) {
    expect(m.bench.y).toBeGreaterThanOrEqual(m.side.y + m.side.h - 1);
  }
});
