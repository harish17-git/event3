/** Client for the /api/agent serverless function, with caching, retry and timeout. */
(function (root) {
  "use strict";
  const ENDPOINT = "/api/agent";
  const TIMEOUT_MS = 55000;
  const MAX_ATTEMPTS = 2;
  const cache = new Map(); // identical prompts reuse the earlier answer (fast demos, fewer API calls)

  /** POST one prompt; retry once if the model returns invalid JSON. */
  async function request(prompt) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "API error");
      try { return Checks.parseJSON(data.text); } catch (_) { /* invalid JSON: try again */ }
    }
    throw new Error("Agent returned invalid JSON");
  }

  /** Ask an agent and return parsed JSON. Results are cached per prompt. */
  async function askJSON(prompt) {
    if (!cache.has(prompt)) cache.set(prompt, await request(prompt));
    return structuredClone(cache.get(prompt));
  }

  root.Api = { askJSON };
})(window);
