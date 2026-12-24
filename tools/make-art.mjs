/* Draws the family's own pictures as SVG: Cú and Rồng Nhỏ, one logo per game (all from one template: a glossy tile in
   the game's colour, small hills, a character with the same eyes, cheeks and smile), and the backgrounds.
   Everything is drawn here from simple shapes, nothing is copied from other apps.
   Run: node tools/make-art.mjs [outDir]   (default app/art). App icons (PNG) are made from logo-*.svg by make-icons.mjs. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const OUT = process.argv[2] || fileURLToPath(new URL("../app/art/", import.meta.url));
mkdirSync(OUT, { recursive: true });
const svg = (w, h, body, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>\n`;
const save = (n, s) => writeFileSync(join(OUT, n), s);

/* ---- shared parts ---- */
const eye = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r * .86}" ry="${r}" fill="#2b2f4a"/><circle cx="${x + r * .28}" cy="${y - r * .36}" r="${r * .34}" fill="#fff"/><circle cx="${x - r * .26}" cy="${y + r * .38}" r="${r * .16}" fill="#fff" opacity=".8"/>`;
const smile = (x, y, w, c = "#2b2f4a", s = 9) => `<path d="M${x - w} ${y}q${w} ${w * 1.15} ${w * 2} 0" fill="none" stroke="${c}" stroke-width="${s}" stroke-linecap="round"/>`;
const cheeks = (x, y, d, r = 15) => `<ellipse cx="${x - d}" cy="${y}" rx="${r * 1.25}" ry="${r * .85}" fill="#ff8f8f" opacity=".6"/><ellipse cx="${x + d}" cy="${y}" rx="${r * 1.25}" ry="${r * .85}" fill="#ff8f8f" opacity=".6"/>`;
const face = (x, y, k = 1, c) => eye(x - 44 * k, y, 21 * k) + eye(x + 44 * k, y, 21 * k) + cheeks(x, y + 30 * k, 76 * k, 15 * k) + smile(x, y + 24 * k, 20 * k, c, 9 * k);
const star = (x, y, r, f, extra = "") => { let p = ""; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .5 : r; p += (i ? "L" : "M") + (x + Math.cos(a) * q).toFixed(1) + " " + (y + Math.sin(a) * q).toFixed(1); } return `<path d="${p}Z" fill="${f}" stroke="${f}" stroke-width="${(r * .22).toFixed(1)}" stroke-linejoin="round" ${extra}/>`; };

