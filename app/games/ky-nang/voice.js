"use strict";
/* Sân Kỹ Năng: Cú's voice (Vietnamese and English, the voices already on the device), little sounds, and listening to
   the child. Listening only runs ON THE DEVICE (Web Speech API, processLocally): if the browser cannot recognise speech
   on the device, the app does not listen at all and the child uses the buttons. Nothing is recorded or sent. */
const Voice = (() => {
  let muted = false, voices = [];
  const load = () => { try { voices = speechSynthesis.getVoices(); } catch (e) { voices = []; } };
  if (typeof speechSynthesis !== "undefined") { load(); try { speechSynthesis.addEventListener("voiceschanged", load); } catch (e) {} }
  const pick = lang => {
    if (!voices.length) load();
    const want = lang === "vi" ? [/^vi/i] : [/^en-US/i, /^en-GB/i, /^en/i];
    for (const re of want) { const v = voices.find(x => re.test(x.lang) && /google|samsung|natural/i.test(x.name)) || voices.find(x => re.test(x.lang)); if (v) return v; }
    return null;
  };
  const quiet = () => new URLSearchParams(location.search).get("quiet") === "1";
  /* speak; resolves when done (or after a time based on the length, if the device never says it ended) */
  function say(text, lang = "en", { rate } = {}) {
    return new Promise(resolve => {
      const clean = String(text || "").replace(/[\u{1F300}-\u{1FAFF}☀-➿️]/gu, "").trim();
      if (!clean || muted || quiet() || typeof speechSynthesis === "undefined") return resolve(false);
      const v = pick(lang);
      if (!v && lang === "vi") return resolve(false);
      const u = new SpeechSynthesisUtterance(clean);
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-US";
      u.rate = rate || (lang === "en" ? 0.85 : 0.95);
      let done = false; const end = ok => { if (!done) { done = true; clearTimeout(t); resolve(ok); } };
      const t = setTimeout(() => end(true), 900 + clean.length * 90);
      u.onend = () => end(true); u.onerror = () => end(false);
      try { speechSynthesis.speak(u); } catch (e) { end(false); }
    });
  }
  const cancel = () => { try { speechSynthesis.cancel(); } catch (e) {} };
  const has = lang => !!pick(lang);

  /* little sounds */
  let ac = null;
  const ctx = () => { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.state === "suspended") ac.resume(); return ac; };
  function tone(freqs, { dur = 0.12, gap = 0.09, type = "sine", vol = 0.18 } = {}) {
    const a = ctx(); if (!a || muted) return;
    freqs.forEach((f, i) => {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * gap;
      o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
    });
  }
  const good = () => tone([660, 880, 1320], { dur: 0.18 });
  const bad = () => tone([330, 250], { type: "triangle", dur: 0.2, gap: 0.14 });
  const tick = () => tone([1200], { dur: 0.05, vol: 0.08 });
  const fanfare = () => tone([523, 659, 784, 1047], { dur: 0.25, gap: 0.12 });

  /* ---------- listening on the device ---------- */
  const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  /* "on-device" | "downloadable" | "none": only "on-device" is ever used */
  /* asked once per language: on some phones the check is slow and made the screen stutter when repeated */
  const canCache = {};
  function canListen(lang = "en-US") { return canCache[lang] || (canCache[lang] = check(lang)); }
  async function check(lang) {
    if (!SR) return "none";
    try {
      if (typeof SR.available === "function") {
        const a = await SR.available({ langs: [lang], processLocally: true });
        return a === "available" ? "on-device" : a === "downloadable" || a === "downloading" ? "downloadable" : "none";
      }
    } catch (e) {}
    return "none";
  }
  /* asks the browser to download the on-device speech pack (the browser may ask the user) */
  async function install(lang = "en-US") { delete canCache[lang]; try { return SR && typeof SR.install === "function" ? !!(await SR.install({ langs: [lang], processLocally: true })) : false; } catch (e) { return false; } }
  /* listen until stop(); onText(text, final) for every result. Returns stop() or null when on-device listening is not there */
  async function listen({ lang = "en-US", onText, continuous = true } = {}) {
    if ((await canListen(lang)) !== "on-device") return null;
    const r = new SR(); r.lang = lang; r.continuous = continuous; r.interimResults = true; r.maxAlternatives = 3;
    try { r.processLocally = true; } catch (e) { return null; }
    let on = true;
    r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) { const alts = Array.from(e.results[i]).map(x => x.transcript); onText && onText(alts.join(" | "), e.results[i].isFinal); } };
    r.onend = () => { if (on && continuous) { try { r.start(); } catch (e) {} } };
    r.onerror = e => { if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "language-not-supported") on = false; };
    try { r.start(); } catch (e) { return null; }
    return () => { on = false; try { r.stop(); } catch (e) {} };
  }
  /* is `word` in what the child said? loose: small children's English */
  function heard(text, word) {
    const norm = s => String(s).toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
    const t = " " + norm(text) + " ", w = norm(word);
    if (!w) return false;
    if (t.includes(" " + w + " ")) return true;
    const first = w.split(" ")[0]; return first.length >= 3 && t.includes(" " + first);
  }
  return { say, cancel, has, good, bad, tick, fanfare, tone, ctx, canListen, install, listen, heard, voices: () => voices, set muted(v) { muted = !!v; if (v) cancel(); }, get muted() { return muted; } };
})();
