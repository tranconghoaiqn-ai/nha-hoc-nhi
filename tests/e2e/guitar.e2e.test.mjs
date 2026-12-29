// Guitar AI Tutor inside the real hub, with a fake microphone that plays an A string (110 Hz) plucked every second:
// Ba mẹ chơi → PIN → pick Guitar; the tuner names the A string; the metronome clicks and the beat checker hears
// strums; a measured delay is kept per input; the song book imports an Excel file; a sheet changes key and capo.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { launch, findBrowser } from "./cdp.mjs";
import { serve } from "../../tools/serve.mjs";
import { sampleBook } from "../guitar-fixture.mjs";

const OUT = fileURLToPath(new URL("./out/", import.meta.url));
const FAKE = fileURLToPath(new URL("./fake-game/", import.meta.url));
const skip = !findBrowser() && "no Chrome/Edge found";
let srv, br, page;
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(expr, ms = 15000) {
  const t = Date.now();
  while (Date.now() - t < ms) { try { if (await page.eval(expr)) return true; } catch (e) {} await sleep(100); }
  throw new Error("timed out waiting for: " + expr);
}
const G = expr => `(() => { try { return $("gameFrame").contentWindow.eval(${JSON.stringify(expr)}); } catch (e) { return null; } })()`;
async function snap(name) { await sleep(450); /* let enter animations settle */ mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name + ".png", await page.shot()); }

/* 4 s of mono 48 kHz WAV: an A2 pluck (harmonics fading) at the start of every second */
function pluckWav(file) {
  const sr = 48000, n = sr * 4, data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const t = (i % sr) / sr; let v = 0;
    for (let h = 1; h <= 5; h++) v += Math.sin(2 * Math.PI * 110 * h * t + h) * (0.5 / h) * Math.exp(-t * (1.5 + h));
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * 0.6)) * 32000), i * 2);
  }
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8); h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(data.length, 40);
  writeFileSync(file, Buffer.concat([h, data]));
}