/* ---- Cú: wings "down" or "up" (cheering) ---- */
function owl({ wings = "down", hat = true, scarf = true } = {}) {
  const W = "#a9652f", B = "#c27a3e", L = "#ffe3b8", O = "#f59a1c";
  const wing = wings === "up"
    ? `<path d="M118 300C60 262 28 190 40 128c4-20 28-18 32 0 10 44 40 80 78 110z" fill="${W}"/><path d="M394 300c58-38 90-110 78-172-4-20-28-18-32 0-10 44-40 80-78 110z" fill="${W}"/>`
    : `<path d="M116 268c-44 34-62 96-46 146 6 18 24 16 34 2l44-68z" fill="${W}"/><path d="M396 268c44 34 62 96 46 146-6 18-24 16-34 2l-44-68z" fill="${W}"/>`;
  return `${wing}
<path d="M196 462c-26 0-40 14-40 26h84c0-14-16-26-44-26zM316 462c-28 0-44 12-44 26h84c0-12-14-26-40-26z" fill="${O}"/>
<path d="M256 118C158 118 104 190 104 300s58 176 152 176 152-66 152-176S354 118 256 118z" fill="${B}"/>
<path d="M118 196C100 150 104 104 122 84c34 6 66 28 84 56zM394 196c18-46 14-92-4-112-34 6-66 28-84 56z" fill="${B}"/>
<path d="M130 158c-6-24-6-40 0-52 18 6 32 16 42 28zM382 158c6-24 6-40 0-52-18 6-32 16-42 28z" fill="#ffb7a0"/>
<path d="M256 292c-58 0-94 34-94 88 0 50 38 82 94 82s94-32 94-82c0-54-36-88-94-88z" fill="${L}"/>
<path d="M206 388q12 14 24 0M244 388q12 14 24 0M282 388q12 14 24 0M225 420q12 14 24 0M263 420q12 14 24 0" fill="none" stroke="#e8b877" stroke-width="7" stroke-linecap="round"/>
<circle cx="192" cy="236" r="70" fill="${L}"/><circle cx="320" cy="236" r="70" fill="${L}"/><path d="M226 200q30-34 60 0v70h-60z" fill="${L}"/>
<circle cx="196" cy="236" r="48" fill="#fff"/><circle cx="316" cy="236" r="48" fill="#fff"/>
${eye(202, 238, 33)}${eye(310, 238, 33)}
${cheeks(256, 290, 104, 17)}
<path d="M238 262q18-10 36 0c2 14-8 32-18 38-10-6-20-24-18-38z" fill="${O}"/><path d="M240 276q16 8 32 0" stroke="#d47b08" stroke-width="5" fill="none" stroke-linecap="round"/>
${scarf ? `<path d="M134 318q122 54 244 0l8 32q-130 58-260 0z" fill="#3f62d8"/><path d="M286 352l44 74 32-18-32-72z" fill="#2f48aa"/>${star(268, 354, 15, "#ffd23f")}` : ""}
${hat ? `<path d="M256 40L128 92l128 50 128-50z" fill="#33408f"/><path d="M182 112v30q74 34 148 0v-30l-74 30z" fill="#28336f"/><path d="M372 98v44" stroke="#ffd23f" stroke-width="7" stroke-linecap="round"/><circle cx="372" cy="152" r="12" fill="#ffd23f"/>` : ""}`;
}
/* ---- Rồng Nhỏ ---- */
const dragon = () => `
<path d="M372 402c64 10 92-22 88-66 32 14 34 56 14 86-26 38-76 46-118 26z" fill="#3fa85c"/><path d="M452 344l10-36 28 30z" fill="#ffc93c"/>
<path d="M132 262C60 208 32 232 22 284c30-8 38 8 40 26 20-10 34 0 40 18 16-8 34-10 46-4z" fill="#ff9b6a"/><path d="M380 262c72-54 100-30 110 22-30-8-38 8-40 26-20-10-34 0-40 18-16-8-34-10-46-4z" fill="#ff9b6a"/>
<path d="M170 134C150 92 158 62 176 44c22 18 38 44 40 74zM342 134c20-42 12-72-6-90-22 18-38 44-40 74z" fill="#ffc93c"/>
<path d="M256 26l24 50h-48z" fill="#ff9b6a"/>
<path d="M190 474a40 22 0 1 1-1 0zM324 474a40 22 0 1 1-1 0z" fill="#3fa85c"/>
<path d="M256 262c-84 0-120 60-120 124 0 66 52 98 120 98s120-32 120-98c0-64-36-124-120-124z" fill="#56c271"/>
<path d="M256 312c-48 0-74 34-74 82s32 74 74 74 74-26 74-74-26-82-74-82z" fill="#fff0c2"/><path d="M196 372q60 20 120 0M190 408q66 22 132 0M204 442q52 16 104 0" stroke="#f0cf86" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M256 70c-100 0-148 56-148 124 0 72 60 116 148 116s148-44 148-116C404 126 356 70 256 70z" fill="#56c271"/>
<ellipse cx="256" cy="248" rx="92" ry="54" fill="#8fe0a0"/><ellipse cx="226" cy="224" rx="8" ry="6" fill="#2f8a4b"/><ellipse cx="286" cy="224" rx="8" ry="6" fill="#2f8a4b"/>
<circle cx="188" cy="176" r="42" fill="#fff"/><circle cx="324" cy="176" r="42" fill="#fff"/>${eye(194, 180, 29)}${eye(318, 180, 29)}
${cheeks(256, 232, 118, 17)}${smile(256, 252, 32, "#2b2f4a", 9)}<path d="M282 270l10 18 10-24z" fill="#fff"/>`;

