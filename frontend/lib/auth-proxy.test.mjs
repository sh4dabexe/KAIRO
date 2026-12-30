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
    ["sign-in/social", "POST", 403],
    ["email-otp/request-password-reset", "POST", 403],
    ["email-otp/reset-password", "POST", 403],
    ["email-otp/verify-email", "POST", 403],
    ["email-otp/send-verification-otp", "POST", 403],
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
test("Google redirects stay on the app and the verifier reaches Neon", async (t) => {
  process.env.NEXT_PUBLIC_AUTH = "https://auth.example.com/db/auth";
  const network = t.mock.method(globalThis, "fetch", async (url, init) => {
    const target = new URL(url);
    if (init.method === "POST") {
      assert.equal(target.pathname, "/db/auth/sign-in/social");
      return Response.json(
        { redirect: true, url: "https://auth.example.com/start" },
        {
          headers: {
            "Set-Cookie":
              "__Secure-neon-auth.session_challenge=example; Path=/; Secure; HttpOnly",
          },
        },
      );
    }
    assert.equal(target.searchParams.get("neon_auth_session_verifier"), "test");
    assert.match(
      new Headers(init.headers).get("cookie"),
      /session_challenge=example/,
    );
    return Response.json(null);
  });
  const start = (extra) =>
    proxySession(
      new Request(endpoint + "sign-in/social", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({
          provider: "google",
          callbackURL: origin,
          ...extra,
        }),
      }),
    );
  for (const key of ["callbackURL", "errorCallbackURL", "newUserCallbackURL"])
    assert.equal(
      (await start({ [key]: "https://other.example.com" })).status,
      400,
    );
  assert.equal((await start({ provider: "other" })).status, 400);
  assert.equal(network.mock.callCount(), 0);
  const res = await start({});
  assert.equal(res.status, 200);
  const cookie = res.headers.get("set-cookie").split(";")[0];
  const result = await proxySession(
    new Request(endpoint + "get-session?neon_auth_session_verifier=test", {
      headers: { cookie },
    }),
  );
  assert.equal(result.status, 200);
  assert.equal(network.mock.callCount(), 2);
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
