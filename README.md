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
- GitHub Pages BELUM aktif (per 2026-12-16 URL
  https://muhammadiwa.github.io/ai-agent-living-world/ masih 404).
  Yang sudah disiapkan: `index.html` mandiri di root + `.nojekyll`
  (deploy from branch master/root) dan workflow
  `.github/workflows/pages.yml` untuk build otomatis. Aktivasi butuh
  langkah manual pemilik repo: Settings → Pages → Deploy from a
  branch → master / (root). Sampai itu dilakukan, cara melihat hasil
  adalah build lokal (di bawah) atau file preview yang dibagikan.

## Menjalankan
- `npm install`
- `npm run dev` → Vite dev server (HMR) untuk pengembangan
- `npm run build` → `tsc --noEmit` + Vite build single-file ke
  `dist/index.html` (mandiri, bisa dibuka langsung; salin ke root
  `index.html` untuk GitHub Pages)
- `npm start` → build + server lokal di http://localhost:4173
- `npm run screenshot` → render screenshot audit ke `docs/screenshots/`
- `npm run check:strict` → `tsc -p tsconfig.strict.json` (subset modul
  yang sudah bersih strict, lihat Catatan tipe)
- Audit programatis: `node scripts/audit-*.mjs` (setelah build); semua
  audit exit nonzero saat ada cek gagal atau pageerror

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
`strict: false` di tsconfig utama selama pengetikan internal diperketat
bertahap per modul. `@types/three` 0.187 terpasang sejajar three 0.187.
Subset yang sudah bersih `strict` + `noImplicitAny` dicek
`npm run check:strict` (`tsconfig.strict.json`): types, contrast,
icons, pipelineData, dan src/three/{engine,merge,loop,timeMode}.
Modul lain (world/agents/traffic/camera/lift/createWorld, store)
belum masuk subset itu.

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

## Setelah slice 10 (2026-12-15/16)
- Performa tahap 1 (2026-12-15): cache material/geometri, gabung
  geometri statis per material (fasad per lantai terpisah agar bisa
  disembunyikan), zona interior per lantai, shadow terjadwal tiap
  2 frame, pixel ratio adaptif. Census view semua turun dari
  4.373 mesh / 6.749 draw call / 890.558 segitiga / 17 lampu menjadi
  1.414 mesh / 1.921 call / 560.158 segitiga / 9 lampu.
- Interior L1–L4 disamakan dengan space Muse (L1 Creative Agency,
  L2 Meeting & Workspace, L3 Focus & Library, L4 Boardroom & CEO),
  disesuaikan tinggi lantai 7.0 + skala avatar + celah partisi lobi
  lift; polish L2/L3 (meja baca komunal L3, konten layar monitor).
- Audit menu/full + perbaikan: tombol menu yang hilang di panel kecil,
  orbit mati selama POV/perjalanan lift, focus-trap sheet, kontras
  badge ≥4,5:1 + target sentuh ≥40px, FPS tidak me-render ulang HUD,
  spawn/despawn penumpang ditahan saat kamera menatap titiknya, yield
  berkelanjutan saat mobil parkir bergabung ke ring. Audit sisa 32 cek
  + menu 43 cek + migrasi PASS (2026-12-16).
- Wajah agent (2026-12-16): sebelumnya muka polos (bola kulit + rambut
  saja). Sekarang tiap agent punya wajah tekstur canvas pada patch bola
  melengkung (`src/agents/face.ts`, 1 mesh per avatar, canvas bersama
  meja + outdoor): mata + highlight, alis, hidung, mulut, blush, ciri khas
  per agent (warna iris, bulu mata, freckles, tahi lalat, kumis Bima,
  kacamata bertangkai Galih), dan ekspresi mengikuti status nyata
  (working fokus, waiting netral, blocked khawatir, review mikir,
  done senyum). Audit close-up `scripts/audit-face.mjs`.
- Wajah orang non-agent (2026-12-16): penumpang bus (antri/naik/turun/
  datang) kini berwajah dari pool bersama 8 varian x 2 mood
  (`peopleFaceMesh` di `face.ts`, canvas/material/geometri dibagi, 1 mesh
  per orang) dengan variasi rambut (bob/panjang/bun/topi), kacamata,
  jenggot, warna kulit/rambut, ekspresi tenang menunggu. Teras CAFE yang
  sebelumnya kosong kini ada 4 pengunjung duduk berpasangan menghadap meja
  (meja tengah tetap bebas untuk agent idle) + 1 server berapron memegang
  nampan dekat pintu, ekspresi santai. Orang di gazebo/taman/futsal/
  amphitheater/security adalah agent idle yang sudah berwajah. Audit
  `scripts/audit-people-face.mjs`.
- Sopir kendaraan (2026-12-16): 4 mobil + 4 bus kini punya figur sopir
  berwajah (pool `peopleFaceMesh` mood baru `driving` — fokus, tatapan ke
  depan) duduk di sisi kanan (setir kanan), tangan di setir, variasi
  rambut/kulit/pakaian; sopir bus berseragam, sebagian bertopi. Kaca
  kendaraan menjadi tembus pandang (sebelumnya opak, interior tak
  terlihat) dengan pilar jendela, dasbor, kursi penumpang/baris kursi bus
  kosong; badan bus kini hanya sampai sill jendela. Sopir + interior
  memakai 1 material vertex-color bersama sehingga ter-merge menjadi
  1 mesh + 1 wajah per kendaraan. Perilaku traffic/boarding tidak berubah.
  Audit `scripts/audit-driver.mjs`. Census view semua: 1.319 mesh,
  1.551 draw call, 693.718 segitiga, 9 lampu (sebelumnya 1.297 / 1.529 /
  645.170 / 9).
- Performa/kode tahap 2 (2026-12-16): avatar meja digabung per material
  di dalam grup avatarnya (278 → 90 mesh, toggle visible saat agent di
  luar tetap jalan), 42 droplet air mancur menjadi 1 InstancedMesh,
  `matrixAutoUpdate=false` untuk 1.415 node statis, tekstur papan tanda
  di-memoize + dibatasi lebar 1024 + anisotropy 4, alokasi per frame di
  loop dikurangi (cooldown kualitas adaptif, cek jam mode waktu 2x/detik,
  scratch palet blend), fallback `roundRect` browser lama, handler
  WebGL context lost/restored dengan snapshot kamera di sessionStorage,
  `@types/three` + subset strict (di atas), dan semua audit script
  exit nonzero saat gagal. Census view semua (`scripts/audit-perf.mjs`,
  headless SwiftShader): 1.185 mesh, 753 caster, 1.505 draw call,
  560.158 segitiga (geometri tidak berubah), 9 lampu.
- Environment lighting/IBL + kaca fasad (2026-12-17): `scene.environment`
  kini PMREM dari gradien langit yang sama dengan sky dome (+ cakram
  matahari/bulan + tanah di bawah horizon), digenerate sekali per palet
  siang/senja/malam saat init dan ditukar di tengah blend 2,6 detik;
  intensitas env di-lerp per palet (0,55/0,42/0,16) dan hemisphere
  diturunkan sebagai kompensasi. Pane jendela "menyala" (`litMat`) yang
  dulu kuning opak di semua mode — checkerboard kuning di fasad siang —
  kini warnanya ikut palet: siang kaca kebiruan pucat nyaris tanpa
  emissive, senja/malam tetap hangat menyala. Kaca fasad lebih metalik/
  halus agar memantulkan langit. Census view semua siang tidak berubah
  (1.338 mesh, 1.052 draw call, 400.824 segitiga, 9 lampu; audit
  `scripts/audit-env.mjs`, screenshot `68-env-before/after-*`).
- Menu hilang lagi di panel kecil (2026-12-17): regresi penambahan menu
  — rail 5→7 tombol jadi 346px (keluar layar di panel tinggi <=346,
  menabrak judul/toolbar di landscape pendek), toolbar 10 preset
  menyembunyikan Taman/L1-L4 di scroll horizontal tanpa scrollbar
  (lebar <=560), nav mobile 7 item memotong Pengaturan (lebar <=360).
  Fix: toolbar wrap/grid 5x2 di sempit, nav flex merata selalu muat,
  rail 2 kolom di landscape pendek + judul ringkas di sangat pendek.
  Audit baru `scripts/audit-viewport.mjs` 63 cek (rect+hit-test semua
  tombol di 15 ukuran 320x568..1600x1000 + klik asli ukuran ekstrem),
  audit menu 54 + migrasi PASS, screenshot `69-viewport-*`.

## Batas yang diketahui
- GitHub Pages belum aktif (lihat Online); `index.html` di root adalah
  hasil build yang di-refresh per tahap, bukan sumber.
- Kelancaran di perangkat pengguna belum terkonfirmasi setelah fix
  performa; angka census di atas dari headless SwiftShader, bukan FPS
  perangkat nyata. Langkah berikutnya bila masih tersendat: instancing
  avatar/pohon lebih jauh.
- Manuver masuk parkir hanya dicek aman di awal manuver; penumpang bus
  yang turun masih bisa muncul di pintu bila kamera berkemah di titik
  itu >1,2 detik; despawn lobi/taman dibatasi maks 20 detik.
- Ripple air mancur (3 mesh, opacity per ripple) belum di-instance;
  tekstur papan tanda dibatasi 1024px sehingga teks papan besar sedikit
  lebih lunak dari dekat.
- Modul dunia di luar subset strict masih `strict: false` dengan
  registry `ctx` bertipe longgar; status agent adalah status yang
  dilaporkan ke API `window.livingWorld`, bukan proses latar sendiri.
