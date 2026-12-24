"use strict";
/* Sân Kỹ Năng: the camera and the body tracker. Everything runs on the tablet: the picture is never saved or sent.
   MediaPipe Pose Landmarker (vendor/mediapipe, about 21 MB) is fetched the first time a camera game starts, then the
   hub's service worker keeps it for offline use. Usage metrics of the library are switched off (see its first line).
   Motion.start(video) -> { poses } frames to every listener: poses = screen landmarks (mirrored, see pose-core.js).
   Tests and the camera check can feed poses instead: Motion.fake() then Motion.feed(poses). */
const Motion = (() => {
  const BASE = new URL("../../vendor/mediapipe/", location.href).href;
  let landmarker = null, loading = null, stream = null, video = null, running = false, fake = false, raf = 0, numPoses = 1, lastVideoT = -1;
  const subs = new Set();
  const stats = { loadMs: 0, fps: 0, inferMs: 0, delegate: "", frames: 0, w: 0, h: 0, error: "" };
  let fpsN = 0, fpsT = 0;

  async function load(n) {
    if (landmarker && n === numPoses) return landmarker;
    if (landmarker && n !== numPoses) { await landmarker.setOptions({ numPoses: n }); numPoses = n; return landmarker; }
    if (loading) return loading;
    const t0 = performance.now();
    loading = (async () => {
      const mp = await import(BASE + "vision_bundle.esm.js");
      const files = await mp.FilesetResolver.forVisionTasks(BASE + "wasm");
      const opts = d => ({ baseOptions: { modelAssetPath: BASE + "pose_landmarker_lite.task", delegate: d }, runningMode: "VIDEO", numPoses: n,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
      try { landmarker = await mp.PoseLandmarker.createFromOptions(files, opts("GPU")); stats.delegate = "GPU"; }
      catch (e) { landmarker = await mp.PoseLandmarker.createFromOptions(files, opts("CPU")); stats.delegate = "CPU"; }
      numPoses = n; stats.loadMs = Math.round(performance.now() - t0);
      return landmarker;
    })();
    try { return await loading; } finally { loading = null; }
  }

  /* the camera; resolves once frames arrive. Throws Error("no-camera" | "denied" | "load") */
  async function start(v, { poses = 1 } = {}) {
    stop(); video = v; stats.error = ""; fake = false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("no-camera");
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    } catch (e) { stats.error = e.name || String(e); throw new Error(e && (e.name === "NotAllowedError" || e.name === "SecurityError") ? "denied" : "no-camera"); }
    v.srcObject = stream; v.muted = true; v.playsInline = true;
    await v.play().catch(() => {});
    try { await load(poses); } catch (e) { stats.error = String(e && e.message || e); stop(); throw new Error("load"); }
    running = true; lastVideoT = -1; prev = []; prevT = 0; fpsT = performance.now(); fpsN = 0;
    loop();
    return true;
  }
  function loop() {
    if (!running || fake) return;
    raf = requestAnimationFrame(loop);
    if (!video || video.readyState < 2 || video.currentTime === lastVideoT) return;
    lastVideoT = video.currentTime;
    const t = performance.now();
    let res;
    try { res = landmarker.detectForVideo(video, t); } catch (e) { stats.error = String(e && e.message || e); return; }
    stats.inferMs = Math.round(performance.now() - t); stats.w = video.videoWidth; stats.h = video.videoHeight;
    const poses = smooth((res && res.landmarks || []).map(lm => PoseCore.mirror(lm)), t);
    tick(t); emit(poses, t);
  }
  /* less jitter on slow cameras: each point moves part of the way to the new place; the faster the camera, the less
     smoothing (keeps jumps and claps quick). Matched by order, people sorted left to right. */
  let prev = [], prevT = 0;
  function smooth(poses, t) {
    const dt = prevT ? t - prevT : 33; prevT = t;
    const a = Math.min(1, Math.max(0.45, dt / 60));
    poses = poses.slice().sort((p, q) => p[0].x - q[0].x);
    const out = poses.map((lm, k) => { const o = prev[k]; if (!o || o.length !== lm.length || Math.abs(o[0].x - lm[0].x) > 0.25) return lm;
      return lm.map((p, i) => ({ x: o[i].x + (p.x - o[i].x) * a, y: o[i].y + (p.y - o[i].y) * a, z: p.z, visibility: p.visibility })); });
    prev = out; return out;
  }
  function tick(t) { stats.frames++; fpsN++; if (t - fpsT >= 1000) { stats.fps = Math.round(fpsN * 1000 / (t - fpsT)); fpsN = 0; fpsT = t; } }
  function emit(poses, t) { const a = aspect(); for (const f of subs) { try { f(poses, t, a); } catch (e) { console.error(e); } } }
  const aspect = () => fake ? 4 / 3 : (video && video.videoWidth ? video.videoWidth / video.videoHeight : 4 / 3);
  function stop() {
    running = false; cancelAnimationFrame(raf);
    if (stream) { for (const tr of stream.getTracks()) tr.stop(); stream = null; }
    if (video) { video.srcObject = null; }
  }
  const on = f => { subs.add(f); return () => subs.delete(f); };

  /* tests and demos: no camera, poses come from feed() */
  function startFake() { stop(); fake = true; running = true; stats.delegate = "fake"; return true; }
  function feed(poses, t = performance.now()) { if (!fake) return; tick(t); emit(poses, t); }

  /* what the child sees of themselves. colors: per segment key (aL, fL, ...) -> css colour (dance: how close the arm is).
     cartoon = an owl friend on the playground copies the child (buddy.js) and the picture is hidden; otherwise the
     picture shows, with a star on each hand. No bones: they frightened small children. */
  function draw(cv, poses, { colors = [] } = {}) {
    const g = cv.getContext("2d"), W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    (poses || []).forEach((lm, pi) => {
      const o = { look: pi ? "be2" : "be1", arms: colors[pi] || {}, happy: api.happy > performance.now() };
      const m = api.cartoon ? Buddy.draw(g, lm, W, H, o) : Buddy.mitts(g, lm, W, H, o);
      /* the cartoon head is bigger than a child's: the costume sits a little higher */
      const cl = m && api.cartoon ? lm.map((p, i) => i ? p : Object.assign({}, p, { y: p.y - m.T * 0.42 / H })) : lm;
      if (api.decorate) try { api.decorate(g, cl, W, H, pi); } catch (e) { console.error(e); }
    });
  }
  /* decorate(g, lm, W, H, personIndex): drawn over each child (the costumes of fx.js) */
  const api = { start, stop, on, draw, startFake, feed, stats, get running() { return running; }, get fake() { return fake; }, aspect, load, decorate: null, cartoon: false, happy: 0 };
  return api;
})();