/* ---- a logo tile ---- */
function tile(c1, c2, body, { hill = "#fff", o = .2 } = {}) {
  return svg(512, 512, `<rect width="512" height="512" rx="118" fill="url(#g)"/><g clip-path="url(#c)"><circle cx="410" cy="96" r="150" fill="#fff" opacity=".13"/><circle cx="410" cy="96" r="92" fill="#fff" opacity=".13"/>
<path d="M-10 420q130-90 270-30t270-40v180H-10z" fill="${hill}" opacity="${o}"/><g data-art="">${body}</g></g><path d="M118 12h276c60 0 104 44 106 100" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".45"/>`,
  `<linearGradient id="g" x2="0" y2="1"><stop stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><clipPath id="c"><rect width="512" height="512" rx="118"/></clipPath>`);
}
const at = (x, y, k, s, r = 0) => `<g transform="translate(${x} ${y}) scale(${k})${r ? ` rotate(${r} 256 256)` : ""}">${s}</g>`;
const shade = (x, y, rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * .13}" fill="#1b2050" opacity=".2"/>`;

const house = `${shade(256, 456, 176)}
<rect x="338" y="96" width="46" height="96" rx="8" fill="#d8433f"/><rect x="330" y="86" width="62" height="24" rx="10" fill="#fff"/>
<path d="M112 226h288v206a24 24 0 0 1-24 24H136a24 24 0 0 1-24-24z" fill="#fff6e2"/><path d="M112 226h288v34q-144 40-288 0z" fill="#f0d9ae"/>
<path d="M256 58L58 226c-16 16-6 40 18 40h360c24 0 34-24 18-40z" fill="#f2584f"/><path d="M256 58L58 226c-16 16-6 40 18 40h12L256 118l168 148h12c24 0 34-24 18-40z" fill="#ff7a66"/>
<circle cx="256" cy="334" r="118" fill="#33408f"/><circle cx="256" cy="334" r="118" fill="none" stroke="#ffc93c" stroke-width="16"/>
<svg x="146" y="222" width="220" height="222" viewBox="76 30 360 364">${owl({ wings: "down" })}</svg>
<path d="M136 456q8-40 40-40 26 0 34 20 20-6 28 20zM296 456q6-24 28-20 10-22 36-20 28 4 32 40z" fill="#4fbf6d"/>`;
const knight = `${shade(262, 452, 140)}
<path d="M150 452c-10 0-18-8-18-18 0-22 16-34 34-38h188c18 4 34 16 34 38 0 10-8 18-18 18z" fill="#f2a71b"/><rect x="164" y="374" width="194" height="32" rx="16" fill="#ffd25a"/>
<path d="M176 380c6-54 42-70 44-108-26 22-48 34-74 32-34-2-50-34-36-60 20-38 48-62 62-104 8-24 28-40 52-46l-2-44c26 6 46 20 58 42 70 10 108 66 108 144 0 58-26 96-32 144z" fill="#fffaf0"/>
<path d="M282 92c70 10 106 66 106 144 0 58-26 96-32 144h-38c10-56 34-92 30-152-4-58-26-104-66-136z" fill="#ffb7a0"/>
<path d="M222 50l2 44 44-2c-12-22-24-34-46-42z" fill="#ffb7a0"/>
${eye(222, 176, 24)}<ellipse cx="190" cy="226" rx="20" ry="13" fill="#ff8f8f" opacity=".6"/><path d="M132 268q18 14 38 2" stroke="#2b2f4a" stroke-width="8" stroke-linecap="round" fill="none"/><ellipse cx="128" cy="236" rx="6" ry="5" fill="#2b2f4a"/>
<path d="M250 60l-2-46 32 22 22-32 20 34 36-16-10 50q-48-22-98-12z" fill="#ffc93c" transform="translate(-6 34) rotate(16 300 40)"/>`;
const kana = `${shade(250, 446, 150)}<rect x="88" y="88" width="312" height="348" rx="46" fill="#e2e8ff"/><rect x="88" y="76" width="312" height="344" rx="46" fill="#fffdf6"/>
<path d="M244 96v304M108 248h272" stroke="#e6dcc4" stroke-width="5" stroke-dasharray="14 14"/>
<g fill="none" stroke="#2b2f4a" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"><path d="M158 164q84 8 168-14"/><path d="M232 116q-12 120 12 242" /><path d="M306 206c-24 78-84 146-128 146-34 0-34-44-8-74 34-40 104-62 150-42 44 20 44 92-28 124"/></g>
<g transform="rotate(38 392 330)"><rect x="356" y="170" width="72" height="196" rx="14" fill="#ff7a66"/><rect x="356" y="170" width="26" height="196" rx="13" fill="#ff9b86"/><rect x="352" y="150" width="80" height="34" rx="12" fill="#ffc93c"/><path d="M356 362h72l-36 74z" fill="#ffe3b8"/><path d="M380 412h24l-12 26z" fill="#2b2f4a"/>${face(392, 262, .52)}</g>`;
const apple = (x, y, k, f = true) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-34C-40-66-88-40-84 14c4 50 40 78 62 74q22-8 44 0c22 4 58-24 62-74C88-40 40-66 0-34z" fill="#f2584f"/><path d="M0-32q0-30 14-44" stroke="#7a4a22" stroke-width="11" stroke-linecap="round" fill="none"/><path d="M12-52c14-30 42-32 58-26-6 24-32 38-58 26z" fill="#4fbf6d"/>${f ? face(0, 8, .62) : ""}</g>`;
const sudoku = `${shade(256, 452, 170)}<rect x="74" y="82" width="364" height="364" rx="56" fill="#c96f00"/><rect x="74" y="70" width="364" height="364" rx="56" fill="#fff8e8"/>
<rect x="94" y="90" width="154" height="154" rx="34" fill="#ffe0dc"/><rect x="264" y="90" width="154" height="154" rx="34" fill="#e2e9ff"/><rect x="94" y="260" width="154" height="154" rx="34" fill="#dff5e2"/><rect x="264" y="260" width="154" height="154" rx="34" fill="#fff0bd"/>
${apple(171, 168, .74)}
<path d="M356 126l-44 0-6 40c40-14 66 2 66 26 0 26-34 38-66 20" fill="none" stroke="#3f62d8" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M190 292l-54 66h72M190 330v54" fill="none" stroke="#2a9159" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/>
${star(341, 338, 54, "#ffb81f")}${face(341, 336, .5)}`;
const disc = (x, y, r, ring) => `<circle cx="${x}" cy="${y + r * .11}" r="${r}" fill="#b0732c"/><circle cx="${x}" cy="${y}" r="${r}" fill="#ffd891"/><circle cx="${x}" cy="${y}" r="${r * .82}" fill="#ffe7b6" stroke="${ring}" stroke-width="${r * .07}"/>`;
const tuong = `${shade(262, 456, 170)}${disc(352, 196, 112, "#33408f")}<path d="M302 176h100M352 126v104M316 232h72" stroke="#33408f" stroke-width="20" stroke-linecap="round"/>
${disc(220, 296, 150, "#d8333c")}${face(220, 306, 1.2)}
<path d="M112 206q108-74 216 0l-14 28q-94-52-188 0z" fill="#d8333c"/><path d="M136 188q8-74 84-86 76 12 84 86-84-44-168 0z" fill="#f2584f"/><path d="M220 60l14 44h-28z" fill="#ffc93c"/><circle cx="220" cy="62" r="16" fill="#ffc93c"/>${star(220, 154, 21, "#ffd23f")}`;
const vay = `<g transform="translate(256 270) rotate(-6)"><rect x="-190" y="-176" width="380" height="380" rx="52" fill="#b0732c"/><rect x="-190" y="-190" width="380" height="380" rx="52" fill="#f2c072"/><path d="M-120-190v380M0-190v380M120-190v380M-190-120h380M-190 0h380M-190 120h380" stroke="#b98238" stroke-width="8"/></g>
<circle cx="330" cy="212" r="100" fill="#c9d0e4"/><circle cx="330" cy="200" r="100" fill="#fff"/>${face(330, 200, .85)}
<circle cx="190" cy="336" r="108" fill="#15172b"/><circle cx="190" cy="324" r="108" fill="#383d63"/><path d="M120 270q26-42 74-42" stroke="#fff" stroke-width="13" stroke-linecap="round" fill="none" opacity=".35"/>
<circle cx="150" cy="326" r="29" fill="#fff"/><circle cx="230" cy="326" r="29" fill="#fff"/>${eye(153, 328, 20)}${eye(227, 328, 20)}${cheeks(190, 362, 72, 14)}${smile(190, 360, 18, "#fff", 9)}`;
const balloon = (x, y, r, c, d) => `<path d="M${x} ${y + r * 1.2}q${d} 60 0 130" stroke="#fff" stroke-width="5" fill="none" opacity=".8"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.18}" fill="${c}"/><path d="M${x - 9} ${y + r * 1.3}l9-14 9 14z" fill="${c}"/><ellipse cx="${x - r * .35}" cy="${y - r * .5}" rx="${r * .18}" ry="${r * .3}" fill="#fff" opacity=".6" transform="rotate(25 ${x - r * .35} ${y - r * .5})"/>`;
const skill = `${balloon(76, 134, 44, "#ff7a66", -18)}${balloon(436, 118, 48, "#ffc93c", 16)}${shade(256, 470, 110)}${at(52, 40, .8, owl({ wings: "up", hat: false }))}${star(150, 70, 20, "#ffe27a")}${star(360, 60, 15, "#fff")}<path d="M178 122q78-42 156 0" stroke="#ff7a66" stroke-width="26" stroke-linecap="round" fill="none"/>`;
const guitar = `${shade(230, 456, 130)}<g transform="translate(14 44) scale(.9)"><g transform="rotate(32 256 256)"><rect x="232" y="6" width="48" height="230" rx="12" fill="#8a4f24"/><rect x="220" y="-26" width="72" height="66" rx="16" fill="#5e3416"/><circle cx="212" cy="-6" r="10" fill="#ffd25a"/><circle cx="212" cy="22" r="10" fill="#ffd25a"/><circle cx="300" cy="-6" r="10" fill="#ffd25a"/><circle cx="300" cy="22" r="10" fill="#ffd25a"/>
<path d="M256 180c-68 0-92 34-86 76 4 26-46 44-46 108 0 68 60 104 132 104s132-36 132-104c0-64-50-82-46-108 6-42-18-76-86-76z" fill="#f2a24a"/><path d="M256 200c-54 0-72 26-68 58 4 34-44 50-44 106 0 56 50 84 112 84s112-28 112-84c0-56-48-72-44-106 4-32-14-58-68-58z" fill="#ffc37a"/><circle cx="256" cy="258" r="38" fill="#5e3416"/><path d="M246 30v400M266 30v400" stroke="#fff3d6" stroke-width="4"/><rect x="206" y="322" width="100" height="16" rx="8" fill="#8a4f24"/></g><g transform="translate(-64 122)">${face(256, 262, .95)}</g></g>`;

