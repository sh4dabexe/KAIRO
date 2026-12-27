import { createAuthClient } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";
import { createRealtimeClient, createQuerySealer } from "@neon/realtime/client";
export const auth = createAuthClient(process.env.NEXT_PUBLIC_AUTH!, {
  adapter: BetterAuthReactAdapter(),
});
export async function request(path: string, body?: unknown) {
  const { data } = await auth.token();
  if (!data?.token) throw Error("Session unavailable. Please log in again.");
  const result = await fetch(process.env.NEXT_PUBLIC_API + path, {
    method: body ? (path === "/planner" ? "PUT" : "POST") : "GET",
    headers: {
      Authorization: "Bearer " + data.token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await result.json();
  if (!result.ok) throw Error(json.error || "Unable to connect to KAIRO.");
  return json;
}
export function watch(changed: (revision: number) => void, failed: () => void) {
  const client = createRealtimeClient({
    url: process.env.NEXT_PUBLIC_REALTIME!,
  });
  let stopped = false;
  const sealer = createQuerySealer<{ revision: number }>(async () =>
    request("/live"),
  );
  sealer
    .seal()
    .then((sealed) => {
      if (stopped) return;
      const sub = client.subscribe(sealed, { sealer });
      sub.autoRenew();
      sub.onChange(({ data, error }) => {
        if (error) failed();
        if (data?.[0]) changed(Number(data[0].revision));
      });
    })
    .catch(() => {
      if (!stopped) failed();
    });
  return () => {
    stopped = true;
    client.close();
  };
}
