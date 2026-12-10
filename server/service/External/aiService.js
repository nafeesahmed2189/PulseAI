import * as groq from "./groqService.js";
import * as glm from "./openRouterService.DotsStudio.js";
import * as nemotron from "./nemotron-3-super-120b-a12b.js";
import * as nemotronUltra from "./Nemotron3.Ultra.js";
import * as leanstral from "./leanstral-1-5.js";

const providers = { groq, glm, nemotron, nemotronUltra, leanstral };

export const DEFAULT_MODEL = process.env.DEFAULT_MODEL || "groq";
const FIRST_CHUNK_TIMEOUT_MS = 15000; // give up on a model that sends nothing for 15s

export function getProvider(name = DEFAULT_MODEL) {
  return providers[name] ?? null;
}

// Tries the preferred model first, then the others in order.
// Returns { text, modelUsed } and provider-specific response metadata when available.
export async function streamWithFallback(
  preferred = DEFAULT_MODEL,
  messages,
  onChunk,
) {
  const order = [
    preferred,
    ...Object.keys(providers).filter((name) => name !== preferred),
  ];

  for (const name of order) {
    let started = false;
    let abandoned = false;
    let bufferedText = "";
    let timer;

    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        abandoned = true;
        reject(new Error(`${name} timed out`));
      }, providers[name].firstChunkTimeoutMs || FIRST_CHUNK_TIMEOUT_MS);
    });

    const run = providers[name].streamReply(messages, (chunk) => {
      if (abandoned || typeof chunk !== "string" || !chunk) return;

      if (!started) {
        bufferedText += chunk;
        if (!bufferedText.trim()) return;

        started = true;
        clearTimeout(timer);
        onChunk(bufferedText);
        bufferedText = "";
        return;
      }

      onChunk(chunk);
    });
    run.catch((e) => console.error(`${name} underlying error:`, e.message));

    try {
      const result = await Promise.race([run, timeout]);
      const response = typeof result === "string" ? { text: result } : result;
      if (typeof response?.text !== "string" || !response.text.trim()) {
        throw new Error(`${name} returned no assistant response`);
      }

      if (!started) onChunk(response.text);
      return { ...response, modelUsed: name };
    } catch (err) {
      console.error(`${name} failed:`, err.message);

      // Once visible response text is sent, retrying would mix model responses.
      if (started) throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  const error = new Error(
    "No model returned a response. Please try again or choose another model.",
  );
  error.code = "NO_MODEL_RESPONSE";
  throw error;
}
