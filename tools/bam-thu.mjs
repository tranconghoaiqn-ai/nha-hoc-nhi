// Presses buttons at random (least-pressed first) in one page and reports what breaks the rules of ux-audit.mjs, page errors
// and dead ends. A search tool, run by hand; what it finds gets a real test. Screenshots: tests/e2e/out/bam-*.png
//   node tools/bam-thu.mjs "/nha-hoc-nhi/games/sudoku/pro.html" 360x740 1 50
import { fileURLToPath } from "node:url";
import { launch } from "../tests/e2e/cdp.mjs"; import { serve } from "./serve.mjs"; import { AUDIT } from "../tests/e2e/ux-audit.mjs"; import { writeFileSync, mkdirSync } from "node:fs";
const [path = "/nha-hoc-nhi/", wh = "360x740", seed0 = "1", secs = "50"] = process.argv.slice(2), name = path.replace(/[?].*/, "").split("/").filter(Boolean).pop(), [w, h] = wh.split("x").map(Number);
const OUT = fileURLToPath(new URL("../tests/e2e/out/", import.meta.url));
const srv = await serve(0);
const root = "http://localhost:" + srv.address().port, url = root + path; const br = await launch(["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"]), page = br.page;
const sleep = ms => new Promise(r => setTimeout(r, ms)); let seed = +seed0; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const found = new Map(), trail = []; mkdirSync(OUT, { recursive: true });
const note = async (k, extra) => { if (found.has(k)) return; found.set(k, extra); if (found.size < 30) writeFileSync(`${OUT}bam-${name}-${w}-${found.size}.png`, await page.shot()); };
let exc = []; page.on(m => { if (m.method === "Runtime.exceptionThrown") exc.push(m.params.exceptionDetails.exception?.description?.slice(0, 250) || m.params.exceptionDetails.text); if (m.method === "Page.javascriptDialogOpening") { exc.push("DIALOG " + m.params.message); page.send("Page.handleJavaScriptDialog", { accept: false }); } });
await page.size(w, h, w < 1000); await page.goto(url); await sleep(1500);
const PICK = `(() => { const l=[...document.querySelectorAll("button,summary,[role=button],select,label,input,a[href]")].filter(e=>{ if(e.disabled) return false; const r=e.getBoundingClientRect(); if(r.width<2||r.height<2) return false; const x=r.x+r.width/2,y=r.y+r.height/2; if(e.tagName==="A"&&!(e.getAttribute("href")||"").startsWith("#")) return false; if(y<0||y>innerHeight||x<0||x>innerWidth){ e.scrollIntoView({block:"center"}); } const q=e.getBoundingClientRect(); const t=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2); return t&&(e===t||e.contains(t)||t.contains(e)&&false); }); window.__l=l; return l.map(e=>(e.id||e.className||e.tagName)+":"+(e.textContent||"").trim().slice(0,24)); })()`;
const end = Date.now() + secs * 1000; let n = 0, dead = 0, count = {};
while (Date.now() < end) {
  let l; try { l = await page.eval(PICK); } catch (e) { await page.goto(url); await sleep(800); continue; }
  if (!l.length) { if (++dead > 6) { await note("CUT-DUONG " + trail.slice(-3).join(" > "), ""); await page.goto(url); await sleep(1000); dead = 0; } else await sleep(700); continue; } dead = 0;
  let best = 0, bs = 1e9; l.forEach((t, i) => { const s = (count[t] || 0) + rnd() * 1.5; if (s < bs) { bs = s; best = i; } }); count[l[best]] = (count[l[best]] || 0) + 1; trail.push(l[best]); n++;
  try { await page.eval(`(()=>{const e=window.__l[${best}]; if(e.tagName==="INPUT"&&!/checkbox|radio|range|file/.test(e.type)){e.focus();const v=/email/.test(e.type)?"a@b.test":(e.inputMode==="numeric"||e.type==="number")?"12":"Bảo Khang";Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,v);e.dispatchEvent(new Event("input",{bubbles:true}))} else if(e.tagName==="SELECT"){e.selectedIndex=Math.floor(Math.random()*e.options.length);e.dispatchEvent(new Event("change",{bubbles:true}))} else e.click(); return 1})()`); } catch (e) {}
  await sleep(260);
  let a = []; try { if (!(await page.eval("location.href")).startsWith(root)) { await page.goto(url); await sleep(800); continue; } a = await page.eval(AUDIT); } catch (e) {}
  for (const x of a) await note(x.rule + " " + x.where, x.what + "   <= " + trail.slice(-3).join(" > "));
  for (const e of exc) await note("LOI " + e, trail.slice(-3).join(" > ")); exc = [];
}
console.log(`##### ${name} ${wh} clicks=${n} distinct=${Object.keys(count).length}\n` + [...found].map(([k, v], i) => `${i + 1}. ${k} | ${v}`).join("\n"));
await br.close(); srv.close(); process.exit(0);
