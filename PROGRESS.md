# PROGRESS

## Fragmen v2: rewrite dari nol

- **Fase aktif:** Fase 2-5, penulisan ulang 71 game. Batch 1 (flagship): 8 dari 8 selesai. Batch 2: 8 dari 8 selesai. Batch 3: 10 dari 10 selesai. Batch 4: 9 dari 9 selesai (`nonogram-matrix`, `lights-out-grid`, `sokoban-warehouse`, `tower-of-hanoi-speedrun`, `laser-mirror-labyrinth`, `circuit-flow-connect`, `hex-territory-capture`, `sliding-2048-plus`, `minesweeper-tactical`). Batch 5: 8 dari 12 (`millisecond-reflex`, `chimp-memory-grid`, `aim-trainer-micro`, `sequence-echo`, `peripheral-vision-radar`, `blind-ten-seconds`, `draw-a-perfect-circle`, `micro-drift-circuit`).
- **Total game target:** 44/71 selesai dan ter-commit (Batch 1-4 = 36 game, ditambah 8 game Batch 5). Seluruh daftar lengkap ada di bagian Batch 2-5 di bawah.
- **File terakhir di-push:** `test(micro-drift-circuit): unit test fisika, checkpoint berurutan, rekor waktu, validasi simpan, dan restore` (`b0973f0`).
- **Status gate:** tsc 0 error, build lulus, unit seluruh tes lulus (25 file, 244 tes), npm audit --omit=dev 0 vuln, lint:slop bersih, check:classes bersih (2126 kelas lokal di 43 folder game), check:csp sinkron (12 direktif), check:contrast lulus (28 pasangan), Playwright e2e 104 tes lulus (sebelum Ranah), CI GitHub Pages hijau sampai `c052388`.
- **Tugas persis berikutnya (DITUNDA atas permintaan pengguna):** lanjut Batch 5 (`stroop-color-clash`, `speed-typing-terminal`, `mental-math-blitz`, `the-password-game`), satu game satu commit. `millisecond-reflex`, `chimp-memory-grid`, `aim-trainer-micro`, `sequence-echo`, `peripheral-vision-radar`, `blind-ten-seconds`, `draw-a-perfect-circle`, dan `micro-drift-circuit` sudah ter-commit; sisa 4 game Batch 5 belum ditulis. Pengerjaan berhenti di sini sampai pengguna bilang lanjutkan.

### Fase 0, Fondasi

- [x] Design system: `tokens.css`, `base.css`, `utilities.css`, `layout.css`, `home.css`, `shell.css`, `ui.css`, `misc.css`, `index.css`, `fonts.ts`
- [x] Engine: `math`, `random`, `format`, `loop`, `canvas`, `input`, `audio`, `sound`, `save`, `storage`, `motion`, `perf`
- [x] Lib: `sanitize`, `env`, `analytics`, `useVisit`
- [x] Registry: `types`, `categories`, `gamesRegistry` (71 entri, lazy loader per game)
- [x] Provider: `AppProvider`, `SaveProvider`, `ToastProvider`, `SmoothScroll`
- [x] UI: `Button`, `Card`, `Chip`, `Field`, `Slider`, `Modal`, `Toast`, `Tooltip`
- [x] Layout: `Header`, `BottomNav`, `Footer`, `SkipLink`, `SoonPage`
- [x] Game kit: `GameStage`, `GameHud`, `GameOver`, `PauseButton`, `ControlHint`, `GameCard`
- [x] Shell: `ShellTopBar`, `StudioShell`, `ImmersiveShell`, `ReaderShell`
- [x] App: `router`, `AppLayout`, `App`, `main.tsx`, halaman stub (Meja, Arsip, Koleksi, Game, Kamu, Papan, Tentang, Kredit, 404)
- [x] Build: `vite.config.ts`, `tsconfig.json`, `package.json`, `index.html`, `.env.example`, `.gitignore`, `knip.json`
- [x] Brand: mark, wordmark, mask, favicon (svg/ico/png), apple touch, OG 1200x630, `manifest.webmanifest`, `robots.txt`
- [x] CI: satu workflow `deploy-pages.yml` (semua gate + deploy, base `/Fragmen/`), `staticwebapp.config.json`
- [x] Scripts: `check-slop`, `check-csp`, `check-contrast`, `gen-brand`, `audit-all`, `commit-one.ps1`
- [x] Test: `tests/unit/engine.test.ts`, `tests/e2e/smoke.spec.ts`, `playwright.config.ts`
- [x] Hapus seluruh kode v1: `src/games`, `src/app` lama, `src/engine` lama, `public/images`, dokumen root lama, `docs/specs`

### Fase 1, Aset (selesai)