before(async () => {
  if (skip) return;
  mkdirSync(OUT, { recursive: true });
  const wav = OUT + "a-string.wav"; pluckWav(wav);
  srv = await serve(0, { "/kana-nhi/": FAKE, "/vuong-quoc-co-nhi/": FAKE });
  br = await launch(["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + wav]);
  page = br.page;
  page.on(m => { if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); });
  await page.size(1280, 800);
  await Promise.race([page.goto("http://localhost:" + srv.address().port + "/nha-hoc-nhi/"), sleep(5000)]);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete'");
  await page.eval(`(async () => { localStorage.setItem("nhaHocNhi.v1", JSON.stringify({ v: 1, children: [{ id: "cBin", name: "Bin", av: "🦊", games: ["conhi"], limit: 30 }], pin: null }));
    await Family.setPin(FAM, "1357"); location.reload(); return 1; })()`).catch(() => {});
  await sleep(1500);
  await until("typeof Parent !== 'undefined' && document.readyState === 'complete' && FAM.children.length === 1");
});
after(async () => { if (br) await br.close(); if (srv) srv.close(); });

test("Ba mẹ chơi → PIN → pick Guitar AI Tutor: it opens with no clock, microphone allowed in the frame", { skip }, async () => {
  await page.eval("(async () => { await Family.setPin(FAM, '1357'); FAM.cur = null; save(); Screens.openWho(); return 1; })()");
  await until("on('who')");
  await page.eval("$('grownBtn').click(); 1"); await until("$('pinPad').classList.contains('on')");
  for (const d of "1357") await page.eval(`Pin.press("${d}")`);
  await until("$('grownPick').classList.contains('on')");
  await snap("gt0-grown-pick");
  await page.eval("document.querySelector('[data-grown=guitar]').click(); 1");
  await until("on('play') && Play.grownUp && $('gameFrame').src.endsWith('games/guitar/')");
  assert.match(await page.eval("$('gameFrame').getAttribute('allow')"), /microphone/);
  assert.equal(await page.eval("$('playClock').hidden"), true);
  await until(G("typeof Tuner !== 'undefined' && document.documentElement.classList.contains('in-hub')"));
});

test("tuner: the fake microphone's A string is named A2, string 5, within a few cents", { skip, timeout: 30000 }, async () => {
  await page.eval(G("Tabs.show('tuner'); document.getElementById('micBtn').click(); 1"));
  /* the smoothed reading settles on the pluck within a few readings */
  await until(G("!!(Tuner.reading && Tuner.reading.note.name === 'A' && Math.abs(Tuner.reading.string.cents) < 4)"), 15000);
  const r = await page.eval(G("JSON.stringify(Tuner.reading)")), rd = JSON.parse(r);
  assert.equal(rd.note.octave, 2); assert.equal(rd.string.index, 1);
  assert.ok(Math.abs(rd.string.cents) < 4, "cents " + rd.string.cents);
  assert.match(await page.eval(G("document.getElementById('tnHint').textContent")), /dây 5 \(A2\)/);
  await sleep(600);
  await snap("gt1-tuner");
});

test("0.17: six strings at once: the plucked A string has its own needle, the others are not heard; a pluck is analysed for chord and strum", { skip, timeout: 30000 }, async () => {
  await page.eval(G("document.querySelector('#tnMode [data-mode=all]').click(); 1"));
  await until(G("Tuner.reading && Tuner.reading.poly && Tuner.reading.poly[1].cents != null && Math.abs(Tuner.reading.poly[1].cents) < 8"), 15000);
  const r = JSON.parse(await page.eval(G("JSON.stringify(Tuner.reading.poly)")));
  assert.equal(r[0].cents, null, "low E not heard"); assert.equal(r[2].cents, null, "D not heard");
  assert.equal(await page.eval(G("document.querySelectorAll('#polyBox .poly-row').length")), 6);
  await until(G("!!Tuner.heard"), 15000);
  assert.ok(await page.eval(G("Tuner.heard.chord && typeof Tuner.heard.chord.name === 'string'")));
  await snap("gt31-sau-day");
  await page.eval(G("document.querySelector('#tnMode [data-mode=one]').click(); 1"));
});

test("metronome: clicks on the audio clock, beat dots; the beat checker hears strums; trainer climbs", { skip, timeout: 30000 }, async () => {
  await page.eval(G("Tabs.show('metro'); document.querySelector('[data-style=ballad]').click(); 1"));
  assert.equal(await page.eval(G("M().bpm")), 72);
  await page.eval(G("document.getElementById('gradeOn').click(); 1"));
  await until(G("Grade.active()"));
  await page.eval(G("document.getElementById('metroBtn').click(); 1"));
  await until(G("Metro.met.clicks.length > 6"));
  await until(G("Grade.devs.length >= 2"), 12000);
  assert.match(await page.eval(G("document.getElementById('gradeInfo').textContent")), /cú · lệch trung bình \d+ ms/);
  await snap("gt2-metronome");
  await page.eval(G("document.getElementById('metroBtn').click(); 1"));
  /* speed trainer: from 60, +5 every bar, to 70 */
  await page.eval(G("Object.assign(TR(), { on: true, start: 60, target: 70, step: 5, bars: 1 }); M().bpm = 200; Metro.met.stop(); document.getElementById('metroBtn').click(); 1"));
  assert.equal(await page.eval(G("M().bpm")), 60);
  await until(G("M().bpm === 70"), 12000);
  await page.eval(G("document.getElementById('metroBtn').click(); TR().on = false; save(); 1"));
});

test("a measured delay is kept for this input and listed in Settings", { skip }, async () => {
  await page.eval(G("Calib.show({ ok: true, n: 16, latency: 134, spread: 6.5 }, 'auto'); 1"));
  assert.match(await page.eval(G("document.getElementById('calInfo').textContent")), /134 ms .* ✓ Đủ chính xác/);
  assert.equal(await page.eval(G("Mic.latency()")), 134);
  await page.eval(G("Tabs.show('setup'); 1"));
  await until(G("/134 ms ± 6.5 ms/.test(document.getElementById('latList').textContent)"));
  await snap("gt3-setup");
});

test("0.2.0: the learner's songs are there already; Cú plans today; a graded take opens the next level", { skip, timeout: 30000 }, async () => {
  assert.ok(await page.eval(G("DB.items.length")) > 100, "seeded from the sheet");
  assert.ok(await page.eval(G("DB.seeded === GSeed.v && DB.items.some(i => i.title === 'Lạ Lùng' && i.status === 'ok')")));
  await page.eval(G("Tabs.show('today'); 1"));
  assert.match(await page.eval(G("document.getElementById('tPlan').textContent")), /Kiểm tra trình độ/);
  await snap("gt8-today");
  /* placement: direction + questions, then 4 takes played perfectly through the test hook */
  await page.eval(G(`Runner.inject = plan => ({ hits: plan.expected.map(e => e.t + 0.012), readings: plan.expected.flatMap(e => e.midi ? [{ t: e.t + 0.1, midi: e.midi }, { t: e.t + 0.15, midi: e.midi }] : []) }); Place.open(); 1`));
  await page.eval(G("[...document.querySelectorAll('#placeBody .chip')].find(b => b.textContent === 'Đệm hát').click(); [...document.querySelectorAll('#placeBody .q-row')].forEach(r => r.querySelectorAll('.chip')[1].click()); 1"));
  await snap("gt9-placement");
  await page.eval(G("Changes.inject = () => 24; [...document.querySelectorAll('#placeBody .btn')].pop().click(); 1"));
  /* tuning: skipped here (the tuner test covers it) */
  assert.match(await page.eval(G("document.getElementById('placeBody').textContent")), /Lên dây đủ 6 dây/);
  await page.eval(G("[...document.querySelectorAll('#placeBody .btn')].pop().click(); 1"));
  for (let k = 0; k < 4; k++) {
    await page.eval(G("document.querySelector('#placeBody .btn.primary').click(); 1"));
    await until(G("/%/.test(document.querySelector('#placeBody p.small:last-child').textContent)"));
    await page.eval(G("[...document.querySelectorAll('#placeBody .btn')].pop().click(); 1"));
  }
  /* one minute of C-F changes (counted through the hook), then the songs already played */
  await page.eval(G("document.querySelector('#placeBody .btn.primary').click(); 1"));
  await until(G("/24 lần/.test(document.getElementById('placeBody').textContent)"));
  await page.eval(G("[...document.querySelectorAll('#placeBody .btn')].pop().click(); 1"));
  const chip = await page.eval(G("(() => { const b = document.querySelector('#placeBody .chip'); b.click(); return b.textContent; })()"));
  assert.equal(await page.eval(G(`DB.items.find(i => i.title === ${JSON.stringify("")} + document.querySelector('#placeBody .chip').textContent).status`)), "ok", chip);
  await page.eval(G("[...document.querySelectorAll('#placeBody .btn')].pop().click(); 1"));
  await until(G("!!DB.prog.placed"));
  assert.equal(await page.eval(G("GCoach.state(DB.prog, 'ballad', 4)")), "pass");
  assert.equal(await page.eval(G("DB.prog.skills.change.v")), 80, "measured 24/min beats the self answer");
  assert.equal(await page.eval(G("DB.prog.dir")), "dem");
  await page.eval(G("Place.close(); Today.draw(); 1"));
  assert.doesNotMatch(await page.eval(G("document.getElementById('tPlan').textContent")), /Kiểm tra trình độ/);
  /* Luyện: Bolero strum slow (level 3); a take with the up-strums missing fails and says so, a clean one passes and opens level 4 */
  await page.eval(G("Practice.openLevel('bolero', 3); 1"));
  assert.equal(await page.eval(G("GCoach.state(DB.prog, 'bolero', 4)")), "lock");
  await page.eval(G("Runner.inject = plan => plan.expected.filter(e => e.tok !== 'L').map(e => e.t); document.getElementById('pGo').click(); 1"));
  await until(G("!!Practice.last"));
  assert.match(await page.eval(G("document.getElementById('pComment').textContent")), /quạt lên/);
  assert.ok(await page.eval(G("document.querySelectorAll('#pSlots .slot.miss').length")) > 0);
  await page.eval(G("Runner.inject = plan => plan.expected.map(e => e.t + 0.02); document.getElementById('pGo').click(); 1"));
  await until(G("Practice.last && Practice.last.pass"));
  assert.equal(await page.eval(G("GCoach.state(DB.prog, 'bolero', 4)")), "open");
  assert.match(await page.eval(G("document.getElementById('pComment').textContent")), /Mở: Bolero cấp 4/);
  await snap("gt10-practice");
  /* Kỹ thuật: all open; listening to the pattern plays without errors */
  await page.eval(G("Practice.openLevel('tech', 3); document.getElementById('pListen').click(); 1"));
  assert.match(await page.eval(G("document.getElementById('pName').textContent")), /Palm \+ slap/);
  assert.equal(await page.eval(G("GCoach.state(DB.prog, 'tech', 6)")), "open");
  await page.eval(G("Changes.inject = () => 31; Changes.pair = Changes.PAIRS[1]; document.getElementById('chGo').click(); 1"));
  await until(G("/31 lần đổi/.test(document.getElementById('chInfo').textContent)"));
  assert.equal(await page.eval(G("DB.prog.changes['C-G'].best")), 31);
  await snap("gt12-tech");
  /* a song's path: style known, the rhythm step points at Luyện, ticking "full" moves the song to Tạm ổn */
  const id = await page.eval(G("DB.items.find(i => i.title === 'Vài lần đón đưa').id"));
  await page.eval(G(`Tabs.show('songs'); Songs.open(${JSON.stringify(id)}); 1`));
  assert.match(await page.eval(G("document.getElementById('sPlanHead').textContent")), /2\. Tập bài · \d\/\d/);
  assert.match(await page.eval(G("document.getElementById('sPlan').textContent")), /Luyện điệu Bossa nova/);
  await snap("gt11-song-path");
  /* Biểu diễn: 8 bars of the song's style at its tempo; 2 stars or more = played through, the song moves to Tạm ổn */
  await page.eval(G("document.getElementById('sBpm').value = 110; document.getElementById('sBpm').dispatchEvent(new Event('change')); Runner.inject = plan => plan.expected.map(e => e.t + 0.015); 1"));
  const perf = JSON.parse(await page.eval(G("Songs.perform().then(r => JSON.stringify({ stars: r.stars, n: r.n }))")));
  assert.equal(perf.stars, 3); assert.ok(perf.n > 20);
  assert.equal(await page.eval(G("Songs.cur.status + ',' + Songs.cur.bpm + ',' + !!Songs.cur.plan.full")), "ok,110,true");
  await page.eval(G("Runner.inject = null; Songs.back(); 1"));
  /* a real take from the fake microphone (one pluck a second): clicks scheduled, onsets heard and matched */
  const real = JSON.parse(await page.eval(G(`Runner.run({ melodic: false, slots: ["X","X","X","X"], meter: 4, sub: 1, bars: 2 }, 120).then(o => JSON.stringify({ n: o.res.n, hit: o.res.hit, extra: o.res.extra }))`)));
  assert.equal(real.n, 8); assert.ok(real.hit + real.extra >= 3, "plucks heard: " + JSON.stringify(real));
  await until(G("Takes.has"), 5000);
});

test("0.3.0: clean chords, a song's tab graded, quizzes, chord shapes and colour chords, singing the key", { skip, timeout: 30000 }, async () => {
  /* clean chords: F with string 2 heard a semitone low */
  await page.eval(G("Practice.openLevel('chord', 9); 1"));
  assert.ok(await page.eval(G("!!document.querySelector('#pShape svg.diagram')")));
  await page.eval(G("Runner.inject = plan => ({ hits: plan.expected.map(e => e.t), readings: plan.expected.flatMap((e, i) => [{ t: e.t + 0.1, midi: i === 4 ? e.midi - 1 : e.midi }, { t: e.t + 0.15, midi: i === 4 ? e.midi - 1 : e.midi }]) }); document.getElementById('pGo').click(); 1"));
  await until(G("/Dây 2 chưa vang/.test(document.getElementById('pComment').textContent)"));
  await snap("gt13-clean-chord");
  /* 0.26 Chạy ngón: the area is listed; the Am arpeggio in eighths (2 notes a click) played right passes */
  await page.eval(G("Runner.inject = null; Practice.openLevel('run', 1); 1"));
  /* 0.29: the level teaches: stage, the shape with fingers, both hands, mistakes, a speed ladder; marks under notes */
  assert.match(await page.eval(G("document.getElementById('pTeach').textContent")), /Giai đoạn 3\/8: Arpeggio hợp âm.*Tay trái.*gảy tiết kiệm.*Lỗi hay gặp.*Các bước tập/s);
  assert.ok(await page.eval(G("!document.getElementById('pTeach').hidden && document.querySelectorAll('#pTeach .teach-neck circle.dot').length >= 3 && document.querySelectorAll('#pTeach .teach-neck circle.root').length >= 1")));
  assert.equal(await page.eval(G("[...document.querySelectorAll('#pSlots .slot .mk')].slice(0, 3).map(x => x.textContent).join('|')")), "0 ↓|3 ↑|2 ↓");
  await page.eval(G("[...document.querySelectorAll('#pTeach .teach-ladder button')].find(b => /60%/.test(b.textContent)).click(); 1"));
  assert.equal(await page.eval(G("document.getElementById('pBpm').textContent")), "35");
  await page.eval(G("document.getElementById('pCard').scrollIntoView(); 1")); await snap("gt60-teach");
  await page.eval(G("[...document.querySelectorAll('#pTeach .teach-ladder button')].find(b => /Đúng tốc độ/.test(b.textContent)).click(); 1"));
  assert.ok(await page.eval(G("[...document.querySelectorAll('#pAreas h4')].some(h => /Solo: âm giai, arpeggio/.test(h.textContent))")));
  assert.ok(await page.eval(G("[...document.querySelectorAll('#pAreas button, #pAreas .chip, button')].some(b => /Arpeggio và chạy ngón/.test(b.textContent))")));
  assert.equal(await page.eval(G("Practice.ex.sub + ':' + Practice.ex.notes.length")), "2:11");
  assert.match(await page.eval(G("document.getElementById('pHow').textContent")), /2 nốt mỗi click/);
  await page.eval(G("Runner.inject = plan => ({ hits: plan.expected.map(e => e.t), readings: plan.expected.flatMap(e => [{ t: e.t + 0.08, midi: e.midi }, { t: e.t + 0.12, midi: e.midi }]) }); document.getElementById('pGo').click(); 1"));
  await until(G("DB.prog.levels['run:1'] && DB.prog.levels['run:1'].best >= 85"));
  assert.ok(await page.eval(G("DB.prog.ladder['run:1'] >= 1 && /✓ Đúng tốc độ/.test(document.getElementById('pTeach').textContent)")));
  await page.eval(G("Runner.inject = null; 1"));
  /* 0.27: the solo lessons are in the song book, with their tab and câu */
  assert.equal(await page.eval(G("DB.items.filter(i => i.from === 'app' && /^(Kỹ thuật solo|Câu solo mẫu)/.test(i.title) && GTabScore.parse(i.tab, { sub: 2 }).sections.length === 4).length")), 2);
  assert.match(await page.eval(G("document.getElementById('pHow').textContent")), /Câu solo mẫu La thứ/);
  /* a song's tab */
  const id = await page.eval(G("DB.items.find(i => i.title === 'Nỗi đau muộn màng').id"));
  const TAB = "e|-----0-----|\nB|---1---1---|\nG|-0-------0-|\nD|-----------|\nA|3----------|\nE|-----------|";
  await page.eval(G(`Tabs.show('songs'); Songs.open(${JSON.stringify(id)}); const t = document.getElementById('sTab'); t.value = ${JSON.stringify(TAB)}; t.dispatchEvent(new Event('input')); 1`));
  assert.match(await page.eval(G("document.getElementById('tabInfo').textContent")), /6 nốt/);
  await page.eval(G("Runner.inject = plan => ({ hits: plan.expected.map(e => e.t + 0.01), readings: plan.expected.flatMap(e => [{ t: e.t + 0.1, midi: e.midi }, { t: e.t + 0.15, midi: e.midi }]) }); document.getElementById('tabGo').click(); 1"));
  await until(G("/100%/.test(document.getElementById('tabResult').textContent)"));
  assert.equal(await page.eval(G("Songs.cur.tabBest + ',' + (DB.prog.skills.intro.v > 0)")), "100,true");
  await snap("gt14-tab");
  await page.eval(G("Runner.inject = null; Songs.back(); 1"));
  /* quizzes: answer 10 right */
  await page.eval(G("Tabs.show('ear'); 1"));
  for (let k = 0; k < 10; k++) { await until(G("Quiz.q && Quiz.n === " + k)); await page.eval(G("Quiz.answer(Quiz.q.answer); 1")); await sleep(50); if (k < 9) await page.eval(G("Quiz.next(); 1")); }
  await until(G("DB.prog.skills.harm && DB.prog.skills.harm.v === 100"));
  await snap("gt15-quiz");
  /* chord tab: shapes and colour chords; sing an A -> A / Am */
  await page.eval(G("Tabs.show('chords'); 1"));
  assert.ok(await page.eval(G("document.querySelectorAll('#kShapes svg.diagram').length")) >= 6);
  assert.match(await page.eval(G("document.getElementById('kColor').textContent")), /maj7/);
  /* 0.26.0: the last song opened sets the key (a sheet sounding Am, capo 2: the chart shows the Gm shapes held) */
  await page.eval(G(`const s = DB.items.find(i => i.id === ${JSON.stringify(id)}); s.sheet = "[Am]la [Dm]la [E7]la [Am]la"; s.capo = 2; save(); Tabs.show('songs'); Songs.open(s.id); Songs.back(); Tabs.show('chords'); 1`));
  assert.equal(await page.eval(G("document.getElementById('kRoot').value + document.getElementById('kMode').value")), "71");
  /* the last song opened sets the key, its chords are marked; another key by hand offers the way back */
  assert.match(await page.eval(G("document.getElementById('kSong').textContent")), /Theo bài Nỗi đau muộn màng: giọng Am, capo 2 nên bấm thế Gm/);
  assert.ok(await page.eval(G("document.querySelectorAll('#kChart .kc.in-song').length")) >= 2);
  await page.eval(G("const r = document.getElementById('kRoot'); r.value = (+r.value + 2) % 12; r.dispatchEvent(new Event('change')); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('#kChart .kc.in-song').length")), 0);
  await page.eval(G("document.querySelector('#kSong button').click(); 1"));
  assert.ok(await page.eval(G("document.querySelectorAll('#kChart .kc.in-song').length")) >= 2);
  await page.eval(G(`const s = DB.items.find(i => i.id === ${JSON.stringify(id)}); s.sheet = ""; s.capo = 0; save(); 1`));
  await page.eval(G("ChordsPlus.sing(Array(20).fill(57)); 1"));
  assert.match(await page.eval(G("document.getElementById('singInfo').textContent")), /giọng A .*Am/);
  await snap("gt16-chords-plus");
});

