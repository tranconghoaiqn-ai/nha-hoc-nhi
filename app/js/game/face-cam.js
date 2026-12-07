"use strict";
/* The camera and the face model, all on this device. face-api (vendor/face-api, MIT) and its three small models
   (about 7 MB) are fetched only the first time face sign-in is used, then kept offline by the service worker.
   No frame is stored or sent anywhere: each frame becomes 128 numbers (a descriptor) and the picture is dropped. */
const FaceCam = (() => {
  const BASE = "vendor/face-api/";
  let ready = null, stream = null;
  function script(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("load " + src)); document.head.append(s); });
  }
  /* loads the library and models once; resolves to the faceapi object */
  function load() {
    if (ready) return ready;
    ready = (async () => {
      if (!window.faceapi) await script(BASE + "face-api.js");
      const fa = window.faceapi;
      try { await fa.tf.setBackend("webgl"); } catch (e) { await fa.tf.setBackend("cpu"); }
      await fa.tf.ready();
      await Promise.all([fa.nets.tinyFaceDetector.loadFromUri(BASE + "model"), fa.nets.faceLandmark68Net.loadFromUri(BASE + "model"), fa.nets.faceRecognitionNet.loadFromUri(BASE + "model")]);
      return fa;
    })();
    ready.catch(() => { ready = null; });
    return ready;
  }
  const supported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.indexedDB && window.crypto && crypto.subtle);

  /* front camera into a <video>; resolves when frames arrive */
  async function start(video) {
    stop();
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    video.srcObject = stream; video.muted = true; video.playsInline = true;
    await video.play().catch(() => {});
    if (!video.videoWidth) await new Promise(r => video.addEventListener("loadeddata", r, { once: true }));
    return stream;
  }
  function stop() { if (stream) { for (const t of stream.getTracks()) t.stop(); stream = null; } }
  const running = () => !!stream;

  /* one frame (video, img or canvas) -> { count, desc?, box?, score? }. A descriptor only when exactly one clear face is
     in view and big enough; two children in front of the camera at once means "one at a time, please". */
  async function read(source, { minSize = 90 } = {}) {
    const fa = await load();
    const opts = new fa.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
    const all = await fa.detectAllFaces(source, opts).withFaceLandmarks().withFaceDescriptors();
    if (all.length !== 1) return { count: all.length };
    const one = all[0];
    const b = one.detection.box;
    if (Math.min(b.width, b.height) < minSize) return { count: 1, small: true, box: b };
    return { count: 1, desc: Array.from(one.descriptor), box: b, score: one.detection.score };
  }
  return { load, supported, start, stop, running, read };
})();
