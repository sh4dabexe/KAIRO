import {
  handleAuthRequest,
  parseSetCookies,
  serializeSetCookie,
} from "@neon/auth/server";

// Only expose the endpoints used by the static client. Neon validates the
// requesting origin and the session. Never trust forwarded host headers.
const routes = new Map([
  ["get-session", "GET"],
  ["token", "GET"],
  ["sign-in/email", "POST"],
  ["sign-in/social", "POST"],
  ["sign-up/email", "POST"],
  ["email-otp/send-verification-otp", "POST"],
  ["email-otp/verify-email", "POST"],
  ["email-otp/request-password-reset", "POST"],
  ["email-otp/reset-password", "POST"],
  ["sign-out", "POST"],
]);

export async function proxySession(request) {
  const url = new URL(request.url);
  const route = url.pathname.startsWith("/api/auth/")
    ? url.pathname.slice(10)
    : url.searchParams.get("route");
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Vercel-CDN-Cache-Control": "no-store",
  });
  if (routes.get(route) !== request.method)
    return new Response(null, { status: 404, headers });
  if (request.method === "POST" && request.headers.get("origin") !== url.origin)
    return new Response(null, { status: 403, headers });
  url.searchParams.delete("route");
  if (route === "sign-in/social") {
    const body = await request
      .clone()
      .json()
      .catch(() => null);
    if (
      body?.provider !== "google" ||
      !body.callbackURL ||
      [body.callbackURL, body.newUserCallbackURL, body.errorCallbackURL].some(
        (value) =>
          value !== undefined &&
          (!URL.canParse(value) || new URL(value).origin !== url.origin),
      )
    )
      return new Response(null, { status: 400, headers });
  }
  const clean = new Request(url, request);
  const upstream = await handleAuthRequest(
    process.env.NEXT_PUBLIC_AUTH,
    clean,
    route,
  );
  for (const name of ["content-type", "set-auth-jwt", "set-auth-token"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  for (const raw of upstream.headers.getSetCookie()) {
    for (const cookie of parseSetCookies(raw)) {
      if (!cookie.name.startsWith("__Secure-neon-auth.")) continue;
      headers.append(
        "Set-Cookie",
        serializeSetCookie({
          ...cookie,
          domain: undefined,
          path: "/api/auth",
          httpOnly: true,
          secure: true,
          sameSite: "lax",
          partitioned: false,
        }),
      );
    }
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