test("0.4.0: the 15-minute session, Hỏi Cú (rules without an account), the notebook; a child gets the 8 stages and the hub keeps the summary", { skip, timeout: 40000 }, async () => {
  await page.eval(G("Tabs.show('today'); document.getElementById('sessBtn').click(); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('#sessSteps .step').length")), 5);
  for (let k = 0; k < 4; k++) await page.eval(G("Cu.next(); 1"));
  await page.eval(G("Tabs.show('today'); 1"));
  await page.eval(G("Cu.next(); 1"));
  await until(G("/Hôm nay tập \\d+ phút/.test(document.getElementById('sessNote').textContent)"));
  await page.eval(G("[...document.querySelectorAll('#askChips .chip')][0].click(); 1"));
  await until(G("/Hôm nay:/.test(document.getElementById('askReply').textContent)"));
  /* the notebook fills up after takes with the same mistake */
  await page.eval(G("Runner.inject = plan => plan.expected.filter(e => e.tok !== 'L').map(e => e.t + 0.09); Practice.openLevel('ballad', 4); 1"));
  for (let k = 0; k < 3; k++) { await page.eval(G("Practice.go(); 1")); await sleep(150); }
  await page.eval(G("Runner.inject = null; Tabs.show('today'); 1"));
  assert.match(await page.eval(G("document.getElementById('noteBook').textContent")), /quạt lên/);
  /* the grown-up's map of the 7 areas plus rhythm reading; the 8 stages are for children only */
  assert.equal(await page.eval(G("document.querySelectorAll('#mapList .map-row').length")), 8);
  assert.equal(await page.eval(G("document.getElementById('stageCard').hidden")), true);
  /* speed ladder: Bolero level 3 was passed, so +5 goes above its tempo and the best tempo is kept */
  await page.eval(G("Practice.openLevel('bolero', 3); document.getElementById('pPlus').click(); document.getElementById('pPlus').click(); Runner.inject = plan => plan.expected.map(e => e.t + 0.01); document.getElementById('pGo').click(); 1"));
  await until(G("DB.prog.levels['bolero:3'].bpm === 60"));
  assert.match(await page.eval(G("document.getElementById('pSlow').textContent")), /nhanh nhất đã qua: 60 BPM/);
  await page.eval(G("Runner.inject = null; Tabs.show('today'); 1"));
  /* quick style tagging */
  await page.eval(G("Tabs.show('songs'); document.getElementById('tagBtn').click(); 1"));
  const before = await page.eval(G("DB.items.filter(i => i.kind === 'song' && !i.styles.length).length"));
  await page.eval(G("document.querySelector('#tagList .chip').click(); 1"));
  assert.equal(await page.eval(G("DB.items.filter(i => i.kind === 'song' && !i.styles.length).length")), before - 1);
  await page.eval(G("document.getElementById('tagClose').click(); Tabs.show('today'); 1"));
  await snap("gt17-today-cu");
  /* a child: Bin opens Guitar from the hub with ?child= */
  await page.eval("Play.leave(); 1"); await until("on('who')");
  /* the child mode is not in the catalog yet (grown-ups first); open it the way the hub would */
  await page.eval("(() => { const g = { id: 'guitar', source: 'guitar', name: 'Guitar AI Tutor', short: 'Guitar', path: './games/guitar/', icon: '🎸' }; CATALOG.GAMES.push(g); Play.open(g, FAM.children[0]); return 1; })()");
  await until(G("typeof Cu !== 'undefined' && DB.prog.kid === true"));
  assert.match(await page.eval(G("document.getElementById('stageHead').textContent")), /8 chặng · 0\/8/);
  assert.equal(await page.eval(G("DB.items.length")), 0, "the grown-up's song book is not seeded for a child");
  assert.match(await page.eval(G("document.getElementById('tPlan').textContent")), /Chặng 1: Làm quen/);
  await page.eval(G("Tabs.show('tuner'); 1"));
  assert.match(await page.eval(G("document.getElementById('strings').textContent")), /🐘/);
  /* a graded take as the child; the hub keeps the summary */
  await page.eval(G("Runner.inject = plan => plan.expected.map(e => e.t); Practice.openLevel('nhi', 1); Practice.go(); 1"));
  await until(G("Practice.last && Practice.last.pass"));
  await until("!!(Family.summary(FAM, 'guitar', FAM.children[0].id) && Family.summary(FAM, 'guitar', FAM.children[0].id).total === 8)");
  /* Hỏi Cú goes through the hub for a child; without an account the hub answers with its own rules */
  await page.eval(G("Tabs.show('today'); document.getElementById('askText').value = 'Con tập gì bây giờ?'; document.getElementById('askGo').click(); 1"));
  await until(G("!/đang nghĩ/.test(document.getElementById('askReply').textContent)"), 25000);
  await snap("gt18-kid");
  await page.eval(G("Runner.inject = null; 1"));
  await page.eval("Play.leave(); CATALOG.GAMES.pop(); 1"); await until("on('kid') || on('who')");
  /* back to Ba mẹ chơi for the rest */
  await page.eval("(async () => { Screens.openWho(); return 1; })()"); await until("on('who')");
  await page.eval("Play.openParent('games/guitar/'); 1");
  await until(G("typeof Cu !== 'undefined' && DB.prog.kid === false"));
});

test("0.12.0: variations of a style, the 4-bar editor, automatic variation kept after a pass, the bar-by-bar reading and practising the weak bar", { skip, timeout: 30000 }, async () => {
  await page.eval(G("Practice.openLevel('ballad', 3); 1"));
  assert.equal(await page.eval(G("document.getElementById('vCard').hidden")), false);
  assert.ok(await page.eval(G("document.querySelectorAll('#vLib .chip').length")) >= 6);
  assert.equal(await page.eval(G("document.querySelectorAll('#vGrid .vcell').length")), 32);
  /* paint: the X tool on bar 4's last off-beat, then save under a name */
  await page.eval(G("document.getElementById('vMore').open = true; [...document.querySelectorAll('#vTools .chip')].find(b => b.textContent === 'Đ').click(); document.querySelectorAll('#vGrid .vcell')[26].click(); 1"));
  assert.equal(await page.eval(G("VaryUi.cur.text.split(' ')[26]")), "Đ");
  await page.eval(G("document.getElementById('vName').value = 'Ballad chặn cuối'; document.getElementById('vSave').click(); 1"));
  assert.equal(await page.eval(G("DB.prog.vary.mine.ballad[0].name")), "Ballad chặn cuối");
  /* the main exercise is read bar by bar; bar 3 sloppy -> "Tập riêng ô nhịp 3" loads that bar into the editor, slower */
  await page.eval(G("Runner.inject = plan => plan.expected.filter(e => !(e.bar === 2 && e.tok === 'L')).map(e => e.t + 0.01); document.getElementById('pGo').click(); 1"));
  await until(G("document.querySelector('#pDetail .barchart') !== null"));
  assert.match(await page.eval(G("document.getElementById('pDetail').textContent")), /Ô nhịp 3 yếu nhất/);
  /* 0.15.0: Cú AI reads the score sheet; without a family account it says so and the rule-based points stay */
  await page.eval(G("[...document.querySelectorAll('#pDetail button')].find(b => /Cú thẩm định/.test(b.textContent)).click(); 1"));
  await until(G("/chưa dùng được/.test(document.querySelector('#pDetail .ai-note').textContent)"));
  await page.eval(G("[...document.querySelectorAll('#pDetail button')].find(b => /Tập riêng/.test(b.textContent)).click(); 1"));
  assert.match(await page.eval(G("VaryUi.cur.name")), /Tập riêng ô nhịp 3/);
  assert.ok(await page.eval(G("VaryUi.bpm < 54")));
  /* automatic variation: a passed take keeps it in the learner's library */
  await page.eval(G("[...document.querySelectorAll('#vLib .chip')][0].click(); document.getElementById('vAuto').click(); 1"));
  assert.equal(await page.eval(G("VaryUi.cur.src")), "auto");
  await page.eval(G("Runner.inject = plan => plan.expected.map(e => e.t + 0.01); document.getElementById('vGo').click(); 1"));
  await until(G("DB.prog.vary.mine.ballad.length === 2"));
  assert.match(await page.eval(G("document.getElementById('vResult').textContent")), /Đã giữ mẫu này/);
  /* rotation: 16 bars */
  await page.eval(G("document.getElementById('vRot').click(); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('#vGrid .vcell').length")), 128);
  await page.eval(G("Runner.inject = plan => plan.expected.map(e => e.t + (e.bar > 10 ? 0.07 : 0.005)); document.getElementById('vGo').click(); 1"));
  await until(G("document.querySelector('#vDetail .barchart') !== null"));
  assert.equal(await page.eval(G("document.querySelectorAll('#vDetail .bc').length")), 16);
  await snap("gt20-bien-tau");
  /* not for scales */
  await page.eval(G("Runner.inject = null; Practice.openLevel('scale', 1); 1"));
  assert.equal(await page.eval(G("document.getElementById('vCard').hidden")), true);
});

test("0.13.0: a whole chord page pasted into a new song, Cú's analysis and plan, playing along the chord chart", { skip, timeout: 30000 }, async () => {
  const PAGE = "Trang chủ  Đăng nhập\nHợp âm Chiều Mưa\nĐiệu: Bolero\nTone: Bm\n999 lượt xem\nPhiên khúc\nBm          Em\nChiều nay mưa rơi\nF#7            Bm\nem đi qua phố\nĐK:\n[G]Mưa [D]rơi [Em]trên [F#7]phố [Bm]xưa\nBình luận";
  await page.eval(G("Tabs.show('songs'); document.getElementById('addBtn').click(); document.getElementById('pasteBtn').click(); 1"));
  assert.equal(await page.eval(G("document.getElementById('pasteBox').hidden")), false);
  await page.eval(G("document.getElementById('pasteText').value = " + JSON.stringify(PAGE) + "; document.getElementById('pasteGo').click(); 1"));
  await until(G("Songs.cur && Songs.cur.title === 'Chiều Mưa'"));
  assert.deepEqual(await page.eval(G("Songs.cur.styles")), ["Bolero"]);
  assert.match(await page.eval(G("Songs.cur.sheet")), /\[Bm\]Chiều nay \[Em\]mưa rơi/);
  const info = await page.eval(G("document.getElementById('sInfo').textContent"));
  assert.match(info, /Bm \(trang ghi\)/); assert.match(info, /Thế khó/); assert.match(info, /Điệp khúc/);
  const steps = await page.eval(G("[...document.querySelectorAll('#sPlan .step b')].map(b => b.textContent).join(' | ')"));
  assert.match(steps, /capo|Tập hợp âm khó/); assert.match(steps, /Đệm theo bảng hợp âm ở 55 BPM/);
  await page.eval(G("[...document.querySelectorAll('#sInfo button')].find(b => /Hỏi Cú cách tập/.test(b.textContent)).click(); 1"));
  await until(G("/chưa dùng được/.test(document.querySelector('#sInfo .ai-note').textContent)"));
  /* play along the chorus */
  await page.eval(G("[...document.querySelectorAll('#sInfo button')].filter(b => /Đệm đoạn này/.test(b.textContent)).pop().click(); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('#alongGrid .along-chord').length")), 5);
  await page.eval(G("Runner.inject = plan => plan.expected.map(e => e.t + 0.01); document.getElementById('alongGo').click(); 1"));
  await until(G("Songs.cur.along && Songs.cur.along.best === 100"));
  assert.match(await page.eval(G("document.getElementById('alongResult').textContent")), /100% ở 55 BPM/);
  await snap("gt21-dan-bai-phan-tich");
  /* 0.14.0: Cú makes an intro on the end of the chorus, as a melody; it fills the tab box and is graded note by note */
  assert.equal(await page.eval(G("document.getElementById('introGen').hidden")), false);
  assert.match(await page.eval(G("document.getElementById('inLoops').textContent")), /4 hợp âm cuối điệp khúc: D – Em – F#7 – Bm/);
  await page.eval(G("[...document.querySelectorAll('#inLoops .chip')].find(b => /điệp khúc/.test(b.textContent)).click(); [...document.querySelectorAll('#inKinds .chip')].find(b => b.textContent === 'Giai điệu + bass').click(); document.getElementById('inMake').click(); 1"));
  await until(G("Songs.cur.tabGen && Songs.cur.tabGen.kind === 'melody'"));
  assert.match(await page.eval(G("document.getElementById('sTab').value")), /^e\|/);
  assert.equal(await page.eval(G("document.querySelectorAll('#tabSlots .slot').length")), 32);
  await page.eval(G("Runner.inject = plan => ({ hits: plan.expected.map(e => e.t + 0.01), readings: plan.expected.flatMap(e => [{ t: e.t + 0.1, midi: e.midi }, { t: e.t + 0.15, midi: e.midi }]) }); document.getElementById('tabGo').click(); 1"));
  await until(G("Songs.cur.tabBest === 100"));
  assert.ok(await page.eval(G("[...document.querySelectorAll('#sPlan .step.done b')].some(b => /intro|đoạn dạo/.test(b.textContent))")));
  await page.eval(G("document.getElementById('introGen').scrollIntoView(); 1"));
  await snap("gt22-tao-intro");
  await page.eval(G("Runner.inject = null; Songs.back(); 1"));
});

