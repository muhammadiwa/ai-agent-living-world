# AI Agent Living World — VM Rebuild (React + TypeScript + Three.js)

Bangun ulang baru di VM, BUKAN copy kode space Muse dan bukan repo Kantor-3D lama.

- Slice 1: scene eksterior (pulau, gedung kantor 4 lantai, CAFE, futsal,
  jalan melingkar 4 mobil + 4 bus, kamera orbit + preset Gedung/CAFE/Futsal).
- Slice 2: interior Lantai 1 creative agency — 10 meja berlabel, avatar 10 agent
  clone (Orka, Nara, Kira, Dewi, Sinta, Raka, Laras, Bima, Fajar, Galih),
  papan pipeline gaya n8n, panel status, dan API status nyata
  `window.livingWorld.setAgentStatus/setTeamStatus/getTeamStatus`
  (default semua idle; contoh status terlabel jelas [DEMO]).
- Slice 3: interior sederhana Lantai 2–4 dan POV jalan antar-lantai
  (toolbar L1–L4) melewati lantai antara; dari eksterior masuk lewat pintu
  utama dulu. Panel agent hanya tampil di L1. (Menara tangga dog-leg slice 3
  diganti lift kaca di slice 8.)
- Slice 4: 2 halte bus (Gerbang Utama dekat zebra cross + Taman Belakang)
  dengan shelter/sign/bangku dan antrian penumpang. Bus 2 arah (2 bus +
  2 mobil per arah/lajur) melambat, berhenti ~6 detik di halte arahnya,
  pintu depan/belakang geser membuka: 2 penumpang turun (halte gerbang
  menyeberang zebra -> gerbang -> plaza), 2 antrian naik, antrian terisi
  lagi oleh penumpang yang datang jalan kaki. Kendaraan di belakang
  mengantri dan mengalah di zebra cross. Audit timing programatis:
  `node scripts/audit-slice4.mjs` (setelah build).

- Slice 5: adopsi design/UI space dengan kode rebuild sendiri — token Plus
  Jakarta Sans, kaca krem, aksen oranye; HUD kartu judul LIVE + pil jam/fase/
  hitungan status nyata; rel ikon kiri (Gedung, Agent badge 10, Pipeline,
  Aktivitas, Pengaturan) yang semuanya berfungsi; panel agent avatar lingkaran
  + pil status 7 warna; panel Pipeline gelap ala n8n (node berwarna agent,
  badge status, loop REVISI QA, banner Human Approval) satu sumber status
  dengan papan dinding L1; log Aktivitas perubahan status; Pengaturan
  kualitas render + FPS terukur + reset idle + info integrasi jujur.
  Mobile: nav bawah berlabel, panel bottom-sheet, HUD menyusut.
- Slice 6: taman belakang di dalam jalan lingkar — kolam refleksi + air
  mancur animasi, gazebo segi delapan, bangku, pohon rindang, lampu taman,
  amphitheater outdoor kecil (panggung, layar, kursi melengkung), jalur
  pejalan kaki plaza/gedung -> taman -> halte belakang + papan petunjuk
  arah, preset kamera Taman. Mode waktu di Pengaturan: Siang/Senja/Malam
  dengan transisi halus, default Otomatis mengikuti jam nyata; malam
  menyalakan string lights CAFE/gazebo/amphitheater, lampu kolam/taman/
  jalan, sebagian jendela kantor, dan lampu kendaraan.

- Slice 7: agent idle beraktivitas di luar bergantian (maks 4 di luar,
  rotasi berkala + cooldown, berangkat bergantian lewat pintu utama/plaza/
  jalur pejalan kaki): duduk di kursi teras CAFE menghadap meja, duduk
  gazebo/bangku taman menghadap kolam, nonton amphitheater, main futsal
  berpasangan dengan bola dipassing, dan jaga gerbang berompi hi-vis.
  Avatar luar berlabel nama + dot status + cincin status; satu avatar
  terlihat (avatar meja disembunyikan saat di luar). HANYA idle: status
  berubah ke working/waiting/blocked/review/done/failed langsung memanggil
  agent pulang jalan cepat ke mejanya (pasangan futsal ikut pulang, bola
  hilang); kembali idle boleh keluar lagi pada rotasi berikutnya. Label
  lokasi tampil di panel agent, status nyata tetap Idle. Audit programatis
  idle-only + rotasi + regresi: `node scripts/audit-slice7.mjs`.

## Online
- GitHub Pages: https://muhammadiwa.github.io/ai-agent-living-world/
  (`index.html` mandiri di root, deploy from branch master; workflow
  `.github/workflows/pages.yml` juga disiapkan untuk build otomatis)

