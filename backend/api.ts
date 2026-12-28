import { Hono } from "hono";
import { cors } from "hono/cors";
import { bodyLimit } from "hono/body-limit";
import { jwtVerify, createRemoteJWKSet } from "jose";
import { Pool } from "pg";
import { attachDatabasePool } from "@neon/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { createRealtime, rawSql } from "@neon/realtime/server";
import { z } from "zod";

import {
  draft,
  input,
  chooseModel,
  seal,
  openKey,
  GeminiError,
} from "./gemini";
const env = process.env;
const pool = new Pool({ connectionString: env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);
const db = drizzle(pool);
const jwks = createRemoteJWKSet(new URL(env.NEON_AUTH_JWKS_URL!));
const issuer = new URL(env.NEON_AUTH_BASE_URL!).origin;
const app = new Hono<{ Variables: { owner: string } }>();
app.use(
  "*",
  cors({
    origin: [
      ...(env.FRONTEND_ORIGINS ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(
          (s) =>
            s.startsWith("https://") &&
            !s.includes("*") &&
            URL.canParse(s) &&
            new URL(s).origin === s,
        ),
      "http://localhost:3000",
      "http://localhost:3001",
      "https://localhost",
      "http://localhost",
    ],
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "OPTIONS"],
  }),
);
app.use("*", async (c, next) => {
  try {
    const auth = c.req.header("Authorization");
    if (!auth?.startsWith("Bearer ")) throw Error();
    const { payload } = await jwtVerify(auth.slice(7), jwks, {
      issuer,
      requiredClaims: ["sub", "exp"],
    });
    if (!payload.sub) throw Error();
    c.set("owner", payload.sub);
  } catch {
    return c.json({ error: "Please log in again." }, 401);
  }
  await next();
});
app.use("*", bodyLimit({ maxSize: 1024 * 1024 }));
const day = z.iso.date();
const goal = z.object({
  id: z.uuid(),
  area: z.number().int().min(0).max(3),
  title: z.string().trim().min(1).max(120),
  plan: z.string().max(80),
  client: z.string().max(80).optional(),
  minutes: z.number().int().min(1).max(1440).optional(),
  notes: z.string().max(1200),
  time: z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/),
  date: day,
  until: day.optional(),
  days: z.array(z.number().int().min(0).max(6)).max(7),
  done: z.array(day),
});
const update = z.object({
  revision: z.number().int().nonnegative(),
  planner: z.object({
    name: z.string().trim().min(1).max(40),
    theme: z.enum(["Horizon", "Lagoon", "Twilight"]).optional(),
    avatar: z
      .string()
      .max(120000)
      .regex(
        /^(?:sun|leaf|moon|rocket|cat|mountain|data:image\/jpeg;base64,[A-Za-z0-9+\/=]+)$/,
      )
      .optional(),
    sections: z
      .array(
        z.object({
          area: z.number().int().min(0).max(3),
          name: z.string().trim().min(1).max(48),
        }),
      )
      .max(500)
      .optional(),
    goals: z.array(goal),
  }),
});
app.get("/planner", async (c) => {
  const result = await db.execute(
    sql`select planner,revision from public.kairo_planners where owner_id=${c.get("owner")}`,
  );
  return c.json(result.rows[0] ?? { revision: 0, planner: null });
});
app.put("/planner", async (c) => {
  const body = update.safeParse(await c.req.json().catch(() => null));
  if (!body.success)
    return c.json({ error: "Check goal details before saving." }, 400);
  const { revision, planner } = body.data,
    owner = c.get("owner"),
    value = JSON.stringify(planner);
  const result = await db.execute(
    revision === 0
      ? sql`insert into public.kairo_planners(owner_id,planner) values(${owner},${value}::jsonb) on conflict do nothing returning revision,pg_current_xact_id()::text as txid`
      : sql`update public.kairo_planners set planner=${value}::jsonb,revision=revision+1,changed_at=now() where owner_id=${owner} and revision=${revision} returning revision,pg_current_xact_id()::text as txid`,
  );
  if (!result.rowCount)
    return c.json(
      { error: "Your plan changed elsewhere. Refresh before saving." },
      409,
    );
  return c.json(result.rows[0]);
});
app.get("/live", async (c) => {
  const rt = createRealtime({
    secret: env.NEON_REALTIME_SECRET!,
    db: new URL(env.DATABASE_URL!).pathname.slice(1),
  });
  return c.json(
    await rt.seal({
      query: rawSql(
        "SELECT revision FROM public.kairo_planners WHERE owner_id=$1",
        [c.get("owner")],
      ),
    }),
  );
});
function gateway(path: string, body?: object) {
  return fetch(env.NEON_AI_GATEWAY_BASE_URL + "/v1/" + path, {
    headers: {
      Authorization: "Bearer " + env.NEON_AI_GATEWAY_TOKEN,
      "Content-Type": "application/json",
    },
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  });
}
app.get("/models", async (c) => {
  const r = await gateway("models");
  if (!r.ok) return c.json({ error: "Gateway connection failed." }, 502);
  const { data } = await r.json();
  return c.json({
    available: data.filter((m: { enabled: boolean }) => m.enabled).length,
    total: data.length,
  });
});
app.post("/suggest", async (c) => {
  const body = z
    .object({ prompt: z.string().trim().min(1).max(500) })
    .safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "Enter a short request." }, 400);
  const r = await gateway("chat/completions", {
    model: "gpt-oss-20b",
    max_tokens: 350,
    messages: [
      {
        role: "system",
        content:
          "Turn the request into one practical goal title. Return only a short title under 80 characters.",
      },
      { role: "user", content: body.data.prompt },
    ],
  });
  if (!r.ok)
    return c.json(
      {
        error:
          r.status === 403
            ? "AI Gateway needs model access or credits. You can still add a goal manually."
            : "AI Gateway unavailable. Try again later.",
        status: r.status,
      },
      503,
    );
  const title = (await r.json()).choices?.[0]?.message?.content?.trim();
  return title
    ? c.json({ title: title.slice(0, 120) })
    : c.json({ error: "No draft returned." }, 502);
});

