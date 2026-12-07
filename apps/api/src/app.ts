import cors from "cors";
import express from "express";
import type { Request } from "express";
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
import { supportRouter } from "./routes/support.js";
import { warehouseRouter } from "./routes/warehouse.js";
import { financeRouter } from "./routes/finance.js";
import { exportsRouter } from "./routes/exports.js";
import { modulesRouter } from "./routes/modules.js";
import { integrationsRouter } from "./routes/integrations.js";
import { marketplaceRouter } from "./routes/marketplace.js";

export const app = express();
const proxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
if (Number.isInteger(proxyHops) && proxyHops > 0) app.set("trust proxy", proxyHops);
app.use(helmet());
const allowedOrigins = new Set([
  process.env.WEB_ORIGIN ?? "http://localhost:5173",
  ...(process.env.PUBLIC_SUPPORT_ALLOWED_ORIGINS ?? "").split(",").map(value => value.trim()).filter(Boolean),
]);
app.use(cors({ origin: (origin, callback) => {
  if (!origin || allowedOrigins.has(origin)) callback(null, true);
  else callback(new Error("Origin is not allowed by BizNexa CORS policy."));
}, credentials: true }));
app.use(express.json({ limit: "1mb", verify: (req, _res, buffer) => {
  (req as Request & { rawBody?: Buffer }).rawBody = Buffer.from(buffer);
} }));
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
app.use("/api/support", supportRouter);
app.use("/api/warehouse", warehouseRouter);
app.use("/api/finance", financeRouter);
app.use("/api/exports", exportsRouter);
app.use("/api/modules", modulesRouter);
app.use("/api/integrations", integrationsRouter);
app.use("/api/marketplace", marketplaceRouter);
app.use((_req, res) => res.status(404).json({ error: "Not found" }));
