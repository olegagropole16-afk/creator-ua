import test from "node:test";
import assert from "node:assert/strict";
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
