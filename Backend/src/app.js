import express from "express";
import cors from "cors";
import helmet from "helmet";
import { apiRouter } from "./routes/api.js";
import { errorHandler, notFound } from "./middleware/errors.js";

export const app = express();
app.use(helmet());
const allowedOrigins = process.env.FRONTEND_ORIGIN?.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: allowedOrigins?.length
      ? (origin, callback) =>
          callback(null, !origin || allowedOrigins.includes(origin))
      : true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.get("/api/health", (_req, res) =>
  res.json({ status: "ok", mode: "sqlite" }),
);
app.use("/api", apiRouter);
app.use(notFound);
app.use(errorHandler);
