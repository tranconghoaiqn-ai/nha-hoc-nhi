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
