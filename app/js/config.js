"use strict";
/* Version and build id (tools/stamp.mjs writes build). Never put a secret key in this file: everyone can read it. */
const APP = { id: "nha-hoc-nhi", version: "0.18.1", build: "95de526d85" };
/* The family account (the same Supabase project and sign-in as Cờ Nhí; the publishable key is meant to be public).
   Cú Sensei's AI answers come from the Edge Function "cu-sensei", which holds the AI key on the server. */
const CLOUD = { url: "https://qbvtlrkdysxphljaiohg.supabase.co", key: "sb_publishable_xaMMtLQ388RFJ7yld4Lbig_X0A6aUrx", authKey: "coNhi.auth" };
const SENSEI = { fn: "cu-sensei", timeoutMs: 20000 };
/* Who runs this copy of the app, shown on the privacy page (chinh-sach.html). Fill in before sharing outside the family. */
const OPERATOR = { name: "", contact: "" };
