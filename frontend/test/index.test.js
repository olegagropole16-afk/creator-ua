import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("inline frontend JavaScript parses without syntax errors", () => {
  const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
  const start = html.indexOf("<script>");
  const end = html.indexOf("</script>", start);
  assert.ok(start >= 0 && end > start, "index.html should contain an inline application script");
  const script = html.slice(start + "<script>".length, end);
  assert.doesNotThrow(() => new vm.Script(script), "inline script must be valid JavaScript");
});

test("saved interface language initializes the current studio title and description", () => {
  const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
  assert.match(html, /const currentModeIndex=\["text","social","idea","video","music","image"\]\.indexOf\(mode\)/);
  assert.match(html, /set\("#tooltitle",modesNow\[currentModeIndex\]\[0\]\)/);
  assert.match(html, /set\("#tooldesc",modesNow\[currentModeIndex\]\[1\]\)/);
});

test("all studio modes have a corresponding definition", () => {
  const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
  for (const mode of ["text", "social", "idea", "image", "video", "music"]) {
    assert.ok(html.includes('data-mode="' + mode + '"'), "missing studio control for " + mode);
    assert.match(html, new RegExp("^\\s*" + mode + ":\\s*\\{", "m"));
  }
});


test("frontend declares Ukrainian and a mobile viewport", () => {
  const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
  assert.match(html, /<html lang="uk">/);
  assert.match(html, /name="viewport"[^>]*width=device-width/);
  assert.match(html, /@media\s*\(max-width:\s*520px\)/);
});

test("demo generation is clearly disclosed as local, not live AI", () => {
  const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
  assert.match(html, /локальним шаблоном/);
  assert.match(html, /зовнішні AI-моделі та облік кредитів ще не підключені/);
  assert.match(html, /без підключення зовнішньої AI-моделі/);
});

test("user prompt is rendered as text rather than injected as HTML", () => {
  const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
  assert.match(html, /\$\("output"\)\.textContent=draft/);
  assert.doesNotMatch(html, /out\.innerHTML\s*=\s*makeDraft/);
});

test("language control does not falsely claim the interface switched to English", () => {
  const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /Інтерфейс поки доступний українською/);
  assert.doesNotMatch(html, /b\\.textContent=b\\.textContent==="UA"\\?"EN":"UA"/);
});

test("copy, download and clear controls remain available", () => {
  const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
  for (const id of ["copyoutput", "downloadoutput", "clearoutput", "statusline"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(html, /aria-live="polite"/);
});

test("pricing is identified as a draft, not an active offer", () => {
  const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
  assert.match(html, /Ціни в доларах США попередні/);
  assert.match(html, /Оплата вимкнена/);
});


test("five one-time credit packs show preview USD amounts without active checkout", () => {
 const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
 for (const plan of ["free","start","creator","pro","business"]) assert.ok(html.includes('data-plan="'+plan+'"'));
 for (const price of ["$0","$4.99","$9.99","$24.99","$49.99"]) assert.ok(html.includes(price));
 const shop=html.slice(html.indexOf('id="plans"'),html.indexOf('id="help"'));
 assert.equal((shop.match(/data-plan="/g)||[]).length,5);
 assert.doesNotMatch(shop,/<form|<input|href="https?:/);
 assert.match(shop,/Гроші не списуються, кредити не нараховуються/);
});
test("install manifest is present and support points to a public issue tracker", () => {
 const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
 const manifest = JSON.parse(readFileSync(new URL("../../public/manifest.webmanifest", import.meta.url), "utf8"));
 assert.equal(manifest.display, "standalone");
 assert.equal(manifest.icons.length, 2);
 assert.match(html, /github.com\/olegagropole16-afk\/creator-ua\/issues/);
});
