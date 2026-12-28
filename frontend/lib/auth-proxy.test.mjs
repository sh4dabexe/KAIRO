import { test } from "node:test";
import assert from "node:assert/strict";
import { proxySession } from "./auth-proxy.mjs";

const origin = "https://planner.example.com";
const endpoint = origin + "/api/auth/";
test("auth route rejects cross-origin writes and unexpected methods or paths", async (t) => {
  const network = t.mock.method(globalThis, "fetch", () => {
    throw Error("unexpected network");
  });
  for (const [path, method, status] of [
    ["sign-in/email", "POST", 403],
    ["get-session", "POST", 404],
    ["other", "GET", 404],
  ]) {
    const res = await proxySession(
      new Request(endpoint + path, {
        method,
        headers: { Origin: "https://other.example.com" },
      }),
    );
    assert.equal(res.status, status);
  }
  assert.equal(network.mock.callCount(), 0);
});
test("forward only Neon cookies, preserve expiry and prevent shared caching", async (t) => {
  process.env.NEXT_PUBLIC_AUTH = "https://auth.example.com/db/auth";
  const session = "__Secure-neon-auth.session_token=sample";
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(String(url), "https://auth.example.com/db/auth/get-session");
    const h = new Headers(init.headers);
    assert.equal(h.get("cookie"), session);
    assert.equal(h.get("x-forwarded-host"), null);
    return Response.json(null, {
      headers: {
        "Set-Cookie":
          session +
          "; Max-Age=3600; Domain=example.com; Path=/; Secure; HttpOnly; SameSite=None; Partitioned",
      },
    });
  });
  const res = await proxySession(
    new Request(endpoint + "get-session", {
      headers: {
        cookie: "unrelated=other; " + session,
        "x-forwarded-host": "other.example.com",
      },
    }),
  );
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control"), /no-store/);
  const cookie = res.headers.get("set-cookie");
  for (const flag of [
    "Max-Age=3600",
    "Path=/api/auth",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
  ])
    assert(cookie.includes(flag));
  assert.doesNotMatch(cookie, /Domain=|Partitioned/);
});
