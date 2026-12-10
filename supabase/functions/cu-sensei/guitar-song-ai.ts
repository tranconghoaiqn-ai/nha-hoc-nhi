// The network half of action "guitar-song" (see guitar-song.ts). Claude with web search + web fetch when the learner
// asks Cú to look the song up; a plain call otherwise (and always for Gemini keys, which get no web tools here).
import Anthropic from "npm:@anthropic-ai/sdk@1.17.0";
import { ask, ProviderError, type Provider } from "./providers.ts";
import { finalText, parseSong, parseTag, seenUrls, SONG_SYSTEM, songUser, TAG_SYSTEM, tagUser, type SongInput, type TagInput } from "./guitar-song.ts";

/* web tools: a few searches and page reads per song keep the cost and the wait small (about 20-60 s) */
const WEB_TOOLS = [
  { type: "web_search_20260318", name: "web_search", max_uses: 3, user_location: { type: "approximate", country: "VN" } },
  { type: "web_fetch_20260318", name: "web_fetch", max_uses: 3, max_content_tokens: 6000 },
];

async function claudeWeb(key: string, model: string, input: SongInput) {
  const client = new Anthropic({ apiKey: key, maxRetries: 1, timeout: 140_000 });
  const messages: { role: "user" | "assistant"; content: unknown }[] = [{ role: "user", content: songUser(input) }];
  const all: { type: string; text?: string; content?: unknown }[] = [];
  let res: any = null;
  /* a long search can pause the turn: send the partial answer back so Cú carries on (at most 3 times) */
  for (let round = 0; round < 4; round++) {
    res = await client.beta.messages.create({
      model, max_tokens: 6000, output_config: { effort: "medium" }, system: SONG_SYSTEM,
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      tools: WEB_TOOLS, messages,
    } as never);
    all.push(...res.content);
    if (res.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: res.content });
  }
  if (res.stop_reason === "refusal") return { refused: true, model: res.model, text: "", seen: [] as string[] };
  return { refused: false, model: res.model as string, text: finalText(res.content), seen: seenUrls(all as never) };
}

export async function guitarSong(provider: Provider, key: string, model: string, input: SongInput | TagInput) {
  if (input.task === "tag") {
    const a = await ask(provider, key, model, TAG_SYSTEM, [{ role: "user", content: tagUser(input) }]);
    return { refused: a.refused, model: a.model, tags: a.refused ? [] : parseTag(a.text, input.titles.length) };
  }
  let web = input.web && provider === "anthropic", a: { refused: boolean; model: string; text: string; seen: string[] };
  if (web) {
    try { a = await claudeWeb(key, model, input); }
    catch (e) {
      /* web tools turned off for this organization, or an older model: answer without them */
      if (!(e instanceof Anthropic.BadRequestError)) {
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new ProviderError("bad-key", e.message);
        if (e instanceof Anthropic.RateLimitError) throw new ProviderError("rate", e.message);
        if (e instanceof Anthropic.APIError) throw new ProviderError("upstream", e.status + " " + e.message);
        throw e;
      }
      console.error("guitar-song web", e.message);
      web = false; a = await plain(provider, key, model, { ...input, web: false });
    }
  } else a = await plain(provider, key, model, input);
  return { refused: a.refused, model: a.model, web, song: a.refused ? null : parseSong(a.text, a.seen) };
}
async function plain(provider: Provider, key: string, model: string, input: SongInput) {
  const r = await ask(provider, key, model, SONG_SYSTEM, [{ role: "user", content: songUser(input) }]);
  return { ...r, seen: [] as string[] };
}