- [x] `.env` lokal dengan `UNSPLASH_KEY` (tidak berawalan `VITE_`, di-ignore git)
- [x] `src/data/asset-requests.json` (78 permintaan Unsplash: 64 cover, 14 hero) dan `commons-requests.json` (31 permintaan Wikimedia/NASA)
- [x] `scripts/lib/assets.mjs`, `scripts/lib/commons-sources.mjs`, `scripts/lib/procedural-cover.mjs`
- [x] `scripts/fetch-unsplash.mjs` (hotlink, ixid dipertahankan, kredit + UTM, batas 40 per run), `scripts/fetch-commons.mjs` (lisensi CC0/PD/CC BY/CC BY-SA, tolak NC/ND, judul Commons kurasi eksplisit, fallback SVG prosedural)
- [x] `scripts/optimize-images.mjs`, `scripts/check-assets.mjs`, `scripts/gen-asset-map.mjs`, `scripts/gen-credits.mjs`, `scripts/gen-sitemap.mjs`
- [x] `src/data/assets.manifest.json` (78 Unsplash + 31 Commons/NASA), `src/data/credits.json`, `src/data/assetMap.json`
- [x] `public/images/`: 31 WebP (covers/heroes/details), semua di bawah 180 KB, total 2,74 MB
- [x] Runtime: `src/lib/assets.ts` (URL Unsplash ber-ixid, hotlink, srcSet), `src/lib/useGameAsset.ts`, `src/lib/credits.ts`
- [x] UI: `GameCard` pakai sampul asli + fallback inisial, `GameHero` di shell studio, `CreditsPage` nyata, `GamePage` memilih shell sesuai `meta.shell`
- [x] `npm run check:assets` lulus: 71 slug bersampul, 78/78 Unsplash, 31/31 Commons/NASA

### Fase 2-5, Game (36/71)

Batch mengikuti blueprint `plan/games/BATCH_4.md`: B1 8, B2 8, B3 10, B4 9, B5 12, B6 13, B7 11. Satu game satu subagent, satu game satu commit.

- **Batch 1 (flagship):** semua selesai
  - [x] `size-of-space` (Skala), `the-deep-sea` (Kedalaman), `kinetic-sand-sandbox` (Pasir), `campur` (Campur)
  - [x] `kata-lima-huruf` (Kata), `rhythm-pulse-tapper` (Denyut), `pixel-valley-sim` (Lembah), `dark-patterns-museum` (Museum Gelap)
- **Batch 2:** semua selesai
  - [x] `space-elevator` (Lift ke Langit), `boids-flock-simulator` (Kawanan), `sudoku-smart-grid` (Sembilan), `kingdom-chronicles-rpg` (Kerajaan), `brick-breaker-overdrive` (Pecah), `printing-money` (Cetak Uang), `lofi-beat-sequencer` (Irama), `asteroid-impact-lab` (Hantaman)
- **Batch 3:**
  - [x] `earth-speed` (Seberapa Cepat Kita), `universe-forecast` (Prakiraan Semesta), `paper-fold-to-moon` (Lipat ke Bulan), `zero-g-lander` (Pendarat), `gravity-slingshot` (Ketapel Gravitasi), `galactic-merchant-odyssey` (Kapal Dagang), `game-of-life-studio` (Sel), `double-pendulum-chaos` (Ayun)
  - [x] `sound-wave-lab` (Getar), `mastermind-codebreaker` (Kode)
- **Batch 4:**
  - [x] `nonogram-matrix` (Pola), `lights-out-grid` (Padam), `sokoban-warehouse` (Gudang), `tower-of-hanoi-speedrun` (Menara)
  - [x] `laser-mirror-labyrinth` (Pantul), `circuit-flow-connect` (Sirkuit), `hex-territory-capture` (Wilayah), `sliding-2048-plus` (Geser), `minesweeper-tactical` (Ranah)

### Tooling & tes

- [x] `scripts/wire-game.mjs`, `scripts/commit-game.mjs` (gate penuh: tsc seluruh repo, slop, kelas CSS, build, unit; menolak tree kotor)
- [x] `tests/e2e/games.spec.ts`: satu tes otomatis per game siap x desktop/mobile (error konsol, ukuran, overflow, kontrol minimal 24px) + regresi tata letak campur + rasio piksel kanvas untuk game ber-kanvas utama
- [x] `scripts/check-classes.mjs`: setiap kelas lokal di TSX game wajib punya selector CSS (cegah tombol tanpa gaya seperti kasus museum)

### Gate akhir per tahap

- [ ] `npm run typecheck`
- [ ] `npm run build`
- [ ] `npm audit --omit=dev`
- [ ] `npm run lint:slop`
- [ ] `npm run test:unit`
- [ ] `npm run test:e2e`
