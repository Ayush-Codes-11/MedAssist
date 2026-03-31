import "dotenv/config";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { prettyJSON } from "hono/pretty-json";
import { HTTPException } from "hono/http-exception";

// Routes
import authRouter from "./routes/authNew.js";
import prescriptionsRouter from "./routes/prescriptions.js";
import schedulesRouter from "./routes/schedules.js";
import healthRouter from "./routes/health.js";
import usersRouter from "./routes/users.js";

const app = new Hono();

// ─── Global Middleware ────────────────────────────────────────────────────────

app.use("*", logger());
app.use("*", prettyJSON());

app.use(
  "*",
  cors({
    origin: process.env.FRONTEND_URL ?? "http://localhost:5173",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
  })
);

// ─── Health Check ─────────────────────────────────────────────────────────────

app.get("/", (c) => c.json({ status: "ok", service: "HMAI Backend", version: "1.0.0" }));

// ─── API Routes ───────────────────────────────────────────────────────────────

app.route("/api/auth", authRouter);
app.route("/api/users", usersRouter);
app.route("/api/prescriptions", prescriptionsRouter);
app.route("/api/schedules", schedulesRouter);
app.route("/api/health", healthRouter);

// ─── Global Error Handler ─────────────────────────────────────────────────────

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json(
      {
        error: err.message,
        status: err.status,
      },
      err.status
    );
  }

  console.error("[Unhandled Error]", err);

  return c.json(
    {
      error: "Internal server error",
      status: 500,
    },
    500
  );
});

app.notFound((c) =>
  c.json({ error: `Route ${c.req.method} ${c.req.path} not found`, status: 404 }, 404)
);

// ─── Start Server ─────────────────────────────────────────────────────────────

const port = parseInt(process.env.PORT ?? "3000");

console.log(`🚀 HMAI Backend running on http://localhost:${port}`);

serve({ fetch: app.fetch, port });

export default app;
