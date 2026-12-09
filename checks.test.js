const test = require("node:test");
const assert = require("node:assert");
const C = require("../public/checks.js");

const items = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const good = {
  schedule: { items: items(6, i => ({ time: `${9 + i}:00`, title: "x" })) },
  budget: { items: [{ category: "Food", amount: 60000 }, { category: "Venue", amount: 40000 }] },
  checklist: { items: items(10, i => ({ task: "t" + i, due: "T-1" })) },
};

test("inr formats Indian digit grouping", () => assert.strictEqual(C.inr(150000), "₹1,50,000"));

test("parseJSON strips markdown fences", () => assert.deepStrictEqual(C.parseJSON('```json\n{"a":1}\n```'), { a: 1 }));
test("parseJSON throws on invalid JSON", () => assert.throws(() => C.parseJSON("not json")));

test("hardChecks passes a valid plan", () => {
  const r = C.hardChecks(good, 100000);
  assert.deepStrictEqual([r.schedule, r.budget, r.checklist], [[], [], []]);
});
test("hardChecks catches budget that does not add up", () => {
  assert.strictEqual(C.hardChecks(good, 150000).budget.length, 1);
});
test("hardChecks accepts totals within 1% tolerance", () => {
  assert.strictEqual(C.hardChecks(good, 100500).budget.length, 0);
});
test("hardChecks flags zero or invalid amounts", () => {
  const bad = { ...good, budget: { items: [{ category: "A", amount: 100000 }, { category: "B", amount: 0 }] } };
  assert.ok(C.hardChecks(bad, 100000).budget.some(m => /zero or invalid/.test(m)));
});
test("hardChecks flags thin schedule and checklist", () => {
  const r = C.hardChecks({ schedule: { items: [] }, budget: good.budget, checklist: { items: [] } }, 100000);
  assert.strictEqual(r.schedule.length, 1);
  assert.strictEqual(r.checklist.length, 1);
});
test("hardChecks handles missing sections without crashing", () => {
  assert.doesNotThrow(() => C.hardChecks({}, 1000));
});
test("readiness scores and clamps at zero", () => {
  assert.strictEqual(C.readiness(0), 100);
  assert.strictEqual(C.readiness(2), 76);
  assert.strictEqual(C.readiness(20), 0);
});

test("collectIssues merges hard and model issues and omits clean sections", () => {
  const merged = C.collectIssues({ budget: ["h"] }, { budget: ["m1", "m2", "m3", "m4"], schedule: [] });
  assert.deepStrictEqual(merged.budget, ["h", "m1", "m2", "m3"]); // model issues capped at 3
  assert.strictEqual(merged.schedule, undefined);
});
test("applyCurveball changes budget and guests without mutating the input", () => {
  const ev = { budget: 150000, guests: 80 };
  assert.strictEqual(C.applyCurveball(ev, "budget").budget, 112500);
  assert.strictEqual(C.applyCurveball(ev, "guests").guests, 112);
  assert.deepStrictEqual(C.applyCurveball(ev, "rain"), ev);
  assert.strictEqual(ev.budget, 150000);
});
test("toMarkdown renders all three sections", () => {
  const md = C.toMarkdown(good, { type: "Party", date: "2027-01-01", budget: 100000, guests: 50 });
  assert.match(md, /^# Party on 2027-01-01/);
  assert.match(md, /## Schedule\n- 9:00: x/);
  assert.match(md, /- Food: ₹60,000/);
  assert.match(md, /- \[ \] t0 \(T-1\)/);
});
