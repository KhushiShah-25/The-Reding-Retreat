import express from "express";
import dotenv from "dotenv";
import blogRoutes from "./routes/blog.js";
import { createClient } from "redis";
import { getCacheConsumerMetrics, isCacheConsumerReady, startCacheConsumer } from "./utils/consumer.js";
import { corsMiddleware } from "./utils/cors.js";
import { sql } from "./utils/db.js";
import { renderHttpMetrics, requestLogger } from "./utils/requestLogger.js";
import { errorHandler } from "./utils/errorHandler.js";

dotenv.config();

const app = express();

app.use(express.json());
app.use(corsMiddleware);
app.use(requestLogger("blog"));

const port = process.env.PORT;

export const redisClient = createClient({
  url: process.env.REDIS_URL,
});

redisClient.on("error", (error) => console.error("Redis client error", error));

app.get("/health/live", (_req, res) => {
  res.status(200).json({ status: "ok", service: "blog" });
});
app.get("/metrics", (_req, res) => {
  const metrics = getCacheConsumerMetrics();
  res.type("text/plain; version=0.0.4; charset=utf-8").send(
    `${renderHttpMetrics("blog")}# TYPE cache_invalidation_messages_total counter\ncache_invalidation_messages_total{service="blog",result="processed"} ${metrics.processed}\ncache_invalidation_messages_total{service="blog",result="retried"} ${metrics.retried}\ncache_invalidation_messages_total{service="blog",result="dead_lettered"} ${metrics.deadLettered}\ncache_invalidation_messages_total{service="blog",result="rejected"} ${metrics.rejected}\n# TYPE cache_consumer_connected gauge\ncache_consumer_connected{service="blog"} ${metrics.connected ? 1 : 0}\n`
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

  const redisReady = redisClient.isReady;
  const rabbitmqReady = isCacheConsumerReady();
  const ready = databaseReady && redisReady && rabbitmqReady;
  res.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "degraded",
    service: "blog",
    dependencies: {
      database: databaseReady ? "ok" : "unavailable",
      redis: redisReady ? "ok" : "unavailable",
      rabbitmq: rabbitmqReady ? "ok" : "unavailable",
    },
  });
});

app.use("/api/v1", blogRoutes);
app.use(errorHandler("blog"));

await redisClient.connect();
console.log("Connected to redis");
await startCacheConsumer();
app.listen(port, () => console.log(`Server is running on http://localhost:${port}`));
