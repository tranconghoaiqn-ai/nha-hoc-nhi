// Supabase Edge Function "cu-sensei": Cú Sensei's AI answers, and each family's own AI key.
// Actions (POST JSON, signed-in family account only):
//   { action: "ask", mode, question, context, history }  -> { reply, model, provider, keyOwner }
//   { action: "key-info" }                               -> { provider, last4, own, canUseShared, gemini }
//   { action: "key-set", provider, key }                 -> checks the key with the provider, stores it encrypted
//   { action: "key-clear" }                              -> forgets the family's key
//   { action: "guitar-song", task: "song"|"tag", ... }   -> Guitar AI Tutor's song card / bulk tags (guitar-song.ts)
//   { action: "guitar-sheet", url? , q? }              -> a chord page read on the server, no AI (chord-page.ts)
// Which key answers: the family's own key if it saved one; else the shared key (ANTHROPIC_API_KEY) only for accounts
// listed in OWNER_EMAILS (comma list; "*" or unset = everyone, as in 0.2.0); else 402 need-key.
// Secrets: ANTHROPIC_API_KEY, OWNER_EMAILS, AI_KEYS_SECRET (needed for own keys), CU_SENSEI_MODEL, CU_SENSEI_DAILY_LIMIT,
//          CU_SENSEI_DAILY_LIMIT_OWN, ALLOWED_ORIGINS, GEMINI_ENABLED (leave unset: see providers.ts), GEMINI_MODEL.
import { createClient } from "npm:@supabase/supabase-js@2";
import { clean, messages, system, tidy } from "./prompt.ts";
import { ask, checkKey, DEFAULT_MODEL, geminiEnabled, isProvider, ProviderError, type Provider } from "./providers.ts";
import { last4, open, plausibleKey, seal } from "./keys.ts";
import { cleanSong } from "./guitar-song.ts";
import { guitarSong } from "./guitar-song-ai.ts";
import { readSheet } from "./chord-page.ts";

const env = (k: string) => Deno.env.get(k) || "";
const SHARED_KEY = env("ANTHROPIC_API_KEY");
const MODEL: Record<Provider, string> = { anthropic: env("CU_SENSEI_MODEL") || DEFAULT_MODEL.anthropic, gemini: env("GEMINI_MODEL") || DEFAULT_MODEL.gemini };
const DAILY = Number(env("CU_SENSEI_DAILY_LIMIT") || 80), DAILY_OWN = Number(env("CU_SENSEI_DAILY_LIMIT_OWN") || 200);
const OWNERS = env("OWNER_EMAILS").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
const ORIGINS = (env("ALLOWED_ORIGINS") || "https://tranconghoaiqn-ai.github.io,http://localhost:8080").split(",").map(s => s.trim()).filter(Boolean);
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

function cors(origin: string | null): Record<string, string> {
  return { "Access-Control-Allow-Origin": origin && ORIGINS.includes(origin) ? origin : ORIGINS[0], "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
}
const json = (status: number, body: unknown, h: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...h, "content-type": "application/json; charset=utf-8" } });
const sharedAllowed = (email: string) => !!SHARED_KEY && (!OWNERS.length || OWNERS.includes("*") || OWNERS.includes(email.toLowerCase()));