save("cu.svg", svg(512, 512, owl()));
save("cu-vui.svg", svg(512, 512, owl({ wings: "up" })));
save("rong.svg", svg(512, 512, dragon()));
save("logo-nha.svg", tile("#8fdcff", "#3f8be6", house, { hill: "#5ccf7a", o: 1 }));
save("logo-conhi.svg", tile("#7be08f", "#1f9a55", knight));
save("logo-kana-nhi.svg", tile("#8fa8ff", "#3350c8", kana));
save("logo-sudoku.svg", tile("#ffd469", "#f08a12", sudoku));
save("logo-co-tuong.svg", tile("#ff9d8a", "#d5394a", tuong));
save("logo-co-vay.svg", tile("#7fe3d6", "#128a8e", vay));
save("logo-ky-nang.svg", tile("#c9a2ff", "#7a45d6", skill));
save("logo-guitar.svg", tile("#7a6cf0", "#33308f", guitar));

/* ---- backgrounds ---- */
const cloud = (x, y, k, o = .9) => `<g transform="translate(${x} ${y}) scale(${k})" fill="#fff" opacity="${o}"><circle cx="0" cy="0" r="34"/><circle cx="42" cy="-16" r="44"/><circle cx="92" cy="0" r="36"/><rect x="-32" y="-2" width="158" height="38" rx="19"/></g>`;
const tree = (x, y, k, c = "#74cf87") => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-10" y="-50" width="20" height="60" rx="8" fill="#b98352"/><circle cx="0" cy="-96" r="52" fill="${c}"/><circle cx="-34" cy="-66" r="36" fill="${c}"/><circle cx="34" cy="-66" r="36" fill="${c}"/><circle cx="-14" cy="-112" r="16" fill="#fff" opacity=".22"/></g>`;
const flower = (x, y, c) => `<g transform="translate(${x} ${y})"><path d="M0 0v18" stroke="#58b56c" stroke-width="4" stroke-linecap="round"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="${(Math.sin(a * Math.PI / 180) * 7).toFixed(1)}" cy="${(-Math.cos(a * Math.PI / 180) * 7).toFixed(1)}" r="5.5" fill="${c}"/>`).join("")}<circle r="4.5" fill="#ffd23f"/></g>`;
const flowers = [[90, 356, "#ff9bb0"], [260, 372, "#fff"], [470, 366, "#ffb26b"], [700, 376, "#fff"], [930, 362, "#ff9bb0"], [1170, 374, "#c9a2ff"], [1380, 358, "#fff"], [1530, 372, "#ffb26b"]].map(f => flower(...f)).join("");
/* pale hills for the foot of every page: quiet enough to read text over */
save("dong-co.svg", svg(1600, 400, `<path d="M0 210q220-130 470-40t480-30 650 40v220H0z" fill="#d3f0cf"/>${tree(170, 210, .8, "#a9dfae")}${tree(1330, 176, .95, "#a9dfae")}${tree(1440, 200, .7, "#b8e6b8")}${tree(690, 196, .55, "#b8e6b8")}<path d="M0 290q300-90 640-10t960-30v150H0z" fill="#b4e3b2"/><path d="M0 350q420-60 800-10t800-10v70H0z" fill="#95d597"/>${flowers}`));
save("may.svg", svg(1600, 300, cloud(150, 90, 1, .95) + cloud(620, 60, .7, .8) + cloud(1060, 110, .9, .85) + cloud(1400, 62, .75, .9)));
/* the playground: the stage of Sân Kỹ Năng when the camera picture is off */
save("san-choi.svg", svg(960, 720, `<rect width="960" height="720" fill="url(#s)"/><circle cx="820" cy="110" r="60" fill="#ffdf6b"/><circle cx="820" cy="110" r="84" fill="#ffdf6b" opacity=".3"/>${cloud(90, 120, 1)}${cloud(500, 84, .8)}
<path d="M0 430q200-90 430-30t530-20v340H0z" fill="#b9e8b0"/>${tree(70, 470, 1.25)}${tree(905, 440, 1.1, "#63c47a")}
<g><path d="M150 560l44-190M238 560l-44-190" stroke="#ff9f43" stroke-width="14" stroke-linecap="round"/><path d="M150 560l44-190M238 560l-44-190" stroke="#fff" stroke-width="3" opacity=".4"/><path d="M194 372h130" stroke="#ff9f43" stroke-width="14" stroke-linecap="round"/><path d="M324 372l-40 188M324 372l44 188" stroke="#ff9f43" stroke-width="14" stroke-linecap="round"/><path d="M236 376v120M286 376v120" stroke="#8a93b8" stroke-width="5"/><rect x="222" y="492" width="78" height="14" rx="7" fill="#f2584f"/></g>
<g><path d="M716 560V376M786 560V376" stroke="#3f8be6" stroke-width="14" stroke-linecap="round"/><path d="M716 420h70M716 464h70M716 508h70" stroke="#3f8be6" stroke-width="10"/><path d="M784 380q40 0 60 60t84 110" stroke="#ffc93c" stroke-width="34" stroke-linecap="round" fill="none"/><path d="M784 372q48 2 68 60t80 104" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".6"/><path d="M696 376l55-60 55 60z" fill="#f2584f"/></g>
<path d="M0 540q260-50 520-14t440-14v208H0z" fill="#8ed68f"/><ellipse cx="480" cy="650" rx="360" ry="52" fill="#f6e3b0"/><ellipse cx="480" cy="646" rx="330" ry="42" fill="#ffefc4"/>${flower(80, 620, "#fff")}${flower(150, 676, "#ff9bb0")}${flower(840, 640, "#c9a2ff")}${flower(900, 690, "#fff")}`,
  `<linearGradient id="s" x2="0" y2="1"><stop stop-color="#a5e0ff"/><stop offset=".62" stop-color="#e9f8ff"/></linearGradient>`));
console.log("art written to", OUT);
