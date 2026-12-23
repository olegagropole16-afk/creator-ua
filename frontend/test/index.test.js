import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("inline frontend JavaScript parses without syntax errors", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const start = html.indexOf("<script>");
  const end = html.indexOf("</script>", start);
  assert.ok(start >= 0 && end > start, "index.html should contain an inline application script");
  const script = html.slice(start + "<script>".length, end);
  assert.doesNotThrow(() => new vm.Script(script), "inline script must be valid JavaScript");
});

test("all studio modes have a corresponding definition", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  for (const mode of ["text", "social", "idea", "image", "video", "music"]) {
    assert.ok(html.includes('data-mode="' + mode + '"'), "missing studio control for " + mode);
    assert.match(html, new RegExp("^\\s*" + mode + ":\\s*\\{", "m"));
  }
});