async function ownKey(userId: string): Promise<{ provider: Provider; key: string; last4: string } | null> {
  const { data } = await admin.from("family_ai_keys").select("provider, key_sealed, last4").eq("user_id", userId).maybeSingle();
  if (!data || !isProvider(data.provider)) return null;
  if (data.provider === "gemini" && !geminiEnabled()) return null;
  return { provider: data.provider, key: await open(data.key_sealed, userId), last4: data.last4 };
}

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return json(405, { error: "method" }, h);

  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: claims, error: authErr } = await admin.auth.getClaims(jwt);
  const userId = claims?.claims?.sub as string | undefined, email = String(claims?.claims?.email || "");
  if (authErr || !userId || claims?.claims?.role !== "authenticated") return json(401, { error: "auth" }, h);

  let body: Record<string, unknown>;
  try { const raw = await req.text(); if (raw.length > 12000) throw 0; body = JSON.parse(raw); if (!body || typeof body !== "object") throw 0; }
  catch (_) { return json(400, { error: "bad-input" }, h); }
  const action = body.action || "ask";

  if (action === "key-info") {
    const { data } = await admin.from("family_ai_keys").select("provider, last4").eq("user_id", userId).maybeSingle();
    return json(200, { provider: data?.provider || null, last4: data?.last4 || null, own: !!data, canUseShared: sharedAllowed(email), gemini: geminiEnabled() }, h);
  }
  if (action === "key-clear") {
    await admin.from("family_ai_keys").delete().eq("user_id", userId);
    return json(200, { ok: true }, h);
  }
  if (action === "key-set") {
    const provider = body.provider, key = typeof body.key === "string" ? body.key.trim() : "";
    if (!isProvider(provider)) return json(400, { error: "bad-input" }, h);
    if (provider === "gemini" && !geminiEnabled()) return json(400, { error: "provider-off" }, h);
    if (!plausibleKey(provider, key)) return json(400, { error: "bad-key" }, h);
    try { if (!(await checkKey(provider, key))) return json(400, { error: "bad-key" }, h); }
    catch (_) { return json(502, { error: "check-failed" }, h); }
    let sealed: string;
    try { sealed = await seal(key, userId); } catch (_) { return json(500, { error: "no-secret" }, h); }
    const { error } = await admin.from("family_ai_keys").upsert({ user_id: userId, provider, key_sealed: sealed, last4: last4(key), updated_at: new Date().toISOString() });
    if (error) return json(500, { error: "store" }, h);
    return json(200, { ok: true, provider, last4: last4(key) }, h);
  }
  /* a chord page, read here because the browser may not (no CORS); no AI, no daily count */
  if (action === "guitar-sheet") {
    try {
      const r = await readSheet({ url: body.url, q: body.q });
      return json("error" in r ? (r.error === "site" || r.error === "bad-input" ? 400 : 404) : 200, r, h);
    } catch (e) {
      console.error("cu-sensei guitar-sheet", e instanceof Error ? e.message : String(e));
      return json(502, { error: "fetch" }, h);
    }
  }
  if (action !== "ask" && action !== "guitar-song") return json(400, { error: "bad-input" }, h);

  let input, song;
  try { if (action === "ask") input = clean(body); else song = cleanSong(body); } catch (_) { return json(400, { error: "bad-input" }, h); }

  let use: { provider: Provider; key: string; owner: "family" | "shared" } | null = null;
  try { const k = await ownKey(userId); if (k) use = { provider: k.provider, key: k.key, owner: "family" }; }
  catch (_) { /* unreadable key (secret changed): fall through */ }
  if (!use && sharedAllowed(email)) use = { provider: "anthropic", key: SHARED_KEY, owner: "shared" };
  if (!use) return json(402, { error: "need-key" }, h);

  const { data: used, error: limErr } = await admin.rpc("cu_sensei_take", { p_user: userId, p_limit: use.owner === "family" ? DAILY_OWN : DAILY });
  if (limErr) return json(500, { error: "limit" }, h);
  if (used === -1) return json(429, { error: "daily-limit" }, h);

  if (song) {
    try {
      const r = await guitarSong(use.provider, use.key, MODEL[use.provider], song);
      return json(200, { ...r, provider: use.provider, keyOwner: use.owner }, h);
    } catch (e) {
      const code = e instanceof ProviderError ? e.code : "upstream";
      console.error("cu-sensei guitar-song", use.provider, use.owner, e instanceof Error ? e.message : String(e));
      return json(code === "bad-key" ? 402 : code === "rate" ? 503 : 502, { error: code === "bad-key" ? "bad-key" : "ai" }, h);
    }
  }
  input = input!;
  try {
    const a = await ask(use.provider, use.key, MODEL[use.provider], system(input.mode, input.context), messages(input));
    if (a.refused) return json(200, { reply: "", refused: true, model: a.model }, h);
    return json(200, { reply: tidy(a.text, input.mode), model: a.model, provider: use.provider, keyOwner: use.owner }, h);
  } catch (e) {
    const code = e instanceof ProviderError ? e.code : "upstream";
    console.error("cu-sensei", use.provider, use.owner, e instanceof Error ? e.message : String(e));
    return json(code === "bad-key" ? 402 : code === "rate" ? 503 : 502, { error: code === "bad-key" ? "bad-key" : "ai" }, h);
  }
});
