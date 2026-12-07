import cors from "cors";
import express from "express";
import helmet from "helmet";
import { productsRouter } from "./routes/products.js";

export const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.WEB_ORIGIN ?? "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok", service: "biznexa-api", timestamp: new Date().toISOString() });
});
app.get("/api", (_req, res) => res.json({ name: "BizNexa API", version: "0.1.0" }));
app.use("/api/products", productsRouter);
app.use((_req, res) => res.status(404).json({ error: "Not found" }));
