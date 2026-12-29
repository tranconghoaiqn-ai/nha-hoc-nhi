// Supabase Edge Function "noi-may" (nối máy): a one-time code that signs a second device in, shown on a device that is
// already signed in, so nobody has to open a mail. One file, no secrets to set (the two below are always there).
// POST, signed-in family account only -> { code, email }. The code is Supabase's own sign-in code for that same account
// (verifyOtp type "email"): used once, expires like the link in a mail. It is never stored or logged here.
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string) => Deno.env.get(k) || "";
const ORIGINS = (env("ALLOWED_ORIGINS") || "https://tranconghoaiqn-ai.github.io,http://localhost:8080").split(",").map(s => s.trim()).filter(Boolean);
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const h: Record<string, string> = { "Access-Control-Allow-Origin": origin && ORIGINS.includes(origin) ? origin : ORIGINS[0], "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...h, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return json(405, { error: "method" });

  /* getUser asks the auth server, so a session that was signed out cannot make codes */
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who, error: bad } = await admin.auth.getUser(jwt);
  const email = who?.user?.email;
  if (bad || !email) return json(401, { error: "auth" });

  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const code = data?.properties?.email_otp;
  if (error || !code) return json(500, { error: "code" });
  return json(200, { code, email });
});
