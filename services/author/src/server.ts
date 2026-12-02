import express from "express";
import dotenv from "dotenv";
import blogRoutes from "./routes/blog.js";
import { v2 as cloudinary } from "cloudinary";
import { connectRabbitMQ, getCacheOutboxMetrics, isRabbitMQReady } from "./utils/rabbitmq.js";
import { corsMiddleware } from "./utils/cors.js";
import { sql } from "./utils/db.js";
import { runMigrations } from "./migrations/index.js";
import { renderHttpMetrics, requestLogger } from "./utils/requestLogger.js";
import { errorHandler } from "./utils/errorHandler.js";

dotenv.config();

cloudinary.config({
  cloud_name: process.env.Cloud_Name,
  api_key: process.env.Cloud_Api_Key,
  api_secret: process.env.Cloud_Api_Secret,
});

const app = express();

app.use(express.json());
app.use(corsMiddleware);
app.use(requestLogger("author"));

const port = process.env.PORT;

app.get("/health/live", (_req, res) => {
  res.status(200).json({ status: "ok", service: "author" });
});
app.get("/metrics", async (_req, res) => {
  const outbox = await getCacheOutboxMetrics();
  res.type("text/plain; version=0.0.4; charset=utf-8").send(
    `${renderHttpMetrics("author")}# TYPE cache_invalidation_outbox_pending gauge\ncache_invalidation_outbox_pending{service="author"} ${outbox.pending}\n# TYPE cache_invalidation_outbox_retrying gauge\ncache_invalidation_outbox_retrying{service="author"} ${outbox.retrying}\n`
  );
});

app.get("/health/ready", async (_req, res) => {
  let databaseReady = false;
  try {
    await sql`SELECT 1`;
    databaseReady = true;
  } catch {
    // The response reports this dependency as unavailable without exposing connection details.
  }

  const rabbitmqReady = isRabbitMQReady();
  const ready = databaseReady && rabbitmqReady;
  res.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "degraded",
    service: "author",
    dependencies: {
      database: databaseReady ? "ok" : "unavailable",
      rabbitmq: rabbitmqReady ? "ok" : "unavailable",
    },
  });
});

app.use("/api/v1", blogRoutes);
app.use(errorHandler("author"));

await runMigrations();
await connectRabbitMQ();
app.listen(port, () => console.log(`Server is running on http://localhost:${port}`));