test("0.21.0: recording check saves how to listen; Cú's song card from a title only; Cú sorts the song book", { skip, timeout: 40000 }, async () => {
  /* the check, fed a faint take: the bite with an auto floor is chosen, delay saved for this input with its settings */
  await page.eval(G("Tabs.show('metro'); 1"));
  assert.match(await page.eval(G("document.getElementById('chkCard').textContent")), /30 đến 50 cm/);
  const res = await page.eval(G(`(() => {
    const clicks = Array.from({ length: 12 }, (_, i) => 3 + i * 0.75), fr = [], q = [];
    for (let t = 0; t < 13; t += 0.00267) { let e = 0.0016, h = 0.0003; for (const c of clicks) if (t >= c + 0.15) { const a = Math.exp(-(t - c - 0.15) * 5); e += 0.004 * a; h += 0.0036 * Math.exp(-(t - c - 0.15) * 40) + 0.0002 * a; } fr.push({ t, e, h }); }
    for (let t = 0; t < 2; t += 0.00267) q.push({ t, e: 0.0016, h: 0.0003 });
    const r = GRhythm.tune(fr, clicks, { quiet: q }); Check.show(r, fr, q); return JSON.stringify(r); })()`));
  const r = JSON.parse(res);
  assert.equal(r.ok, true); assert.ok(Math.abs(r.latency - 150) <= 10, r.latency);
  assert.match(await page.eval(G("document.getElementById('chkInfo').textContent")), /Nghe được 1[12]\/12/);
  assert.equal(await page.eval(G("Mic.hear().key")), r.key);
  assert.equal(await page.eval(G("DB.set.lat[Mic.latKey()].mode")), "check");
  /* a take that missed most strokes offers the check */
  await page.eval(G("Runner.inject = plan => plan.expected.slice(0, 2).map(e => e.t); Practice.openLevel('ballad', 1); document.getElementById('pGo').click(); 1"));
  await until(G("/Kiểm tra thu âm/.test(document.getElementById('pComment').textContent)"));
  await page.eval(G("Runner.inject = null; 1"));

  /* a song with only its title: Cú's card fills style, tempo, chords of each section, intro; patterns go to Biến tấu */
  await page.eval(G(`Hub.song.inject = b => b.task === "tag" ? { tags: b.titles.map((t, i) => ({ i, style: i % 2 ? "Ballad" : "Rumba", bpm: 90, level: 1 + i % 5, sure: 0.8 })) }
    : { web: b.web, song: { style: "Bolero", why: "Bài buồn, chậm.", bpm: 64, key: "Am", capo: 0, level: 2, sure: 0.8, pick: "B 3 2 1 B 1 2 3", strum: "B - X L Đ - X L", feel: "Phiên khúc rải, điệp khúc quạt.",
      sections: [{ name: "Phiên khúc", chords: ["Am", "Dm", "E7", "Am", "Am", "Dm", "G", "C"] }, { name: "Điệp khúc", chords: ["Dm", "G", "C", "Am", "Dm", "E7", "Am"] }],
      intro: { chords: ["Dm", "E7", "Am"], how: "rải chậm" }, steps: ["Tập rải Bolero 55 BPM", "Đổi Dm – E7"], sources: ["https://hopamchuan.com/song/1/noi-dau-muon-mang"] } };
    Tabs.show('songs'); document.getElementById('addBtn').click(); Songs.cur.title = "Nỗi đau muộn màng"; save(); Songs.open(Songs.cur.id); 1`));
  assert.equal(await page.eval(G("document.getElementById('sAiCard').hidden")), false);
  await page.eval(G("document.getElementById('aiWeb').click(); 1"));
  await until(G("Songs.cur.ai && Songs.cur.ai.web === true && /Bolero/.test(document.getElementById('aiOut').textContent)"));
  assert.deepEqual(await page.eval(G("Songs.cur.styles")), ["Bolero"]);
  assert.equal(await page.eval(G("Songs.cur.bpm")), 64);
  assert.match(await page.eval(G("Songs.cur.chart")), /Phiên khúc:\n\[Am\] \[Dm\] \[E7\] \[Am\]/);
  assert.equal(await page.eval(G("Songs.cur.sheet")), "");
  assert.ok(await page.eval(G("Songs.cur.links.includes('https://hopamchuan.com/song/1/noi-dau-muon-mang')")));
  const steps = await page.eval(G("[...document.querySelectorAll('#sPlan .step b')].map(b => b.textContent).join(' | ')"));
  assert.match(steps, /Đệm theo bảng hợp âm/); assert.match(steps, /intro/i);
  assert.match(await page.eval(G("document.getElementById('inLoops').textContent")), /Intro Cú gợi ý: Dm – E7 – Am/);
  await snap("gt24-cu-soan-bai");
  await page.eval(G("[...document.querySelectorAll('#aiOut button')].find(b => /Tập mẫu này/.test(b.textContent)).click(); 1"));
  await until(G("Tabs.current() === 'luyen' && VaryUi.cur && VaryUi.cur.text.startsWith('B 3 2 1 B 1 2 3')"));
  assert.equal(await page.eval(G("VaryUi.bpm")), 50);
  /* without an account: a clear message, nothing changed */
  await page.eval(G("Hub.song.inject = () => ({ error: 'off' }); Tabs.show('songs'); Songs.open(Songs.cur ? Songs.cur.id : DB.items[DB.items.length - 1].id); document.getElementById('aiGo').click(); 1"));
  await until(G("/tài khoản gia đình/.test(document.getElementById('aiOut').textContent)"));
  assert.equal(await page.eval(G("Songs.cur.ai.style")), "Bolero");
  /* Cú sorts the book: every song gets a style guess, tempo and level; "next" order puts easy, started songs first */
  await page.eval(G(`Hub.song.inject = b => ({ tags: b.titles.map((t, i) => ({ i, style: i % 2 ? "Ballad" : "Rumba", bpm: 90, level: 1 + i % 5, sure: 0.8 })) }); Songs.back(); 1`));
  await page.eval(G("SongAi.tagAll(); 1"));
  await until(G("document.getElementById('fSort').value === 'next' && !document.getElementById('aiTagBtn').disabled"));
  assert.ok(await page.eval(G("DB.items.filter(i => i.kind === 'song' && !i.ai).every(i => i.tag && i.tag.level)")));
  assert.match(await page.eval(G("document.getElementById('list').textContent")), /độ khó \d\/5/);
  await page.eval(G("document.getElementById('fSort').value = 'easy'; document.getElementById('fSort').dispatchEvent(new Event('input')); 1"));
  const lv = await page.eval(G("JSON.stringify([...document.querySelectorAll('#list .item')].map(r => GCoach.songLevel(DB.items.find(i => i.id === r.dataset.id))).filter(Boolean))"));
  const arr = JSON.parse(lv); assert.deepEqual(arr, arr.slice().sort((a, b) => a - b));
  await page.eval(G("Hub.song.inject = null; DB.set.songSort = ''; document.getElementById('fSort').value = ''; save(); 1"));
  /* the real path to the hub (no inject): the frame reaches the hub's Cú through window.HubAI and says why it can't */
  assert.equal(await page.eval("typeof window.HubAI.song"), "function");
  assert.equal(await page.eval(G("Hub.song({ task: 'tag', titles: ['x'] }).then(r => window.__r = r); 1")), 1);
  await until(G("window.__r && window.__r.error === 'signed-out'"));
  await page.eval("window.__hs = HubAI.state; window.__hg = HubAI.song; HubAI.state = () => 'on'; HubAI.song = async b => ({ tags: [{ i: 0, style: 'Valse', bpm: 120, level: 2, sure: 0.9 }], echo: b.task }); 1");
  await page.eval(G("window.__r = null; Hub.song({ task: 'tag', titles: ['x'] }).then(r => window.__r = r); 1"));
  await until(G("window.__r && window.__r.echo === 'tag'"));
  await page.eval("HubAI.state = window.__hs; HubAI.song = window.__hg; 1");
});

test("0.22: Đọc tiết tấu: notes on a staff with counts, graded note by note, next level opens; tap pad", { skip, timeout: 30000 }, async () => {
  await page.eval(G("Tabs.show('luyen'); window.scrollTo(0, 0); 1"));
  await page.eval(G("Practice.openLevel('doc', 1); 1"));
  assert.equal(await page.eval(G("document.getElementById('pRead').hidden")), false);
  assert.ok(await page.eval(G("document.querySelectorAll('#pReadSvg .tok').length")) >= 12);
  assert.match(await page.eval(G("document.getElementById('pHow').textContent")), /Lặng đen/);
  /* every note on time except the first: one red, the rest green; 1 miss of ~14 still passes */
  await page.eval(G("Runner.inject = plan => plan.expected.slice(1).map(e => e.t + 0.01); document.getElementById('pGo').click(); 1"));
  await until(G("document.querySelectorAll('#pReadSvg .tok.miss').length === 1"));
  assert.ok(await page.eval(G("document.querySelectorAll('#pReadSvg .tok.good').length")) >= 10);
  assert.equal(await page.eval(G("GCoach.state(DB.prog, 'doc', 2)")), "open");
  /* level 6, syncopation; a new exercise from "Bài khác" */
  await page.eval(G("Practice.openLevel('doc', 6); 1"));
  const before = await page.eval(G("Practice.ex.text"));
  await page.eval(G("document.getElementById('pReadNew').click(); 1"));
  assert.notEqual(await page.eval(G("Practice.ex.text")), before);
  await page.eval(G("document.getElementById('pName').scrollIntoView(); 1"));
  await snap("gt25-doc-tiet-tau");
  /* tapping: the pad shows during the take; Dừng stops it */
  await page.eval(G("Runner.inject = null; Practice.openLevel('doc', 1); document.getElementById('pTapOn').click(); document.getElementById('pGo').click(); 1"));
  await until(G("!document.getElementById('pTapPad').hidden"));
  await page.eval(G("document.getElementById('pTapPad').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); 1"));
  assert.equal(await page.eval(G("Runner.busy")), true);
  await page.eval(G("document.getElementById('pGo').click(); 1"));
  await until(G("!Runner.busy && document.getElementById('pTapPad').hidden"));
  await page.eval(G("document.getElementById('pTapOn').click(); Tabs.show('today'); 1"));
});