app.get("/gemini", async (c) => {
  const r = await db.execute(
    sql`select suffix,model from public.kairo_credentials where owner_id=${c.get("owner")}`,
  );
  return c.json(r.rows[0] ?? {});
});
app.post("/gemini", async (c) => {
  const owner = c.get("owner");
  const body = z
    .union([
      z.object({ remove: z.literal(true) }),
      z.object({ key: z.string().trim().min(16).max(300) }),
    ])
    .safeParse(await c.req.json().catch(() => null));
  if (!body.success)
    return c.json({ error: "Enter a valid Gemini API key." }, 400);
  if ("remove" in body.data) {
    await db.execute(
      sql`delete from public.kairo_credentials where owner_id=${owner}`,
    );
    return c.json({});
  }
  try {
    const key = body.data.key,
      model = await chooseModel(key),
      suffix = key.slice(-4),
      sealed = seal(key, owner);
    await db.execute(
      sql`insert into public.kairo_credentials(owner_id,sealed_key,suffix,model) values (${owner},${sealed},${suffix},${model}) on conflict(owner_id) do update set sealed_key=excluded.sealed_key,suffix=excluded.suffix,model=excluded.model`,
    );
    return c.json({ suffix, model });
  } catch (e) {
    return c.json(
      {
        error:
          e instanceof GeminiError
            ? e.message
            : "Could not connect. Your previous key is unchanged.",
      },
      422,
    );
  }
});
app.post("/assistant", async (c) => {
  const body = input.safeParse(await c.req.json().catch(() => null));
  if (!body.success)
    return c.json({ error: "Check the request and date." }, 400);
  const owner = c.get("owner");
  const r = await db.execute(
    sql`select p.planner,p.revision,k.sealed_key,k.model from public.kairo_planners p join public.kairo_credentials k on k.owner_id=p.owner_id where p.owner_id=${owner}`,
  );
  const row = r.rows[0];
  if (!row)
    return c.json({ error: "Connect your Gemini key in Profile first." }, 400);
  if (row.revision !== body.data.revision)
    return c.json({ error: "Your plan changed. Refresh and try again." }, 409);
  const planner = update.shape.planner.safeParse(row.planner);
  if (!planner.success)
    return c.json(
      {
        error:
          "Your saved planner couldn’t be read. Refresh before scheduling.",
      },
      422,
    );
  let key: string;
  try {
    key = openKey(String(row.sealed_key), owner);
  } catch {
    return c.json(
      {
        error:
          "Your saved Gemini key couldn’t be opened. Reconnect your Gemini key in settings.",
      },
      422,
    );
  }
  try {
    return c.json(await draft(key, String(row.model), planner.data, body.data));
  } catch (e) {
    return c.json(
      {
        error:
          e instanceof GeminiError
            ? e.message
            : "The scheduling service couldn’t process this request. Please try again.",
      },
      422,
    );
  }
});
export default app;
