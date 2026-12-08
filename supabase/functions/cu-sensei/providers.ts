// The AI providers Cú Sensei can call. Claude (Anthropic) is the default and the only one turned on.
// Gemini is written and tested for shape but stays OFF unless the secret GEMINI_ENABLED=true is set: the Gemini API
// Additional Terms forbid use in services "directed towards or likely to be accessed by individuals under the age of 18",
// which a children's learning app is. Turn it on only if Google's terms for your channel (e.g. Vertex AI) allow it.
import Anthropic from "npm:@anthropic-ai/sdk@1.17.0";

export type Provider = "anthropic" | "gemini";
export interface Turn { role: "user" | "assistant"; content: string }
export interface Answer { text: string; model: string; refused: boolean }

export const DEFAULT_MODEL: Record<Provider, string> = { anthropic: "claude-opus-5-5", gemini: "gemini-2.5-flash" };
export const geminiEnabled = () => (Deno.env.get("GEMINI_ENABLED") || "").toLowerCase() === "true";
export const isProvider = (p: unknown): p is Provider => p === "anthropic" || p === "gemini";

export class ProviderError extends Error { constructor(public code: "bad-key" | "rate" | "upstream", msg: string) { super(msg); } }

/* Fast mode: the same model with up to 2.5x higher output speed, at twice the price ($8 / $40 per MTok on Claude Opus 5.5).
   On by default for the models that have it; CU_SENSEI_SPEED=standard turns it off. If fast capacity is used up (429) or
   overloaded (529), the same request is sent once more at standard speed, so a reply never fails because of fast mode.
   A refused fast request falls back server-side ("default") at fast speed where that model has it, else at standard speed. */
const FAST_MODELS = new Set(["claude-opus-5-5", "claude-fable-5-2", "claude-mythos-5-2"]);
export const fastFor = (model: string): boolean => (Deno.env.get("CU_SENSEI_SPEED") || "fast").toLowerCase() === "fast" && FAST_MODELS.has(model);

async function claude(key: string, model: string, system: string, messages: Turn[]): Promise<Answer> {
  const fast = fastFor(model);
  const params = {
    model, max_tokens: 2000, output_config: { effort: "low" as const },
    betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const,
    system, messages,
  };
  try {
    let res;
    if (fast) {
      try { res = await new Anthropic({ apiKey: key, maxRetries: 0 }).beta.messages.create({ ...params, speed: "fast" }); }
      catch (e) {
        if (!(e instanceof Anthropic.RateLimitError || (e instanceof Anthropic.APIError && (e.status === 529 || e.status === 503)))) throw e;
        res = await new Anthropic({ apiKey: key, maxRetries: 1 }).beta.messages.create(params);
      }
    } else res = await new Anthropic({ apiKey: key, maxRetries: 1 }).beta.messages.create(params);
    if (res.stop_reason === "refusal") return { text: "", model: res.model, refused: true };
    const text = res.content.filter(b => b.type === "text").map(b => (b as { text: string }).text).join("\n");
    return { text, model: res.model, refused: false };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new ProviderError("bad-key", e.message);
    if (e instanceof Anthropic.RateLimitError) throw new ProviderError("rate", e.message);
    if (e instanceof Anthropic.APIError) throw new ProviderError("upstream", e.status + " " + e.message);
    throw e;
  }
}

async function gemini(key: string, model: string, system: string, messages: Turn[]): Promise<Answer> {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: 800 },
    }),
  });
  if (r.status === 400 || r.status === 401 || r.status === 403) throw new ProviderError("bad-key", "gemini " + r.status);
  if (r.status === 429) throw new ProviderError("rate", "gemini 429");
  if (!r.ok) throw new ProviderError("upstream", "gemini " + r.status);
  const j = await r.json();
  const c = j.candidates && j.candidates[0];
  if (!c || c.finishReason === "SAFETY" || c.finishReason === "PROHIBITED_CONTENT") return { text: "", model, refused: true };
  const text = (c.content?.parts || []).map((p: { text?: string }) => p.text || "").join("");
  return { text, model, refused: false };
}

export function ask(provider: Provider, key: string, model: string, system: string, messages: Turn[]): Promise<Answer> {
  if (provider === "gemini") { if (!geminiEnabled()) throw new ProviderError("upstream", "gemini off"); return gemini(key, model, system, messages); }
  return claude(key, model, system, messages);
}

/* a cheap call that proves a key works, before it is saved */
export async function checkKey(provider: Provider, key: string): Promise<boolean> {
  if (provider === "gemini") {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": key } });
    return r.ok;
  }
  try { await new Anthropic({ apiKey: key, maxRetries: 0 }).models.list({ limit: 1 }); return true; }
  catch (e) { if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return false; throw e; }
}

