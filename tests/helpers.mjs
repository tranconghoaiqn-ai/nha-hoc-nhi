// Loads the browser scripts that have no DOM (catalog, family) into Node for the unit tests.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
export const APP = fileURLToPath(new URL("../app/", import.meta.url));
export const CATALOG = require(APP + "js/core/catalog.js");
export const Family = require(APP + "js/core/family.js");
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