test("0.12: tab player: sample intro with techniques, strip + neck + chord + câu run on the audio clock, graded take colours notes, one câu looped", { skip, timeout: 40000 }, async () => {
  await page.eval(G("Tabs.show('songs'); Songs.open(DB.items.find(i => i.kind === 'song').id); document.getElementById('tabSample').click(); 1"));
  await until(G("!document.getElementById('tpStage').hidden && TabPlayer.score && TabPlayer.score.notes.length === 28"));
  assert.match(await page.eval(G("document.getElementById('tabInfo').textContent")), /28 nốt · 4 câu · 3 nốt luyến\/vuốt/);
  assert.equal(await page.eval(G("document.getElementById('tpSecName').textContent")), "CÂU 1");
  assert.equal(await page.eval(G("document.getElementById('tpChordName').textContent")), "Am");
  /* drag the strip to the slide in câu 2: Em is next, the neck lights the slide */
  await page.eval(G("TabPlayer.cursorAt = 4.6; 1"));
  assert.equal(await page.eval(G("document.getElementById('tpSecName').textContent")), "CÂU 2");
  assert.match(await page.eval(G("document.getElementById('tpNext').textContent")), /Em/);
  /* play: the cursor moves with the audio clock, then stops by itself */
  await page.eval(G("document.getElementById('tpSpeed').value = '1.2'; document.getElementById('tpSpeed').dispatchEvent(new Event('change')); TabPlayer.cursorAt = 0; TabPlayer.play(); 1"));
  await sleep(2500);
  const c1 = await page.eval(G("TabPlayer.cursor"));
  assert.ok(c1 > 0.5, "cursor moved: " + c1);
  await snap("gt26-tab-player");
  await page.eval(G("TabPlayer.stop(); document.getElementById('tpSpeed').value = '1'; document.getElementById('tpSpeed').dispatchEvent(new Event('change')); 1"));
  /* graded take: legato notes are not expected as strums (25 of 28) and get the colour of their first note */
  await page.eval(G("Runner.inject = plan => ({ hits: plan.expected.filter((e, k) => k !== 3).map(e => e.t + 0.01), readings: plan.expected.flatMap(e => [{ t: e.t + 0.1, midi: e.midi }, { t: e.t + 0.15, midi: e.midi }]) }); document.getElementById('tabGo').click(); 1"));
  await until(G("/%/.test(document.getElementById('tabResult').textContent)"));
  assert.equal(await page.eval(G("document.querySelectorAll('#tabSlots .slot').length")), 25);
  assert.match(await page.eval(G("document.getElementById('tabResult').textContent")), /9[0-9]%|100%/);
  /* one câu looped: only that câu is graded */
  await page.eval(G("document.getElementById('tpLoop').checked = true; document.getElementById('tpLoop').dispatchEvent(new Event('change')); TabPlayer.cursorAt = 4.2; document.getElementById('tabGo').click(); 1"));
  await until(G("/một câu/.test(document.getElementById('tabResult').textContent)"));
  await page.eval(G("Runner.inject = null; document.getElementById('tpLoop').checked = false; document.getElementById('tpLoop').dispatchEvent(new Event('change')); 1"));
  /* the delay drift note: two takes late by 50 ms */
  const res = { hit: 10, n: 10, lean: 50 };
  await page.eval(G("Drift.after(" + JSON.stringify(res) + "); Drift.after(" + JSON.stringify(res) + "); 1"));
  assert.match(await page.eval(G("document.getElementById('notice').textContent")), /Chỉnh độ trễ \+50 ms/);
  await page.eval(G("document.querySelector('#notice .btn.primary').click(); 1"));
  assert.ok(await page.eval(G("DB.set.lat[Mic.latKey()].ms >= 50")));
});

test("0.13: Bản nhạc: the sample .gp opens with alphaTab (staff + tab, 2 tracks, mute/solo/volume), picked bars go to the tab player", { skip, timeout: 60000 }, async () => {
  await page.eval(G("Tabs.show('songs'); Songs.open(DB.items.find(i => i.kind === 'song').id); ScoreUi.sample(Songs.cur); 1"));
  await until(G("!document.getElementById('scoreView').hidden && ScoreUi.score && ScoreUi.score.tracks.length === 2"), 30000);
  await until(G("document.querySelectorAll('#svScore svg').length > 0 && /ô nhịp/.test(document.getElementById('svInfo').textContent)"), 30000);
  assert.equal(await page.eval(G("document.querySelectorAll('#svTracks .sv-track').length")), 2);
  assert.match(await page.eval(G("document.getElementById('svInfo').textContent")), /8 ô nhịp · 66 BPM · đang xem: Guitar/);
  assert.equal(await page.eval(G("Songs.cur.score.name")), "bai-mau.gp");
  /* alphaTab draws its own attribution into the staff lines of longer scores (over 10 bars); the app never hides it */
  /* mute the bass, solo off, volume of the guitar */
  await page.eval(G("document.querySelectorAll('#svTracks .sv-track')[1].querySelector('button.btn.tiny').click(); 1"));
  assert.equal(await page.eval(G("ScoreUi.score.tracks[1].playbackInfo.isMute")), true);
  /* the sound font loads and the player runs */
  await until(G("/Nghe/.test(document.getElementById('svPlay').textContent)"), 30000);
  await page.eval(G("document.getElementById('svPlay').click(); 1"));
  await sleep(1500);
  assert.ok(await page.eval(G("ScoreUi.api.tickPosition > 0")), "player moved");
  await snap("gt27-ban-nhac");
  await page.eval(G("document.getElementById('svStop').click(); 1"));
  /* tab only view */
  await page.eval(G("document.getElementById('svView').value = 'tab'; document.getElementById('svView').dispatchEvent(new Event('change')); 1"));
  /* bars 3-4 (câu 2) to the tab player */
  await page.eval(G("ScoreUi.select(3, 4); document.getElementById('svPractice').click(); 1"));
  await until(G("document.getElementById('scoreView').hidden && TabPlayer.score && TabPlayer.score.notes.length === 8"));
  assert.match(await page.eval(G("document.getElementById('sTab').value")), /\[Câu 2\]/);
  assert.equal(await page.eval(G("document.getElementById('tabBpm').value")), "66");
  assert.equal(await page.eval(G("TabPlayer.score.notes.filter(n => n.tech === 'su').length")), 1);
  assert.match(await page.eval(G("document.getElementById('tabOpenFile').textContent")), /Bản nhạc: bai-mau.gp/);
  /* the file was kept on this device: it opens again from the song */
  await page.eval(G("document.getElementById('tabOpenFile').click(); 1"));
  await until(G("!document.getElementById('scoreView').hidden && ScoreUi.score && ScoreUi.score.masterBars.length === 8"), 30000);
  await page.eval(G("ScoreUi.close(); document.getElementById('svView').value = 'both'; document.getElementById('svView').dispatchEvent(new Event('change')); 1"));
});

test("0.14: Cú soạn bài tập: a song with only its title gets its chords from Cú, then a whole-song tab with câu to play and grade", { skip, timeout: 40000 }, async () => {
  await page.eval(G(`Hub.song.inject = b => ({ web: b.web, song: { style: "Bolero", why: "", bpm: 64, key: "Am", capo: 0, level: 2, sure: 0.8, pick: "", strum: "", feel: "",
      sections: [{ name: "Phiên khúc", chords: ["Am", "Dm", "E7", "Am", "Am", "Dm", "G", "C"] }, { name: "Điệp khúc", chords: ["Dm", "G", "C", "Am", "Dm", "E7", "Am"] }],
      intro: { chords: ["Dm", "E7", "Am"], how: "" }, steps: [], sources: [] } });
    Tabs.show('songs'); document.getElementById('addBtn').click(); Songs.cur.title = "Bài chỉ có tên"; save(); Songs.open(Songs.cur.id); 1`));
  await page.eval(G("document.getElementById('arrMake').click(); 1"));
  await until(G("Songs.cur.tabArr && TabPlayer.score && TabPlayer.score.sections.length >= 5"), 20000);
  const names = JSON.parse(await page.eval(G("JSON.stringify(TabPlayer.score.sections.map(s => s.name))")));
  assert.deepEqual(names, ["Intro", "Phiên khúc 1", "Phiên khúc 2", "Điệp khúc 1", "Điệp khúc 2", "Kết 1", "Kết 2"]);
  assert.equal(await page.eval(G("Songs.cur.tabBpm")), 50);
  /* 0.25: Rải + quạt by default; the ending replays (up to 3 bars of) the intro, then F – E7 – Am */
  assert.match(await page.eval(G("document.getElementById('arrInfo').textContent")), /Bolero, Rải \+ quạt, 25 ô nhịp, 7 câu/);
  /* quạt: the tab changes, the old Cú tab is replaced, not kept as the learner's */
  await page.eval(G("[...document.querySelectorAll('#arrKinds .chip')][2].click(); document.getElementById('arrMake').click(); 1"));
  await until(G("/Quạt/.test(document.getElementById('arrInfo').textContent)"));
  assert.equal(await page.eval(G("Songs.cur.tabPrev || ''")), "");
  /* 0.30: "Bản khác" gives another arrangement of the same song */
  assert.equal(await page.eval(G("document.getElementById('arrOther').hidden")), false);
  await page.eval(G("window.__t0 = Songs.cur.tab; document.getElementById('arrOther').click(); 1"));
  await until(G("Songs.cur.tab !== window.__t0 && Songs.cur.introVar === 1"));
  await page.eval(G("TabPlayer.cursorAt = 18; 1"));
  await snap("gt28-cu-soan-bai");
  /* one câu graded */
  await page.eval(G("Runner.inject = plan => ({ hits: plan.expected.map(e => e.t + 0.01), readings: plan.expected.flatMap(e => [{ t: e.t + 0.1, midi: e.midi }, { t: e.t + 0.15, midi: e.midi }]) }); document.getElementById('tpLoop').checked = true; document.getElementById('tpLoop').dispatchEvent(new Event('change')); document.getElementById('tabGo').click(); 1"));
  await until(G("/một câu/.test(document.getElementById('tabResult').textContent)"), 20000);
  await page.eval(G("Runner.inject = null; Hub.song.inject = null; document.getElementById('tpLoop').checked = false; document.getElementById('tpLoop').dispatchEvent(new Event('change')); 1"));
  /* 0.14.1: a saved chord-page link is always read (the web way), and the page's Disco is a style of the app */
  await page.eval(G(`window.__asked = null; Hub.song.inject = b => { window.__asked = b; return { web: b.web, song: { style: "Disco", why: "Trang ghi điệu Disco.", bpm: 124, key: "Am", capo: 0, level: 2, sure: 0.9, pick: "", strum: "X L X L X L X L", feel: "",
      sections: [{ name: "Phiên khúc", chords: ["Am", "G", "F", "E"] }], intro: { chords: ["Am", "G"], how: "" }, steps: [], sources: [] } }; };
    Tabs.show('songs'); document.getElementById('addBtn').click(); Songs.cur.title = "Con điên"; Songs.cur.links = ["https://hopamviet.vn/chord/song/con-dien/W8IUUB8B.html"]; Songs.cur.styles = ["Ballad"]; save(); Songs.open(Songs.cur.id);
    document.getElementById('aiGo').click(); 1`));
  await until(G("window.__asked && Songs.cur.ai && Songs.cur.ai.style === 'Disco'"));
  assert.equal(await page.eval(G("window.__asked.web")), true);
  assert.deepEqual(await page.eval(G("Songs.cur.styles")), ["Disco"]);
  assert.match(await page.eval(G("document.getElementById('aiOut').textContent")), /Disco/);
  assert.ok(await page.eval(G("GPatterns.byName('Disco') && GPatterns.byName('Disco').strum === 'X L X L X L X L'")));
  await page.eval(G("Hub.song.inject = null; 1"));
});

