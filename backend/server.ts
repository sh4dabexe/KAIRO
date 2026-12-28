import { serve } from "@hono/node-server";
import { Hono } from "hono";
import api from "./api";

const app = new Hono();

app.get("/health", (c) => {
  return c.json({ ok: true });
});

app.route("/", api);

serve({
  fetch: app.fetch,
  hostname: "0.0.0.0",
  port: Number(process.env.PORT || 10000),
});