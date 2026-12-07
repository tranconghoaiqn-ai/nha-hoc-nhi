// Families' own AI keys, encrypted at rest with AES-GCM under the secret AI_KEYS_SECRET (any long random string).
// The plain key exists only inside this function while it calls the provider; it is never sent back to the app.
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function master(): Promise<CryptoKey> {
  const s = Deno.env.get("AI_KEYS_SECRET") || "";
  if (s.length < 24) throw new Error("AI_KEYS_SECRET missing or too short");
  const raw = await crypto.subtle.digest("SHA-256", enc.encode("cu-sensei-keys:" + s));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
/* "v1.<iv>.<ciphertext>", the user id bound in as additional data so a row cannot be copied to another account */
export async function seal(plain: string, userId: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(userId) }, await master(), enc.encode(plain)));
  return "v1." + b64(iv) + "." + b64(ct);
}
export async function open(sealed: string, userId: string): Promise<string> {
  const [v, iv, ct] = sealed.split(".");
  if (v !== "v1" || !iv || !ct) throw new Error("bad sealed key");
  return dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv), additionalData: enc.encode(userId) }, await master(), unb64(ct)));
}
export const last4 = (k: string) => k.slice(-4);

/* the shape of a key, checked before any network call */
export function plausibleKey(provider: "anthropic" | "gemini", key: string): boolean {
  if (key.length < 20 || key.length > 300 || /\s/.test(key)) return false;
  return provider === "anthropic" ? key.startsWith("sk-ant-") : /^AIza[0-9A-Za-z_\-]{30,}$/.test(key);
}
