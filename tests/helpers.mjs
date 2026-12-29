// Loads the browser scripts that have no DOM (catalog, family) into Node for the unit tests.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
export const APP = fileURLToPath(new URL("../app/", import.meta.url));
export const CATALOG = require(APP + "js/core/catalog.js");
export const Family = require(APP + "js/core/family.js");
export const PlayData = require(APP + "js/core/play-data.js");
export const Faces = require(APP + "js/core/faces.js");
globalThis.Family = Family;
export const Sensei = require(APP + "js/core/sensei.js");
/* Guitar AI Tutor's cores (app/games/guitar/core) */
const GUITAR = APP + "games/guitar/core/";
export const GPitch = require(GUITAR + "pitch.js");
export const GMusic = require(GUITAR + "music.js");
export const GRhythm = require(GUITAR + "rhythm.js");
export const GXlsx = require(GUITAR + "xlsx.js");
export const GSongbook = require(GUITAR + "songbook.js");
/* Cờ tướng Nhí and Cờ vây Nhí (app/games/co-tuong, app/games/co-vay) and their shared learning path (app/games/kit) */
export const XQ = require(APP + "games/co-tuong/xq-core.js");
export const XQAI = require(APP + "games/co-tuong/xq-ai.js");
export const XQLessons = require(APP + "games/co-tuong/xq-lessons.js");
export const GO = require(APP + "games/co-vay/go-core.js");
export const GOAI = require(APP + "games/co-vay/go-ai.js");
export const GOLessons = require(APP + "games/co-vay/go-lessons.js");
export const Course = require(APP + "games/kit/course.js");
export const GPatterns = require(GUITAR + "patterns.js");
globalThis.GPatterns = GPatterns; globalThis.GMusic = GMusic;
export const GCoach = require(GUITAR + "coach.js");
export const GTheory = require(GUITAR + "theory.js");
export const GVary = require(GUITAR + "vary.js");
export const GRead = require(GUITAR + "reading.js");
export const GSheet = require(GUITAR + "sheet.js");
export const GIntro = require(GUITAR + "intro.js");
export const GTranscribe = require(GUITAR + "transcribe.js");
export const GSample = require(GUITAR + "sample.js");
/* Sân Kỹ Năng (app/games/ky-nang): pose maths, content, progress */
export const PoseCore = require(APP + "games/ky-nang/pose-core.js");
export const KNContent = require(APP + "games/ky-nang/kn-content.js");
globalThis.KNContent = KNContent;
export const KNContent2 = require(APP + "games/ky-nang/kn-content2.js");
globalThis.KNContent2 = KNContent2;
export const KNContent3 = require(APP + "games/ky-nang/kn-content3.js");
globalThis.KNContent3 = KNContent3;
export const KNPop = require(APP + "games/ky-nang/kn-pop.js");
globalThis.KNPop = KNPop;
export const KNCourse = require(APP + "games/ky-nang/kn-course.js");