test("0.15: Soạn tab: write with the pad and the neck, techniques, a rest, câu and chord, undo, play-to-enter, listen, save, graded try, lock, exports", { skip, timeout: 60000 }, async () => {
  await page.eval(G("Tabs.show('songs'); document.getElementById('addBtn').click(); Songs.cur.title = 'Bài tự soạn'; save(); Songs.open(Songs.cur.id); document.getElementById('tabEdit').click(); 1"));
  await until(G("!document.getElementById('edView').hidden && document.querySelectorAll('#edGrid .ed-bar').length === 4"));
  /* 2/4 for a short exercise (allowed while empty) */
  await page.eval(G("const m = document.getElementById('edMeter'); m.value = '2'; m.dispatchEvent(new Event('change')); 1"));
  assert.equal(await page.eval(G("EditUi.doc.meter")), 2);
  /* string 5 open, pad: then string 3 fret 2 on the neck, then fret 4 with a hammer-on */
  await page.eval(G(`const cell = (c, s) => document.querySelector('#edGrid .ed-cell[data-c="' + c + '"][data-s="' + s + '"]');
    cell(0, 5).click(); [...document.querySelectorAll('#edPad button')][0].click();
    document.querySelector('#edNeck .ed-fret[data-s="3"][data-f="2"]').click();
    document.querySelector('#edNeck .ed-fret[data-s="3"][data-f="4"]').click();
    EditUi.cursor = { c: 2, s: 3 }; document.querySelector('#edTech [data-tech="h"]').click(); 1`));
  assert.equal(await page.eval(G("EditUi.doc.cols[2][0].tech")), "h");
  /* a pull-off going up is refused with a reason */
  await page.eval(G("document.querySelector('#edTech [data-tech=\"p\"]').click(); 1"));
  assert.match(await page.eval(G("document.getElementById('toast').textContent")), /thấp hơn/);
  /* undo / redo */
  await page.eval(G("document.getElementById('edUndo').click(); 1"));
  assert.equal(await page.eval(G("EditUi.doc.cols[2][0].tech || ''")), "");
  await page.eval(G("document.getElementById('edRedo').click(); 1"));
  assert.equal(await page.eval(G("EditUi.doc.cols[2][0].tech")), "h");
  /* column 3 left empty (a rest), then play-to-enter: E4 heard -> open string 1 near an open-position hand */
  await page.eval(G("EditUi.cursor = { c: 4, s: 1 }; EditUi.enter(64); EditUi.enter(67); 1"));
  assert.deepEqual(JSON.parse(await page.eval(G("JSON.stringify([EditUi.doc.cols[4], EditUi.doc.cols[5]])"))), [[{ string: 1, fret: 0 }], [{ string: 1, fret: 3 }]]);
  /* câu and chords */
  await page.eval(G("EditUi.cursor = { c: 0, s: 1 }; document.getElementById('edSec').value = 'Câu 1'; document.getElementById('edSecNote').value = 'rải Am'; document.getElementById('edSecSet').click(); document.getElementById('edChord').value = 'Am'; document.getElementById('edChordSet').click(); 1"));
  /* bar 1 copied into bar 3 */
  await page.eval(G("document.getElementById('edBarCopy').click(); EditUi.cursor = { c: 8, s: 1 }; document.getElementById('edBarPaste').click(); 1"));
  assert.equal(await page.eval(G("EditUi.doc.chords.length")), 2);
  /* checks */
  await page.eval(G("document.getElementById('edCheck').click(); 1"));
  assert.match(await page.eval(G("document.getElementById('edInfo').textContent")), /Không thấy chỗ nào khó tay/);
  /* listen from the start: the playing column is lit */
  await page.eval(G("document.getElementById('edBpm').value = '120'; document.getElementById('edPlay').click(); 1"));
  await until(G("document.querySelector('#edGrid .ed-cell.play')"), 5000);
  await page.eval(G("document.getElementById('edPlay').click(); 1"));
  await snap("gt29-soan-tab");
  /* save: the song's tab plays from the doc, the rest at column 3 kept */
  await page.eval(G("document.getElementById('edSave').click(); 1"));
  await until(G("Songs.cur.tabDoc && !Songs.cur.tabDraft && TabPlayer.score && TabPlayer.score.notes.length === 8"));
  assert.match(await page.eval(G("Songs.cur.tab")), /\[Câu 1\] rải Am/);
  assert.equal(await page.eval(G("TabPlayer.score.notes.find(n => n.col === 4).beat")), 2);
  assert.equal(await page.eval(G("Songs.cur.tabBpm")), 120);
  /* lock a version */
  await page.eval(G("document.getElementById('edLock').click(); 1"));
  assert.equal(await page.eval(G("Songs.cur.tabVersions.length")), 1);
  assert.equal(await page.eval(G("document.querySelectorAll('#edVers .chip').length")), 1);
  /* MIDI export downloads a file */
  await page.eval(G("window.__dl = []; const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__dl.push(this.download); else o.call(this); }; document.getElementById('edMidi').click(); document.getElementById('edGp').click(); 1"));
  await until(G("window.__dl.length === 2"), 30000);
  assert.deepEqual(await page.eval(G("window.__dl")), ["Bài tự soạn.mid", "Bài tự soạn.gp"]);
  /* the printable score opens in the score view (staff + tab) */
  await page.eval(G("document.getElementById('edPrint').click(); 1"));
  await until(G("!document.getElementById('scoreView').hidden && ScoreUi.score && ScoreUi.score.masterBars.length === 3"), 30000);
  await page.eval(G("ScoreUi.close(); 1"));
  /* try with grading: the editor closes and the take runs */
  await page.eval(G("Runner.inject = plan => ({ hits: plan.expected.map(e => e.t + 0.01), readings: plan.expected.flatMap(e => [{ t: e.t + 0.1, midi: e.midi }, { t: e.t + 0.15, midi: e.midi }]) }); document.getElementById('edTry').click(); 1"));
  await until(G("document.getElementById('edView').hidden && /%/.test(document.getElementById('tabResult').textContent)"), 20000);
  await page.eval(G("Runner.inject = null; 1"));
  /* reopening edits the saved doc again */
  await page.eval(G("document.getElementById('tabEdit').click(); 1"));
  assert.equal(await page.eval(G("EditUi.doc.cols.flat().length")), 8);
  await page.eval(G("EditUi.close(); 1"));
});

test("0.16: Cú dạy từng câu: listen, wait mode (wrong note red, right note on), 60% take passed, a weak 80% take goes back, the path moves on", { skip, timeout: 60000 }, async () => {
  await page.eval(G("Tabs.show('songs'); document.getElementById('addBtn').click(); Songs.cur.title = 'Học từng câu'; Songs.cur.tab = GTabScore.SAMPLE; Songs.cur.tabBpm = 66; Songs.cur.tabSub = 2; save(); Songs.open(Songs.cur.id); 1"));
  await until(G("document.querySelectorAll('#tlPath .chip').length === 7"));
  assert.match(await page.eval(G("document.getElementById('tlStep').textContent")), /Câu 1: Nghe mẫu/);
  /* listen: plays câu 1 at 70% and moves on */
  await page.eval(G("document.getElementById('tlGo').click(); 1"));
  assert.equal(await page.eval(G("TabPlayer.speed")), 0.7);
  assert.match(await page.eval(G("document.getElementById('tlStep').textContent")), /Từng nốt/);
  /* wait mode without the microphone: readings fed by hand */
  await page.eval(G("TabPlayer.stop(); document.getElementById('tlGo').click(); 1"));
  await until(G("TabPlayer.waiting && TabPlayer.waiting.steps.length === 8"));
  assert.match(await page.eval(G("document.getElementById('tpWaitInfo').textContent")), /Nốt 1\/8: đàn dây 5 phím 0 \(La\)/);
  /* a wrong note first: shown red, the step stays */
  await page.eval(G("[50, 50, 50].forEach(m => TabPlayer.feed(m, 0.05)); 1"));
  assert.match(await page.eval(G("document.getElementById('tpWaitInfo').textContent")), /vừa nghe Rê, chưa đúng/);
  assert.equal(await page.eval(G("TabPlayer.waiting.k")), 0);
  /* then every note right (a fresh pluck: silence between) */
  await page.eval(G("TabPlayer.waiting.steps.slice().forEach(st => { TabPlayer.feed(null); for (let k = 0; k < 3; k++) TabPlayer.feed(st.notes[0].midi, 0.05); }); 1"));
  await until(G("!TabPlayer.waiting && /60%/.test(document.getElementById('tlStep').textContent)"));
  assert.match(await page.eval(G("document.getElementById('tpWaitInfo').textContent")), /Xong: 88% nốt đúng ngay lần đầu, 1 lần sai/);
  await page.eval(G("document.getElementById('tpStage').scrollIntoView({ block: 'start' }); 1"));
  await snap("gt30-cu-day-tung-cau");
  /* 60%: a clean take on câu 1 only */
  await page.eval(G("Runner.inject = plan => ({ hits: plan.expected.map(e => e.t + 0.01), readings: plan.expected.flatMap(e => [{ t: e.t + 0.1, midi: e.midi }, { t: e.t + 0.15, midi: e.midi }]) }); document.getElementById('tlGo').click(); 1"));
  await until(G("/80%/.test(document.getElementById('tlStep').textContent) && !LessonUi.busy"), 20000);
  /* 80%: nothing heard -> back to 60% */
  await page.eval(G("Runner.inject = plan => ({ hits: [], readings: [] }); document.getElementById('tlGo').click(); 1"));
  await until(G("!LessonUi.busy && /Về 60%/.test(document.getElementById('tlInfo').textContent)"), 20000);
  assert.equal(await page.eval(G("Songs.cur.tabLesson.s")), 2);
  /* the best mark is not the whole song's */
  assert.equal(await page.eval(G("Songs.cur.tabBest || 0")), 0);
  /* tap Câu 2 on the path */
  await page.eval(G("Runner.inject = null; document.querySelectorAll('#tlPath .chip')[1].click(); 1"));
  assert.match(await page.eval(G("document.getElementById('tlStep').textContent")), /Câu 2: Nghe mẫu/);
  await page.eval(G("TabPlayer.setSpeed(1); 1"));
});

