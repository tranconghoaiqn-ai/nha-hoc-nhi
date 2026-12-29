/* Service worker: keeps the hub on the device so it opens without a network. Games keep their own service workers.
   tools/stamp.mjs rewrites BUILD and FILES; do not edit them by hand. */
const BUILD = "408c037052";
const FILES = ["./","art/cu-vui.svg","art/cu.svg","art/dong-co.svg","art/logo-co-tuong.svg","art/logo-co-vay.svg","art/logo-conhi.svg","art/logo-guitar.svg","art/logo-kana-nhi.svg","art/logo-ky-nang.svg","art/logo-nha.svg","art/logo-sudoku.svg","art/may.svg","art/rong.svg","art/san-choi.svg","chinh-sach.html","css/app.css","css/kid-art.css","css/ui-kit.css","fonts/baloo2-latin-ext.woff2","fonts/baloo2-latin.woff2","fonts/baloo2-vietnamese.woff2","fonts/fonts.css","games/co-tuong/co-tuong.css","games/co-tuong/co-tuong.js","games/co-tuong/index.html","games/co-tuong/xq-ai.js","games/co-tuong/xq-core.js","games/co-tuong/xq-lessons.js","games/co-tuong/xq-worker.js","games/co-vay/co-vay.css","games/co-vay/co-vay.js","games/co-vay/go-ai.js","games/co-vay/go-core.js","games/co-vay/go-lessons.js","games/co-vay/go-worker.js","games/co-vay/index.html","games/guitar/arrange-ui.js","games/guitar/audio.js","games/guitar/chords.js","games/guitar/core/arrange.js","games/guitar/core/backing.js","games/guitar/core/coach.js","games/guitar/core/gpimport.js","games/guitar/core/intro.js","games/guitar/core/lesson.js","games/guitar/core/music.js","games/guitar/core/patterns.js","games/guitar/core/pitch.js","games/guitar/core/poly.js","games/guitar/core/reading.js","games/guitar/core/rhythm.js","games/guitar/core/runs.js","games/guitar/core/sample.js","games/guitar/core/sheet.js","games/guitar/core/songbook.js","games/guitar/core/songstart.js","games/guitar/core/strum.js","games/guitar/core/synth.js","games/guitar/core/tabedit.js","games/guitar/core/tabscore.js","games/guitar/core/teach.js","games/guitar/core/theory.js","games/guitar/core/transcribe.js","games/guitar/core/vary.js","games/guitar/core/xlsx.js","games/guitar/cu.js","games/guitar/data/bai-mau.gp","games/guitar/edit-ui.js","games/guitar/guitar.css","games/guitar/index.html","games/guitar/lesson-ui.js","games/guitar/main.js","games/guitar/metro.js","games/guitar/practice.js","games/guitar/rec-ui.js","games/guitar/score-ui.js","games/guitar/seed.js","games/guitar/setup.js","games/guitar/shape-ui.js","games/guitar/song-ai.js","games/guitar/songs.js","games/guitar/sound-ui.js","games/guitar/start-ui.js","games/guitar/tab-player.js","games/guitar/teach-ui.js","games/guitar/teach.css","games/guitar/theory-ui.js","games/guitar/tuner.js","games/guitar/vary-ui.js","games/guitar/worklet.js","games/kit/course.js","games/kit/kit.css","games/kit/kit.js","games/ky-nang/beat.js","games/ky-nang/buddy.js","games/ky-nang/fx.js","games/ky-nang/index.html","games/ky-nang/kn-content.js","games/ky-nang/kn-content2.js","games/ky-nang/kn-content3.js","games/ky-nang/kn-course.js","games/ky-nang/kn-pop.js","games/ky-nang/ky-nang-2.js","games/ky-nang/ky-nang-3.js","games/ky-nang/ky-nang-4.js","games/ky-nang/ky-nang.css","games/ky-nang/ky-nang.js","games/ky-nang/motion.js","games/ky-nang/pose-core.js","games/ky-nang/voice.js","games/sudoku/index.html","games/sudoku/pro-bank.js","games/sudoku/pro-core.js","games/sudoku/pro.css","games/sudoku/pro.html","games/sudoku/pro.js","games/sudoku/sudoku-core.js","games/sudoku/sudoku.css","games/sudoku/sudoku.js","giay-phep.html","icons/apple-touch-icon.png","icons/favicon-32.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","index.html","js/config.js","js/core/catalog.js","js/core/faces.js","js/core/family.js","js/core/play-data.js","js/core/sensei.js","js/game/account.js","js/game/auth-ui.js","js/game/face-cam.js","js/game/face-store.js","js/game/face-ui.js","js/game/helpers.js","js/game/link.js","js/game/nav.js","js/game/parent.js","js/game/pin-reset.js","js/game/pinpad.js","js/game/play.js","js/game/pwa.js","js/game/screens.js","js/game/sensei-ui.js","js/game/start.js","js/game/storage.js","js/game/sync.js","js/vendor/supabase.min.js","manifest.webmanifest"];
const SHELL = "hub-shell-" + BUILD;
const LAZY = "hub-face-1.7.15", LAZY_MP = "hub-mediapipe-1.3.0", LAZY_AT = "hub-alphatab-1.9.0", LAZY_BP = "hub-basic-pitch-1.0.1";

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith("hub-shell-") && k !== SHELL) || (k.startsWith("hub-face-") && k !== LAZY) || (k.startsWith("hub-mediapipe-") && k !== LAZY_MP) || (k.startsWith("hub-alphatab-") && k !== LAZY_AT) || (k.startsWith("hub-basic-pitch-") && k !== LAZY_BP)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "skipWaiting") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  /* only this app's own folder: the games next to it are served by their own workers */
  if (!url.href.startsWith(self.registration.scope)) return;
  /* face library and models: fetched the first time face sign-in is used, then kept for offline use */
  /* MediaPipe pose (Sân Kỹ Năng): the same, fetched the first time a camera game starts */
  /* alphaTab (Guitar, Bản nhạc): the same, fetched the first time a score file is opened */
  /* Basic Pitch (Guitar, chép intro từ bản thu): the same, fetched the first time a recording is transcribed */
  const lazy = url.pathname.includes("/vendor/face-api/") ? LAZY : url.pathname.includes("/vendor/mediapipe/") ? LAZY_MP : url.pathname.includes("/vendor/alphatab/") ? LAZY_AT : url.pathname.includes("/vendor/basic-pitch/") ? LAZY_BP : null;
  if (lazy) {
    e.respondWith(caches.open(lazy).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  /* a folder address (games/sudoku/) is its index.html; any other unknown page falls back to the hub */
  const nav = req.mode === "navigate";
  e.respondWith(caches.match(req, { ignoreSearch: nav })
    .then(hit => hit || (nav && url.pathname.endsWith("/") ? caches.match(url.pathname + "index.html") : null))
    .then(hit => hit || (nav && url.href === self.registration.scope ? caches.match("./index.html") : null))
    .then(hit => hit || fetch(req)));
});
