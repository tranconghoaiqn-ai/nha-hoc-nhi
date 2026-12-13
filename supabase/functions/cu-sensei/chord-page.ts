// Guitar AI Tutor: read a chord page (hopamchuan.com, hopamviet.vn) on the server, where the browser is not let in
// (no CORS), and give back the sheet as text with inline [chords], plus the page's style (điệu), key and title. No AI:
// a plain fetch and a few patterns, so it is fast and costs nothing. With only a title, the first hit of
// hopamchuan's own search is read. Pure parts (parse, decode, search hits) are tested in tests/guitar-sheet-page.test.mjs.

export const HOSTS = ["hopamchuan.com", "hopamviet.vn"];
export type Page = { site: string; url: string; title: string; artist: string; style: string; key: string; text: string; alts?: string[] };

const NAMED: Record<string, string> = { nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", hellip: "…", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”" };
const BASE: Record<string, string> = { a: "a", e: "e", i: "i", o: "o", u: "u", y: "y", A: "A", E: "E", I: "I", O: "O", U: "U", Y: "Y" };
const MARK: Record<string, string> = { grave: "̀", acute: "́", circ: "̂", tilde: "̃", uml: "̈" };
export function decode(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([A-Za-z])(grave|acute|circ|tilde|uml);/g, (m, l, k) => BASE[l] ? (BASE[l] + MARK[k]).normalize("NFC") : m)
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);
}
const strip = (h: string) => decode(h.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""));
const tidy = (t: string) => t.split("\n").map(l => l.replace(/[ \t ]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();

export function siteOf(url: string): string | null {
  try { const h = new URL(url).hostname.replace(/^www\./, ""); return HOSTS.find(x => h === x || h.endsWith("." + x)) || null; } catch (_) { return null; }
}

export function parse(url: string, html: string): Page | null {
  const site = siteOf(url); if (!site) return null;
  let text = "", title = "", artist = "", style = "", key = "";
  if (site === "hopamchuan.com") {
    const lines = [...html.matchAll(/<div class="chord_lyric_line([^"]*)">([\s\S]*?)<\/div>/g)].map(m => /empty_line/.test(m[1]) ? "" : strip(m[2]));
    text = lines.join("\n");
    const t = html.match(/<h1 id="song-title">\s*<span>([\s\S]*?)<\/span>/); title = t ? strip(t[1]) : "";
    const ti = html.match(/<title>Hợp âm (.*?) - (.*?)(?: \(|<| - Hợp)/); if (ti) { title = title || decode(ti[1]); artist = decode(ti[2]); }
    const r = html.match(/id="display-rhythm"[\s\S]{0,200}?>\s*Điệu ([^<]+?)\s*</); style = r ? decode(r[1]).trim() : "";
    const k = html.match(/id="display-key"[\s\S]*?data-key="([^"]+)"/); key = k ? k[1] : "";
  } else {
    const b = html.match(/id="lyric-version-0"[^>]*>([\s\S]*?)<\/div>/); text = b ? strip(b[1]) : "";
    const ti = html.match(/<title>Hợp âm (.*?) - (.*?)<\/title>/); if (ti) { title = decode(ti[1]); artist = decode(ti[2]); }
    const r = html.match(/id="currentRhythmLabel(?:Mobile)?">([^<]+)</); style = r ? decode(r[1]).trim() : "";
    const k = html.match(/id="(?:currentTone|display-key)[^"]*"[^>]*>([A-G][#b]?m?)</); key = k ? k[1] : "";
  }
  text = tidy(text);
  if (!/\[[A-G]/.test(text)) return null;
  return { site, url, title: title.trim(), artist: artist.trim(), style, key, text: text.slice(0, 9000) };
}

/* hopamchuan's search page: song links in order, one per song */
export function searchHits(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/href="(https:\/\/hopamchuan\.com\/song\/\d+\/[a-z0-9-]+\/)(?:\?[^"]*)?"/g)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}
export const searchUrl = (q: string) => "https://hopamchuan.com/search?q=" + encodeURIComponent(q.trim().slice(0, 80));

/* the fetch itself (fetch is passed in so tests can fake it) */
export async function readSheet(input: { url?: unknown; q?: unknown }, get: (u: string) => Promise<string> = defaultGet): Promise<Page | { error: string }> {
  let url = typeof input.url === "string" ? input.url.trim() : "", alts: string[] = [];
  if (url && !siteOf(url)) return { error: "site" };
  if (!url) {
    const q = typeof input.q === "string" ? input.q.trim() : "";
    if (!q) return { error: "bad-input" };
    const hits = searchHits(await get(searchUrl(q)));
    if (!hits.length) return { error: "not-found" };
    url = hits[0]; alts = hits.slice(1, 4);
  }
  const p = parse(url, await get(url));
  return p ? Object.assign(p, alts.length ? { alts } : {}) : { error: "no-chords" };
}
async function defaultGet(u: string): Promise<string> {
  const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0 (compatible; GuitarAITutor/1.0)", "accept-language": "vi,en;q=0.8" }, redirect: "follow", signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error("http " + r.status);
  const t = await r.text(); return t.slice(0, 2_000_000);
}