test("0.18: backing band under the tab player, the beat dot flashes; the editor moves the tab by a fret", { skip, timeout: 30000 }, async () => {
  await page.eval(G("Tabs.show('songs'); document.getElementById('addBtn').click(); Songs.cur.title = 'Có nhạc đệm'; Songs.cur.tab = GTabScore.SAMPLE; Songs.cur.tabBpm = 120; save(); Songs.open(Songs.cur.id); 1"));
  await until(G("TabPlayer.score && TabPlayer.score.notes.length > 20"));
  await page.eval(G("const b = document.getElementById('tpBack'); b.checked = true; b.dispatchEvent(new Event('change')); TabPlayer.setSpeed(1); document.getElementById('tpPlay').click(); 1"));
  await until(G("document.getElementById('tpBeat').textContent !== ''"), 10000);
  assert.equal(await page.eval(G("DB.set.tabBacking")), true);
  await page.eval(G("TabPlayer.stop(); const b = document.getElementById('tpBack'); b.checked = false; b.dispatchEvent(new Event('change')); 1"));
  await page.eval(G("document.getElementById('tabEdit').click(); document.getElementById('edDown').click(); 1"));
  assert.match(await page.eval(G("document.getElementById('toast').textContent")), /dây buông/);
  await page.eval(G("document.getElementById('edUp').click(); 1"));
  assert.equal(await page.eval(G("EditUi.doc.chords[0].name")), "Bbm");
  await page.eval(G("EditUi.close(); 1"));
});

test("0.19: 🚀 Học bài này: a title only gets its sheet from the chord page (style Disco wins), the song's own accompaniment, the whole-song tab and the lesson path; a link is read when added", { skip, timeout: 60000 }, async () => {
  await page.eval(G(`Hub.song.inject = null; Hub.sheet.inject = b => b.q === "Không có bài này" ? { error: "not-found" } : ({ site: "hopamchuan.com", url: b.url || "https://hopamchuan.com/song/1/con-dien/", title: "Con điên", artist: "Tam Hổ", style: b.url && /khac/.test(b.url) ? "Slow" : "Disco", key: "C",
      text: "[Verse 1]\\n[C]Đời thì [Am]vẫn cứ [F]trôi mãi [G]thôi\\n[C]Người thì [Am]vẫn cứ [F]đi mãi [G]thôi\\n\\n[Chorus]\\n[F]Con điên [G]con điên [Em]ơi [Am]ơi\\n[F]Cứ thế [G]mà đi [C]thôi",
      alts: ["https://hopamchuan.com/song/2/con-dien-khac/"] });
    Tabs.show('songs'); document.getElementById('startQ').value = "Con điên"; document.getElementById('startGo').click(); 1`));
  await until(G("Songs.cur && Songs.cur.tabArr && TabPlayer.score && TabPlayer.score.sections.length >= 3"), 25000);
  assert.equal(await page.eval(G("Songs.cur.title")), "Con điên");
  assert.deepEqual(JSON.parse(await page.eval(G("JSON.stringify(Songs.cur.styles)"))), ["Disco"]);
  assert.match(await page.eval(G("Songs.cur.sheet")), /\[C\]Đời thì/);
  assert.equal(await page.eval(G("Songs.cur.src.style")), "Disco");
  assert.equal(await page.eval(G("Songs.cur.accomp.style")), "Disco");
  assert.match(await page.eval(G("document.getElementById('arrInfo').textContent")), /Disco/);
  assert.equal(await page.eval(G("document.getElementById('stCard').hidden")), false);
  assert.equal(await page.eval(G("document.querySelectorAll('#stSteps .st-step.done').length")), 5);
  assert.match(await page.eval(G("document.getElementById('stHead').textContent")), /A đến Z · \d+\/\d+/);
  assert.equal(await page.eval(G("document.getElementById('tlBox').hidden")), false);
  await new Promise(r => setTimeout(r, 500));
  await page.eval(G("document.getElementById('stCard').scrollIntoView(); 1"));
  await snap("gt40-hoc-a-z");
  /* another version from the search hits: its style replaces Disco */
  await page.eval(G("[...document.querySelectorAll('#stSteps button')].find(b => /Bản khác/.test(b.textContent)).click(); 1"));
  await until(G("Songs.cur.src.style === 'Slow'"));
  assert.deepEqual(JSON.parse(await page.eval(G("JSON.stringify(Songs.cur.styles)"))), ["Slow rock"]);
  /* the song book shows where each song is */
  await page.eval(G("Songs.back(); 1"));
  assert.match(await page.eval(G("document.getElementById('list').textContent")), /🚀 A→Z \d\/6/);
  /* a song that the site does not have: a clear message, no made-up chords */
  await page.eval(G("document.getElementById('startQ').value = 'Không có bài này'; document.getElementById('startGo').click(); 1"));
  await until(G("/Không tìm thấy/.test(document.getElementById('stNote').textContent)"));
  assert.equal(await page.eval(G("Songs.cur.sheet")), "");
  /* a chord-page link added by hand is read at once */
  await page.eval(G("document.getElementById('newLink').value = 'https://hopamchuan.com/song/9/con-dien/'; document.getElementById('addLink').click(); 1"));
  await until(G("Songs.cur.sheet && Songs.cur.src && Songs.cur.src.url === 'https://hopamchuan.com/song/9/con-dien/'"));
  await page.eval(G("Hub.sheet.inject = null; Songs.back(); 1"));
});

test("0.22: 🎙 chép intro từ bản thu: Basic Pitch (loaded on first use) hears a plucked melody, the tab gets its notes on the song's grid", { skip, timeout: 90000 }, async () => {
  const MEL = [64, 62, 60, 59, 57, 60, 64, 69];
  await page.eval(G(`(() => { window.__rec = null;
    const sr = 22050, step = 60 / 80 / 2, n = Math.ceil(sr * (0.3 + step * 8 + 1)), x = new Float32Array(n);
    ${JSON.stringify(MEL)}.forEach((m, k) => { const f = 440 * Math.pow(2, (m - 69) / 12), t0 = 0.3 + k * step;
      for (let i = Math.floor(t0 * sr); i < n; i++) { const t = i / sr - t0; let v = 0; for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * f * h * t) * (0.6 / h) * Math.exp(-t * (2.5 + h)); x[i] += v * 0.5; } });
    const it = GSongbook.item({ title: "Intro thử" }); it.kind = "song"; it.styles = ["Ballad"]; it.bpm = 80; DB.items.unshift(it); save(); Tabs.show('songs'); Songs.open(it.id);
    RecUi.hear(x).then(notes => { window.__rec = { notes, r: RecUi.apply(it, notes, 80) }; }, e => { window.__rec = { err: String(e && e.message || e) }; });
    return 1; })()`));
  await until(G("window.__rec"), 80000);
  assert.equal(await page.eval(G("window.__rec.err || ''")), "");
  assert.ok(await page.eval(G("typeof BasicPitchLib === 'object'")), "the library is loaded only now");
  const got = await page.eval(G("JSON.stringify(GTabScore.fromCols(Songs.cur.tabDoc.doc.cols, Songs.cur.tabDoc.doc).notes.map(n => ({ m: GTabScore.OPEN[n.string] + n.fret, b: n.beat })))"));
  const notes = JSON.parse(got), tops = [];
  for (const n of notes) { const same = notes.filter(x => x.b === n.b); if (n.m === Math.max(...same.map(x => x.m)) && !tops.some(t => t.b === n.b)) tops.push(n); }
  tops.sort((a, b) => a.b - b.b);
  const hit = MEL.filter((m, k) => tops.some(t => t.m === m && Math.abs(t.b - k * 0.5) < 0.01)).length;
  assert.ok(hit >= 7, "melody notes on the right half beat: " + hit + "/8 · " + got);
  assert.match(await page.eval(G("document.getElementById('sTab').value")), /^Nhịp 4\/4/);
  assert.equal(await page.eval(G("Songs.cur.tabSub")), 4);
  assert.ok(await page.eval(G("Songs.cur.tabRec.n >= 7 && Songs.cur.tabRec.bpm === 80")));
  assert.match(await page.eval(G("TabUi.open(), document.getElementById('tabInfo').textContent")), /nốt/);
  await page.eval(G("document.getElementById('tabMake').open = true; document.getElementById('recGen').scrollIntoView(); 1"));
  await snap("gt25-chep-intro");
  await page.eval(G("DB.items = DB.items.filter(i => i.title !== 'Intro thử'); save(); Songs.back(); 1"));
});

test("0.23: the notes heard are written again at another tempo without recording; the shapes of the song are ticked by strums; an old arrangement gets its rests back", { skip, timeout: 60000 }, async () => {
  await page.eval(G(`(() => { const it = GSongbook.item({ title: "Bài 0.23" }); it.kind = "song"; it.styles = ["Rumba"]; it.capo = 0; it.sheet = "Phiên khúc:\\n[Am]Hôm nay [Dm]em đi [E7]qua phố [Am]cũ"; DB.items.unshift(it); save(); Tabs.show('songs'); Songs.open(it.id);
    const b = 60 / 90 / 2, notes = [0,1,2,3,4,6,7,8,9,10,12,14,15,16].map((p, i) => ({ startTimeSeconds: 0.2 + p * b, durationSeconds: 0.2, pitchMidi: 57 + (i * 5) % 12, amplitude: 0.8 }));
    window.__n = notes; RecUi.write(it, notes); return 1; })()`));
  assert.ok(await page.eval(G("Math.abs(Songs.cur.tabRec.bpm - 90) <= 1")), await page.eval(G("document.getElementById('recInfo').textContent")));
  assert.match(await page.eval(G("document.getElementById('recInfo').textContent")), /tự dò/);
  await page.eval(G("document.getElementById('recBpm').value = 45; RecUi.write(Songs.cur, window.__n); 1"));
  assert.equal(await page.eval(G("Songs.cur.tabBpm")), 45);
  /* shapes */
  await page.eval(G("[...document.querySelectorAll('#sPlan button')].find(b => /Kiểm thế bấm/.test(b.textContent)).click(); 1"));
  assert.deepEqual(JSON.parse(await page.eval(G("JSON.stringify(ShapeUi.list)"))), ["Am", "Dm", "E7"]);
  await page.eval(G("ShapeUi.take({ ok: false, missing: [{ pc: 0, strings: [2] }], extra: [11] }); 1"));
  assert.match(await page.eval(G("document.getElementById('shInfo').textContent")), /nốt C \(dây 2\).*nốt lạ B/);
  await new Promise(r => setTimeout(r, 300));
  await snap("gt27-kiem-the-bam");
  await page.eval(G("for (let i = 0; i < 6; i++) ShapeUi.take({ ok: true, missing: [], extra: [] }); 1"));
  assert.match(await page.eval(G("document.getElementById('shInfo').textContent")), /cả 3 thế bấm/);
  assert.equal(await page.eval(G("Songs.cur.plan.hard")), true);
  /* the microphone opens and closes with the card */
  await page.eval(G("window.__s = 0; document.getElementById('shMic').click(); 1"));
  await until(G("ShapeUi.running"));
  await page.eval(G("document.getElementById('shClose').click(); 1"));
  assert.equal(await page.eval(G("ShapeUi.running")), false);
  /* an arrangement from before 0.23 (no v): written again with its rests when the song opens */
  await page.eval(G("(() => { const i = Songs.cur; i.tab = 'x'.repeat(20); i.tabArr = { style: 'Rumba', kind: 'strum', bars: 1, sections: 1, n: 20, at: 5 }; Songs.open(i.id); return 1; })()"));
  assert.equal(await page.eval(G("Songs.cur.tabArr.v")), 2);
  assert.equal(await page.eval(G("(() => { const s = GTabScore.parse(Songs.cur.tab, { sub: Songs.cur.tabSub }); return s.cols % (s.meter * s.sub); })()")), 0);
  await page.eval(G("document.getElementById('tpStage').scrollIntoView(); 1"));
  await new Promise(r => setTimeout(r, 300)); await snap("gt28-dau-lang");
  /* the first measuring of the delay: a steady row counts, a scattered or short one does not */
  assert.deepEqual(JSON.parse(await page.eval(G("JSON.stringify([[{ ok: true, n: 8, latency: 60, spread: 2 }, 8], [{ ok: true, n: 8, latency: 60, spread: 40 }, 8], [{ ok: false, n: 2 }, 2], [{ ok: true, n: 8, latency: 60, spread: 2 }, 20]].map(a => Calib.firstOk(...a)))"))), [true, false, false, false]);
  await page.eval(G("DB.items = DB.items.filter(i => i.title !== 'Bài 0.23'); save(); Songs.back(); 1"));
});

