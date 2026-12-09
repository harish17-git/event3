const test = require("node:test");
const assert = require("node:assert");
const P = require("../public/prompts.js");

const ev = { type: "Wedding reception", date: "2027-01-08", budget: 150000, guests: 80, notes: "outdoor" };

test("eventContext includes every event field and local context", () => {
  const c = P.eventContext(ev);
  for (const part of ["Wedding reception", "2027-01-08", "150000", "80", "outdoor", "India"]) assert.ok(c.includes(part), part);
});
test("eventContext falls back when notes are empty", () => {
  assert.match(P.eventContext({ ...ev, notes: "" }), /notes: none/);
});
test("mastermind asks for exactly three tasks", () => assert.match(P.mastermind(ev), /exactly 3 tasks/));
test("workhorse budget prompt demands the exact total", () => {
  const p = P.workhorse({ ev, section: "budget", task: "split", constraints: ["a", "b"] });
  assert.match(p, /add up to exactly 150000/);
  assert.match(p, /a \| b/);
  assert.ok(!p.includes("previous version"));
});
test("workhorse rework prompt carries previous output and feedback", () => {
  const p = P.workhorse({ ev, section: "schedule", task: "t", constraints: [], previous: { items: [] }, feedback: ["fix A", "fix B"] });
  assert.match(p, /previous version/);
  assert.match(p, /- fix A\n- fix B/);
});
test("every section has a JSON shape", () => {
  for (const s of P.SECTIONS) assert.ok(P.SHAPES[s].startsWith("{"));
});
test("devilsAdvocate includes the plan and guest count", () => {
  const p = P.devilsAdvocate({ ev, constraints: ["x"], state: { budget: 1 } });
  assert.match(p, /"budget":1/);
  assert.match(p, /for 80 guests/);
});
test("curveballFeedback mentions the curveball and the new event", () => {
  const f = P.curveballFeedback({ ...ev, budget: 112500 }, P.CURVEBALLS.budget);
  assert.match(f[0], /sponsor cut the budget/);
  assert.match(f[0], /112500/);
});
