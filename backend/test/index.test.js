import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../src/index.js";

const request = (path, options = {}) =>
  new Request(`https://api.example.test${path}`, options);

test("health endpoint reports scaffold and never claims generation is live", async () => {
  const response = await worker.fetch(request("/health"), {});
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.service, "creator-ua-api");
  assert.equal(body.status, "scaffold");
  assert.equal(body.generationEnabled, false);
  assert.equal(body.paymentsEnabled, false);
});

test("catalog is public and clearly marks providers as setup-required", async () => {
  const response = await worker.fetch(request("/api/v1/catalog"), {});
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(body.products.map(item => item.id), ["text", "image", "video", "music"]);
  assert.ok(body.products.every(item => item.status === "setup_required"));
});

test("generation endpoint refuses paid work until production safeguards exist", async () => {
  const response = await worker.fetch(request("/api/v1/generations", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: "text", prompt: "test" })
  }), {});
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.match(body.error, /not enabled/i);
});

test("unknown routes return JSON 404", async () => {
  const response = await worker.fetch(request("/not-a-route"), {});
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("content-type"), "application/json; charset=utf-8");
});

test("configured CORS allow-list rejects an unknown browser origin", async () => {
  const response = await worker.fetch(request("/health", {
    headers: { Origin: "https://evil.example" }
  }), { ALLOWED_ORIGINS: "https://creator-ua.example" });
  assert.equal(response.status, 403);
});

test("configured CORS allow-list echoes an approved origin", async () => {
  const response = await worker.fetch(request("/health", {
    headers: { Origin: "https://creator-ua.example" }
  }), { ALLOWED_ORIGINS: "https://creator-ua.example" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://creator-ua.example");
});

test("preflight requests return the configured CORS policy", async () => {
  const response = await worker.fetch(request("/api/v1/me", {
    method: "OPTIONS",
    headers: { Origin: "https://creator-ua.example" }
  }), { ALLOWED_ORIGINS: "https://creator-ua.example" });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-methods"), "GET,POST,OPTIONS");
});


test("browser origins are rejected until an explicit CORS allow-list is configured", async () => {
  const response = await worker.fetch(request("/health", {
    headers: { Origin: "https://creator-ua.example" }
  }), {});
  assert.equal(response.status, 403);
});


test("generation validation accepts a well-formed request without starting generation", async () => {
  const response = await worker.fetch(request("/api/v1/generations/validate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: "text", prompt: "Write a short video caption" })
  }), {});
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.valid, true);
  assert.equal(body.type, "text");
  assert.equal(body.generationEnabled, false);
  assert.equal(body.estimatedCredits, null);
});

test("generation validation rejects malformed JSON", async () => {
  const response = await worker.fetch(request("/api/v1/generations/validate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{invalid"
  }), {});
  assert.equal(response.status, 400);
});

test("generation validation rejects unsupported types and empty prompts", async () => {
  const unsupported = await worker.fetch(request("/api/v1/generations/validate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: "voice", prompt: "hello there" })
  }), {});
  assert.equal(unsupported.status, 400);

  const empty = await worker.fetch(request("/api/v1/generations/validate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: "text", prompt: "  " })
  }), {});
  assert.equal(empty.status, 400);
});

test("generation validation rejects oversized prompts and non-JSON requests", async () => {
  const oversized = await worker.fetch(request("/api/v1/generations/validate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: "text", prompt: "x".repeat(4001) })
  }), {});
  assert.equal(oversized.status, 400);

  const wrongType = await worker.fetch(request("/api/v1/generations/validate", {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: "hello"
  }), {});
  assert.equal(wrongType.status, 415);
});

test("generation validation enforces a 16 KB request body limit", async () => {
  const response = await worker.fetch(request("/api/v1/generations/validate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: "text", prompt: "x".repeat(17000) })
  }), {});
  assert.equal(response.status, 413);
});


test("credit ledger migration applies signed balance deltas and prevents negative balances", () => {
  const migration = readFileSync(new URL("../migrations/0002_credit_ledger_triggers.sql", import.meta.url), "utf8");
  assert.match(migration, /AFTER INSERT ON credit_ledger/);
  assert.match(migration, /balance = balance \+ NEW\.amount/);
  assert.match(migration, /RAISE\(ABORT, 'insufficient credits'\)/);
  assert.match(migration, /BEFORE UPDATE ON credit_ledger/);
  assert.match(migration, /BEFORE DELETE ON credit_ledger/);
});


test("profile and credits endpoints return a clear setup error when auth is not configured", async () => {
  for (const path of ["/api/v1/me", "/api/v1/credits"]) {
    const response = await worker.fetch(request(path), {});
    const body = await response.json();
    assert.equal(response.status, 503);
    assert.match(body.error, /Authentication is not configured/i);
  }
});

test("profile and credits endpoints return a clear setup error when database binding is missing", async () => {
  const env = {
    SUPABASE_URL: "https://auth.example.test",
    SUPABASE_ANON_KEY: "public-test-key"
  };
  for (const path of ["/api/v1/me", "/api/v1/credits"]) {
    const response = await worker.fetch(request(path), env);
    const body = await response.json();
    assert.equal(response.status, 503);
    assert.match(body.error, /Database is not configured/i);
  }
});
