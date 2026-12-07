import cors from "cors";
import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { authRouter } from "./routes/auth.js";
import { salesRouter } from "./routes/sales.js";
import { categoriesRouter } from "./routes/categories.js";
import { customersRouter } from "./routes/customers.js";
import { aiRouter } from "./routes/ai.js";
import { productsRouter } from "./routes/products.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { inventoryRouter } from "./routes/inventory.js";
import { purchasingRouter } from "./routes/purchasing.js";
import { operationsRouter } from "./routes/operations.js";
import { invoicesRouter } from "./routes/invoices.js";

export const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.WEB_ORIGIN ?? "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok", service: "biznexa-api", timestamp: new Date().toISOString() });
});
app.get("/api", (_req, res) => res.json({ name: "BizNexa API", version: "0.1.0" }));
app.use("/api/auth", authRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/customers", customersRouter);
app.use("/api/ai", aiRouter);
app.use("/api/products", productsRouter);
app.use("/api/sales", salesRouter);
app.use("/api/inventory", inventoryRouter);
app.use("/api/purchasing", purchasingRouter);
app.use("/api/operations", operationsRouter);
app.use("/api/invoices", invoicesRouter);
app.use((_req, res) => res.status(404).json({ error: "Not found" }));
