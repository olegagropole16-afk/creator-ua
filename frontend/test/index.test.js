import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("inline frontend JavaScript parses without syntax errors", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/gi)];
  assert.ok(scripts.length > 0, "index.html should contain an inline application script");
  for (const script of scripts) {
    assert.doesNotThrow(() => new vm.Script(script[1]), "inline script must be valid JavaScript");
  }
});

test("all studio modes have a corresponding definition", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  for (const mode of ["text", "social", "idea", "image", "video", "music"]) {
    assert.match(html, new RegExp('data-mode="' + mode + '"'));
    assert.match(html, new RegExp("^\\s*" + mode + ":\\s*\\{", "m"));
  }
});
