const test = require("node:test");
const assert = require("node:assert");
const handler = require("../api/agent.js");

const mkRes = () => ({ code: 0, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
const call = async (req) => { const res = mkRes(); await handler(req, res); return res; };
const ok = (content) => async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) });
const post = (prompt, ip = "1.1.1.1") => ({ method: "POST", body: { prompt }, headers: { "x-forwarded-for": ip } });

test.beforeEach(() => { handler._reset(); process.env.GROQ_API_KEY = "test"; delete process.env.RATE_LIMIT; });

test("rejects non-POST", async () => assert.strictEqual((await call({ method: "GET" })).code, 405));
test("rejects short or missing prompt", async () => assert.strictEqual((await call(post("hi"))).code, 400));
test("rejects oversized prompt", async () => assert.strictEqual((await call(post("x".repeat(9000)))).code, 400));
test("reports missing API key", async () => {
  delete process.env.GROQ_API_KEY;
  assert.strictEqual((await call(post("plan an event please"))).code, 500);
});
test("returns model text on success", async () => {
  global.fetch = ok('{"a":1}');
  const r = await call(post("plan an event please"));
  assert.strictEqual(r.code, 200);
  assert.strictEqual(r.body.text, '{"a":1}');
});
test("maps upstream errors to 502", async () => {
  global.fetch = async () => ({ ok: false, status: 500, json: async () => ({ error: { message: "boom" } }) });
  const r = await call(post("plan an event please"));
  assert.strictEqual(r.code, 502);
  assert.strictEqual(r.body.error, "boom");
});
test("rate limits a noisy client", async () => {
  global.fetch = ok("{}");
  process.env.RATE_LIMIT = "2";
  await call(post("plan an event please", "9.9.9.9"));
  await call(post("plan an event please", "9.9.9.9"));
  assert.strictEqual((await call(post("plan an event please", "9.9.9.9"))).code, 429);
});
