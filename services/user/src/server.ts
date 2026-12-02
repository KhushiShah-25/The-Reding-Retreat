import express from "express";
import dotenv from "dotenv";
import connectDb, { isMongoReady } from "./utils/db.js";
import { v2 as cloudinary } from "cloudinary";
import { corsMiddleware } from "./utils/cors.js";
import { clerkMiddleware } from "@clerk/express";
import { renderHttpMetrics, requestLogger } from "./utils/requestLogger.js";
import { errorHandler } from "./utils/errorHandler.js";

dotenv.config();

const { default: userRoutes } = await import("./routes/user.js");

cloudinary.config({
  cloud_name: process.env.Cloud_Name,
  api_key: process.env.Cloud_Api_Key,
  api_secret: process.env.Cloud_Api_Secret,
});

const app = express();

app.use(express.json());
app.use(corsMiddleware);
app.use(requestLogger("user"));
app.use(clerkMiddleware());

app.get("/health/live", (_req, res) => {
  res.status(200).json({ status: "ok", service: "user" });
});
app.get("/metrics", (_req, res) => {
  res.type("text/plain; version=0.0.4; charset=utf-8").send(renderHttpMetrics("user"));
});

app.get("/health/ready", (_req, res) => {
  const ready = isMongoReady();
  res.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "degraded",
    service: "user",
    dependencies: { mongodb: ready ? "ok" : "unavailable" },
  });
});

app.use("/api/v1", userRoutes);
app.use(errorHandler("user"));

const port = process.env.PORT || 5000;

await connectDb();
app.listen(port, () => console.log(`Server is running on http://localhost:${port}`));