## Menjalankan
- `npm install`
- `npm run dev` → Vite dev server (HMR) untuk pengembangan
- `npm run build` → `tsc --noEmit` + Vite build single-file ke
  `dist/index.html` (mandiri, bisa dibuka langsung; salin ke root
  `index.html` untuk GitHub Pages)
- `npm start` → build + server lokal di http://localhost:4173
- `npm run screenshot` → render screenshot audit ke `docs/screenshots/`
- Audit programatis: `node scripts/audit-*.mjs` (setelah build)

## Struktur (migrasi modular 2026-12-15)
React hanya HUD/state; simulasi Three.js imperatif di modul TypeScript
(bukan React Three Fiber). Komunikasi engine <-> React lewat typed
bridge/store (`src/state/store.ts`), tanpa re-render per frame.

- `src/main.tsx`, `src/App.tsx` — entry + shell HUD
- `src/components/hud/` — TitleCard, ClockPill, IconRail, Toolbar,
  AgentPanel, PipelinePanel, ActivityPanel, SettingsPanel, MobileNav
- `src/state/store.ts` — external store HUD + UiBridge engine -> React
- `src/types.ts` — tipe publik (AgentStatus, UiBridge, EngineApi, WorldContext)
- `src/three/` — createWorld (orkestrasi urutan modul), engine
  (renderer/scene/kamera + cache material/geometri), timeMode, merge
  (gabung geometri statis), loop (tick + kualitas adaptif)
- `src/world/` — island, building, plaza, cafe, futsal, road, parking,
  garden, interior, upperFloors
- `src/agents/` — agents (meja/avatar/status), outdoor (idle di luar),
  pipelineBoard (papan dinding), pipelineData (layout bersama panel),
  status (API status nyata + fokus agent)
- `src/traffic/` — vehicles (lalu lintas bus/mobil), passengers
  (halte + penumpang naik/turun)
- `src/camera/camera.ts` — preset + mesin POV jalan
- `src/lift/` — lift (shaft/kabin/pintu), journey (perjalanan antar-lantai)
- `src/styles.css` — token + gaya HUD (adopsi UI space)
- `scripts/` — audit visual/programatis headless (Puppeteer)
- `docs/screenshots/` — screenshot audit per tahap (tracking visual)

Catatan tipe: batas publik (types/store/komponen/API) terketik penuh;
modul dunia hasil migrasi dari `main.js` memakai `WorldContext` sebagai
registry bersama dengan state mutable lewat `ctx.<nama>`, dan
`strict: false` di tsconfig selama pengetikan internal diperketat
bertahap per modul.

- Slice 8: area belakang diperlebar — sisi belakang jalan lingkar digeser ke
  pinggir pulau (mendekati tepi pasir), taman belakang diperluas (kolam
  refleksi lebih besar, gazebo/amphitheater/jalur digeser proporsional,
  halte belakang ikut pindah ke jalan baru). Jalan akses parkiran dari jalan
  lingkar sisi timur dengan palang merah-putih membuka-menutup; satu mobil
  ring sesekali berbelok masuk, parkir, lalu keluar bergabung lagi ke ring
  (kendaraan tetap 4 mobil + 4 bus, plaza tetap pejalan kaki, tidak ada
  rute yard). Tangga dihapus, diganti lift kaca: shaft kaca, kabin pintu
  geser, indikator lantai L1–L4, panel tombol. POV antar-lantai: jalan ke
  lobi lift -> pintu membuka -> masuk kabin -> pintu menutup -> kabin
  naik/turun smooth melewati lantai antara terlihat lewat kaca -> pintu
  membuka di lantai tujuan -> keluar ke ruangan. Audit:
  `node scripts/audit-slice8.mjs` (setelah build).

- Slice 9: akses parkiran didesain ulang seperti nyata — entrance tegak
  lurus 2 lajur sempit (masuk selatan, keluar utara) dengan apron beradius
  menyambung garis tepi jalan lingkar, curb + trotoar menerus dengan zebra
  dan dropped curb, pulau median dengan booth + sign PARKIR, palang
  merah-putih hanya menutup lajur masuk, stop line + rambu STOP, panah
  masuk/keluar, landscaping tepi entrance. Audit:
  `node scripts/audit-slice9.mjs` (setelah build).

- Slice 10: POV seperti orang berjalan — gait cycle dari jarak tempuh
  (bob vertikal 2x + sway lateral 1x per siklus, roll halus mengikuti,
  langkah memendek saat pelan/dekat pintu, hilang saat diam/di lift,
  mati di reduced-motion), kepala mendahului badan saat belok, lirikan
  halus ke titik menarik, akselerasi manusiawi, FOV jalan 68 yang
  melebar ke ~71,5 saat bergerak (fokus agent tetap sempit), napas +
  jeda mikro di lobi lift, mata ke indikator lalu pintu di kabin.
  Audit: `node scripts/audit-pov-walk.mjs` (setelah build).
