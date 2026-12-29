// The rules every screen is held to, run inside the page (see BO-KIEM-TRA.md).
// Returns a list of { rule, where, what }. Used by ux.e2e.test.mjs, for the hub and for every game.
export const AUDIT = `(() => {
  const W = document.documentElement.clientWidth, H = innerHeight, out = [];
  const add = (rule, e, what) => out.push({ rule, where: (e.id ? "#" + e.id : e.tagName.toLowerCase() + (typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\\s+/).join(".") : "")), what });
  const seen = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && !e.closest("[inert]") && (!e.checkVisibility || e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })); };
  /* the nearest box that lets the user scroll to it (or null: only the page itself) */
  const scroller = (e, axis) => { for (let p = e.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) { const s = getComputedStyle(p)["overflow" + axis]; if (/auto|scroll/.test(s)) return p; } return null; };
  const fixed = e => { for (let p = e; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === "fixed") return true; return false; };
  const pressable = [...document.querySelectorAll("button,a[href],select,input:not([type=hidden]),summary,[role=button]")].filter(seen);
  for (const e of pressable) {
    const r = e.getBoundingClientRect(), label = (e.getAttribute("aria-label") || e.textContent || e.placeholder || e.title || "").trim().slice(0, 40);
    if ((r.right > W + 2 || r.left < -2) && !scroller(e, "X")) add("cat-ngang", e, label + " " + Math.round(r.left) + ".." + Math.round(r.right) + "/" + W);
    if (fixed(e) && (r.bottom > H + 2 || r.top < -2) && !scroller(e, "Y")) add("khong-cuon-toi", e, label + " " + Math.round(r.top) + ".." + Math.round(r.bottom) + "/" + H);
    if (/^(INPUT|SELECT)$/.test(e.tagName) && !/checkbox|radio|range|file|color/.test(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16) add("chu-o-nhap-nho", e, getComputedStyle(e).fontSize);
    if (e.tagName === "BUTTON" && !label && !e.querySelector("img[alt]:not([alt=''])") && !e.closest("[aria-hidden=true]")) add("nut-khong-ten", e, "");
    if (/^(BUTTON|SUMMARY)$/.test(e.tagName) && (r.height < 24 || r.width < 24)) add("nut-qua-nho", e, label + " " + Math.round(r.width) + "x" + Math.round(r.height));
  }
  if (document.documentElement.scrollWidth > W + 2) add("trang-tran-ngang", document.documentElement, document.documentElement.scrollWidth + "/" + W);
  const ids = [...document.querySelectorAll("[id]")].map(e => e.id), twice = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
  if (twice.length) add("trung-id", document.body, twice.join(", "));
  const raw = document.body.innerText.match(/\\b(undefined|NaN|null|\\[object Object\\])\\b/); if (raw) add("chu-loi", document.body, raw[0]);
  return out;
})()`;
export const FMT = l => l.map(x => x.rule + " " + x.where + " " + x.what).join("\n");