test("0.24: five places, one part at a time: phone tab bar, the next step after a take, the session bar, a song in panes", { skip, timeout: 60000 }, async () => {
  const shown = id => page.eval(G(`(() => { const r = document.getElementById(${JSON.stringify(id)}).getClientRects(); return r.length > 0 && r[0].height > 0; })()`));
  await page.eval(G("DB.prog.placed = DB.prog.placed || 1; Tabs.show('today'); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('#tabs button').length")), 5);
  /* the big button opens the first thing on Cú's list */
  assert.equal(await page.eval(G("document.getElementById('tNextTitle').textContent === document.querySelector('#tPlan .plan-row b').textContent.replace(/^1\\. /, '')")), true);
  /* tools share a tab; the last one is remembered; Lên dây is one tap from anywhere */
  await page.eval(G("document.querySelector('#tabs [data-tab=tools]').click(); document.querySelector('#toolTabs [data-tool=metro]').click(); document.querySelector('#tabs [data-tab=today]').click(); document.querySelector('#tabs [data-tab=tools]').click(); 1"));
  assert.equal(await page.eval(G("Tabs.current()")), "metro");
  await page.eval(G("document.getElementById('quickTune').click(); 1")); assert.equal(await page.eval(G("Tabs.current()")), "tuner");
  /* practice shows one kind at a time */
  await page.eval(G("Practice.openLevel('ballad', 1); 1"));
  assert.deepEqual([await shown("pCard"), await shown("vCard"), await shown("chCard")], [true, false, false]);
  await page.eval(G("document.querySelector('#pSeg [data-seg=vary]').click(); 1"));
  assert.deepEqual([await shown("pCard"), await shown("vCard")], [false, true]);
  /* a poor take offers a slower tempo, a good one the next thing */
  await page.eval(G("Practice.openLevel('valse', 1); Runner.inject = plan => plan.expected.filter((e, i) => i % 2).map(e => e.t); document.getElementById('pGo').click(); 1"));
  await until(G("/Chậm lại/.test(document.getElementById('pNext').textContent)"));
  const slow = await page.eval(G("+document.getElementById('pBpm').textContent"));
  await page.eval(G("Runner.inject = plan => plan.expected.map(e => e.t); document.querySelector('#pNext .btn').click(); 1"));
  await until(G("/Lên \\d+ BPM/.test(document.getElementById('pNext').textContent)"));
  assert.equal(await page.eval(G("+document.getElementById('pBpm').textContent")), slow - 10);
  /* hands on the guitar: a failed take starts again by itself; unticking stops it */
  await page.eval(G("document.getElementById('pAuto').checked = true; window.__runs = 0; Runner.inject = plan => { window.__runs++; return []; }; Practice.go(); 1"));
  await until(G("window.__runs === 2"), 12000);
  await page.eval(G("document.getElementById('pAuto').checked = false; document.getElementById('pAuto').onchange(); 1"));
  assert.match(await page.eval(G("document.getElementById('pGo').textContent")), /Bắt đầu/);
  /* the session bar goes along to the next step's screen */
  await page.eval(G("Runner.inject = null; Tabs.show('today'); document.getElementById('sessBtn').click(); document.getElementById('sessBarNext').click(); 1"));
  assert.equal(await page.eval(G("Tabs.current()")), "luyen");
  assert.match(await page.eval(G("document.getElementById('sessBarText').textContent")), /Bước 2\/5/);
  await page.size(390, 844, true); await snap("gt50-dien-thoai-luyen");
  /* on a phone the tab bar is at the bottom and clear of the hub's home button */
  const bar = JSON.parse(await page.eval(G("(() => { const b = document.querySelector('#tabs button').getBoundingClientRect(), n = document.getElementById('tabs').getBoundingClientRect(); return JSON.stringify({ left: b.left, bottom: Math.round(innerHeight - n.bottom), wide: document.documentElement.scrollWidth <= innerWidth }); })()")));
  assert.ok(bar.left >= 68 && bar.bottom === 0 && bar.wide, JSON.stringify(bar));
  await page.eval(G("Tabs.show('today'); document.getElementById('sessEnd').click(); 1"));
  assert.equal(await page.eval(G("document.getElementById('sessBar').hidden")), true);
  /* a song: its path first; going to the tab or the pasted sheet opens that part */
  await page.eval(G("Tabs.show('songs'); Songs.open(DB.items.find(i => i.kind === 'song').id); 1"));
  assert.deepEqual([await shown("stCard"), await shown("sheet"), await shown("sTab")], [true, false, false]);
  await page.eval(G("Songs.openPaste(); 1")); assert.equal(await shown("pasteText"), true);
  await page.eval(G("reveal('recGen'); 1")); assert.deepEqual([await shown("recGo"), await shown("stCard")], [true, false]);
  await snap("gt51-dien-thoai-bai");
  await page.eval(G("Songs.back(); 1"));
  /* how to plug the guitar's pickup in: folded in Settings, opened by reveal */
  await page.eval(G("Tabs.show('setup'); reveal('pickupHow'); 1")); assert.equal(await shown("pickupHow"), true);
  assert.match(await page.eval(G("document.getElementById('pickupHow').textContent")), /TRRS/);
  await page.size(1280, 800);
});

test("0.22: 🎸 tiếng đàn của tôi: the A string heard from the microphone is kept and plays the notes near it; a wrong string is refused", { skip, timeout: 60000 }, async () => {
  await page.eval(G("Tabs.show('setup'); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('#ownStrings button').length")), 6);
  await page.eval(G("window.__own = null; OwnSound.record(5).then(() => { window.__own = 1; }); 1"));
  await until(G("window.__own"), 20000);
  assert.ok(await page.eval(G("!!OwnSound.have[5] && Math.abs(OwnSound.have[5].cents) <= 30")), await page.eval(G("document.getElementById('ownInfo').textContent")));
  assert.ok(await page.eval(G("DB.set.ownSound === true && !!GAudio.own")));
  assert.ok(await page.eval(G("GAudio.ksBuffer(52).own === true && Math.abs(GAudio.ksBuffer(52).fix - Math.pow(2, 7 / 12) * Math.pow(2, (45 - OwnSound.have[5].midi) / 12)) < 0.01")));
  assert.equal(await page.eval(G("!!GAudio.ksBuffer(70).own")), false, "more than an octave above the A string: the made-up string");
  await page.eval(G("window.__own = null; OwnSound.record(1).then(() => { window.__own = 1; }); 1"));
  await until(G("window.__own"), 20000);
  assert.match(await page.eval(G("document.getElementById('ownInfo').textContent")), /không phải dây 1/);
  assert.equal(await page.eval(G("!!OwnSound.have[1]")), false);
  await snap("gt26-tieng-dan");
  await page.eval(G("document.getElementById('ownClear').click(); 1"));
  await until(G("!GAudio.own && !Object.keys(OwnSound.have).length"));
});

test("song book: Excel import, a song's sheet in another key and with a capo, chords tab", { skip, timeout: 30000 }, async () => {
  const b64 = Buffer.from(sampleBook()).toString("base64");
  await page.eval(G("DB.items = []; save(); Tabs.show('songs'); Songs.drawList(); 1"));
  assert.equal(await page.eval(G("document.getElementById('empty').hidden")), false);
  assert.equal(await page.eval(G(`Songs.importXlsx(Uint8Array.from(atob("${b64}"), c => c.charCodeAt(0))).then(r => r.added)`)), await page.eval(G("DB.items.length")));
  assert.ok(await page.eval(G("DB.items.length")) >= 8);
  assert.match(await page.eval(G("document.getElementById('count').textContent")), /bài hát, \d+ bài học/);
  await snap("gt4-songbook");
  /* a second import adds nothing */
  assert.equal(await page.eval(G(`Songs.importXlsx(Uint8Array.from(atob("${b64}"), c => c.charCodeAt(0))).then(r => r.added)`)), 0);
  /* filter by accent-free search, open, paste a sheet */
  await page.eval(G("document.getElementById('q').value = 'la lung'; document.getElementById('q').dispatchEvent(new Event('input')); 1"));
  assert.equal(await page.eval(G("document.querySelectorAll('#list .item').length")), 1);
  await page.eval(G("document.querySelector('#list .item').click(); 1"));
  await until(G("!document.getElementById('songView').hidden"));
  assert.match(await page.eval(G("document.getElementById('sLinks').textContent")), /YouTube/);
  await page.eval(G(`(() => { const t = document.getElementById('sSheet'); t.value = "[Am] Vì sao thế [F] em à\\n[C] Em đâu biết [G] hôm nay"; t.dispatchEvent(new Event('input')); document.getElementById('editSheet').click(); return 1; })()`));
  const chords = () => page.eval(G("[...document.querySelectorAll('#sheet .ch')].map(e => e.textContent.trim()).filter(Boolean).join(' ')"));
  assert.equal(await chords(), "Am F C G");
  assert.equal(await page.eval(G("document.getElementById('keyName').textContent")), "Am");
  await page.eval(G("document.getElementById('keyUp').click(); document.getElementById('keyUp').click(); 1"));
  assert.equal(await chords(), "Bm G D A");
  await page.eval(G("document.getElementById('capoUp').click(); document.getElementById('capoUp').click(); 1"));
  assert.equal(await chords(), "Am F C G", "Bm with capo 2 = Am shapes");
  assert.match(await page.eval(G("document.getElementById('shapeInfo').textContent")), /bấm thế Am/);
  assert.equal(await page.eval(G("Songs.cur.shift + ',' + Songs.cur.capo")), "2,2");
  await snap("gt5-sheet");
  await page.eval(G("Tabs.show('chords'); 1"));
  assert.equal(await page.eval(G("[...document.querySelectorAll('#kChart b')].map(e => e.textContent).join(' ')")), "Am Bdim C Dm Em F G E7");
  await snap("gt6-chords");
});

test("phone size, then home: the hub's house button brings back the who screen; no page errors", { skip }, async () => {
  await page.size(412, 915, true);
  await page.eval(G("Tabs.show('tuner'); 1"));
  await sleep(400);
  await snap("gt7-phone-tuner");
  await page.size(1280, 800);
  await page.eval("Play.leave(); 1");
  await until("on('who') && !Play.grownUp");
  assert.deepEqual(errors, []);
});
