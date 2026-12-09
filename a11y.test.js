// Static accessibility lint for public/index.html (no browser needed).
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const html = fs.readFileSync(__dirname + "/../public/index.html", "utf8");

test("document declares language, title and viewport", () => {
  assert.match(html, /<html[^>]*\blang="en"/);
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.match(html, /name="viewport"/);
});
test("every form control has a matching label", () => {
  const controls = [...html.matchAll(/<(?:input|select)\b[^>]*\bid="([^"]+)"/g)].map(m => m[1]);
  assert.ok(controls.length >= 5);
  for (const id of controls) assert.match(html, new RegExp(`<label[^>]*for="${id}"`), `no label for #${id}`);
});
test("skip link target exists", () => {
  const target = html.match(/class="skip" href="#([^"]+)"/)[1];
  assert.match(html, new RegExp(`id="${target}"`));
});
test("dynamic regions are announced", () => {
  assert.match(html, /id="log"[^>]*aria-live="polite"/);
  assert.match(html, /id="err"[^>]*role="alert"/);
});
test("page has a single h1 and a main landmark", () => {
  assert.strictEqual((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /<main>/);
});
