import { randomUUID } from "node:crypto";
import { Router } from "express";
import { PaymentMethod, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { sendBusinessAlert } from "../lib/notifications.js";
import { ensurePaymentAccount } from "../lib/finance.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

export const salesRouter = Router();
const saleSchema = z.object({
  items: z.array(z.object({
    productId: z.string().min(1),
    quantity: z.number().int().positive().max(10000),
  })).min(1).max(100),
  paymentMethod: z.nativeEnum(PaymentMethod),
  customerId: z.string().optional(),
  locationId: z.string().optional(),
  vatRate: z.number().min(0).max(100).optional(),
  payments: z.array(z.object({ method: z.enum(["CASH","CARD","BANK_TRANSFER"]), amount: z.number().positive().max(999999999) })).min(2).max(3).optional(),
});

const toBhd = (fils: number) => (fils / 1000).toFixed(3);
const bahrainMonthStart = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bahrain", year: "numeric", month: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  return new Date(Date.UTC(year, month - 1, 1) - 3 * 60 * 60 * 1000);
};
const bahrainDayRange = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bahrain", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const startUtc = Date.UTC(Number(part("year")), Number(part("month")) - 1, Number(part("day"))) - 3 * 60 * 60 * 1000;
  return { start: new Date(startUtc), end: new Date(startUtc + 24 * 60 * 60 * 1000) };
};


const reportRange = (period: unknown, now = new Date()) => {
  const selected = period === "TODAY" || period === "7D" || period === "MONTH" || period === "ALL" ? period : "MONTH";
  if (selected === "ALL") return { selected, where: {} as { gte?: Date; lt?: Date } };
  if (selected === "TODAY") {
    const range = bahrainDayRange(now);
    return { selected, where: { gte: range.start, lt: range.end } };
  }
  if (selected === "7D") {
    const today = bahrainDayRange(now);
    return { selected, where: { gte: new Date(today.start.getTime() - 6 * 86400000), lt: today.end } };
  }
  return { selected, where: { gte: bahrainMonthStart(now), lt: new Date(now.getTime() + 1) } };
};
salesRouter.post("/", requireAuth, async (req, res) => {
  const parsed = saleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid sale details.", details: parsed.error.flatten() });
    return;
  }
  const quantities = new Map<string, number>();
  for (const item of parsed.data.items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  if (quantities.size !== parsed.data.items.length) {
    res.status(400).json({ error: "Each product must appear only once on a bill." });
    return;
  }

  let vatRate = Number(process.env.VAT_RATE_PERCENT ?? 10);
  let businessCurrency = process.env.DEFAULT_CURRENCY ?? "BHD";
  try { const settings = await prisma.businessSettings.upsert({ where: { id: "default" }, create: { id: "default", currency: businessCurrency, vatRate: new Prisma.Decimal(vatRate.toFixed(2)) }, update: {} }); vatRate = Number(settings.vatRate); businessCurrency = settings.currency; } catch { res.status(503).json({ error: "Business tax and currency settings are unavailable." }); return; }
  if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
    res.status(500).json({ error: "VAT_RATE_PERCENT configuration must be between 0 and 100." });
    return;
  }

  if (parsed.data.paymentMethod === "SPLIT" && (!parsed.data.payments || parsed.data.payments.length < 2)) { res.status(400).json({ error: "Split payment requires at least two tender amounts." }); return; }
  if (parsed.data.paymentMethod !== "SPLIT" && parsed.data.payments?.length) { res.status(400).json({ error: "Separate tender lines are only accepted for split payments." }); return; }

  const receiptNumber = "BNX-" + new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14) + "-" + randomUUID().slice(0, 6).toUpperCase();
  try {
    const sale = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: [...quantities.keys()] }, active: true },
      });
      if (products.length !== quantities.size) throw new Error("PRODUCT_NOT_FOUND");
      const location = parsed.data.locationId ? await tx.location.findFirst({ where: { id: parsed.data.locationId, active: true }, select: { id: true } }) : await tx.location.findFirst({ where: { isDefault: true, active: true }, select: { id: true } });
      if (!location) throw new Error("LOCATION_NOT_FOUND");

      const lines = products.map((product) => {
        const unitPriceFils = Math.round(Number(product.price) * 1000);
        const quantity = quantities.get(product.id)!;
        return { productId: product.id, quantity, unitPriceFils, lineTotalFils: unitPriceFils * quantity };
      });
      const subtotalFils = lines.reduce((sum, line) => sum + line.lineTotalFils, 0);
      const vatFils = Math.round(subtotalFils * vatRate / 100);
      const totalFils = subtotalFils + vatFils;
      const tenderLines = parsed.data.paymentMethod === "SPLIT" ? parsed.data.payments! : [{ method: parsed.data.paymentMethod as "CASH" | "CARD" | "BANK_TRANSFER", amount: totalFils / 1000 }];
      const tenderTotalFils = tenderLines.reduce((sum, tender) => sum + Math.round(tender.amount * 1000), 0);
      if (tenderTotalFils !== totalFils) throw new Error("PAYMENT_MISMATCH");

      for (const line of lines) {
        const product = products.find((item) => item.id === line.productId)!;
        if (product.type === "SERVICE") continue;
        const locationStock = await tx.locationStock.updateMany({
          where: { locationId: location.id, productId: line.productId, quantity: { gte: line.quantity } },
          data: { quantity: { decrement: line.quantity } },
        });
        if (locationStock.count !== 1) throw new Error("INSUFFICIENT_LOCATION_STOCK");
        const updated = await tx.product.updateMany({
          where: { id: line.productId, active: true, stock: { gte: line.quantity } },
          data: { stock: { decrement: line.quantity } },
        });
        if (updated.count !== 1) throw new Error("INSUFFICIENT_STOCK");
        await tx.stockMovement.create({
          data: {
            productId: line.productId,
            userId: req.authUser!.id,
            locationId: location.id,
            quantity: -line.quantity,
            beforeStock: product.stock,
            afterStock: product.stock - line.quantity,
            reason: `Sale ${receiptNumber}`,
          },
        });
      }

      const createdSale = await tx.sale.create({
        data: {
          receiptNumber,
          subtotal: new Prisma.Decimal(toBhd(subtotalFils)),
          vatRate: new Prisma.Decimal(vatRate.toFixed(2)),
          vatAmount: new Prisma.Decimal(toBhd(vatFils)),
          total: new Prisma.Decimal(toBhd(totalFils)),
          paymentMethod: parsed.data.paymentMethod,
          customerId: parsed.data.customerId,
          locationId: location.id,
          cashierId: req.authUser!.id,
          tenders: { create: tenderLines.map((tender) => ({ method: tender.method, amount: new Prisma.Decimal(tender.amount.toFixed(3)) })) },
          items: { create: lines.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
            unitPrice: new Prisma.Decimal(toBhd(line.unitPriceFils)),
            lineTotal: new Prisma.Decimal(toBhd(line.lineTotalFils)),
          })) },
        },
        include: { items: { include: { product: { select: { name: true, sku: true } } } }, customer: true, tenders: true },
      });
      for (const tender of createdSale.tenders) {
        const account = await ensurePaymentAccount(tx, tender.method as "CASH" | "CARD" | "BANK_TRANSFER", businessCurrency);
        await tx.financialEntry.create({data:{
          accountId:account.id,type:"CREDIT",source:"SALE",sourceId:createdSale.id,
          description:"POS sale "+receiptNumber,amount:tender.amount,reference:receiptNumber,
          createdById:req.authUser!.id,entryDate:createdSale.createdAt
        }});
      }
      return { ...createdSale, lowStockAlerts: lines.flatMap((line) => {
        const product = products.find((item) => item.id === line.productId)!;
        const remaining = product.stock - line.quantity;
        return remaining <= product.reorderAt && product.stock > product.reorderAt
          ? [{ sku: product.sku, productName: product.name, remaining, reorderAt: product.reorderAt }]
          : [];
      }) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    void sendBusinessAlert({ type: "sale_completed", sale: { receiptNumber: sale.receiptNumber, total: sale.total.toString(), currency: businessCurrency, paymentMethod: sale.paymentMethod, itemCount: sale.items.reduce((sum, item) => sum + item.quantity, 0), occurredAt: sale.createdAt.toISOString() } });
    for (const product of sale.lowStockAlerts) void sendBusinessAlert({ type: "low_stock", product: { ...product, occurredAt: new Date().toISOString() } });
    const { lowStockAlerts: _lowStockAlerts, ...publicSale } = sale;
    res.status(201).json({ data: publicSale });
  } catch (error) {
    if (error instanceof Error && error.message === "LOCATION_NOT_FOUND") { res.status(400).json({ error: "The selected sales location is not active." }); return; }
    if (error instanceof Error && error.message === "INSUFFICIENT_LOCATION_STOCK") { res.status(409).json({ error: "The selected location does not have enough stock for this sale." }); return; }
    if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") {
      res.status(400).json({ error: "One or more products are unavailable." });
      return;
    }
    if (error instanceof Error && error.message === "PAYMENT_MISMATCH") {
      res.status(400).json({ error: "Split payment amounts must exactly equal the final bill total." });
      return;
    }
    if (error instanceof Error && error.message === "INSUFFICIENT_STOCK") {
      res.status(409).json({ error: "Not enough stock to complete this bill. Refresh the product list and try again." });
      return;
    }
    res.status(503).json({ error: "Unable to complete the sale. No stock was changed; please retry." });
  }
});

salesRouter.get("/reports/summary", requireAuth, requireOwner, async (req, res) => {
  try {
    const range = reportRange(req.query.period);
    const where = { status: "COMPLETED" as const, createdAt: range.where };
    const [summary, topProducts, recentSales] = await Promise.all([
      prisma.sale.aggregate({ where, _sum: { total: true }, _count: { _all: true } }),
      prisma.saleItem.groupBy({ by: ["productId"], where: { sale: where }, _sum: { quantity: true, lineTotal: true }, orderBy: { _sum: { quantity: "desc" } }, take: 5 }),
      prisma.sale.findMany({ where, orderBy: { createdAt: "desc" }, take: 10, include: { customer: true, cashier: { select: { name: true } } } }),
    ]);
    const products = await prisma.product.findMany({ where: { id: { in: topProducts.map((p) => p.productId) } }, select: { id: true, name: true, sku: true } });
    const names = new Map(products.map((p) => [p.id, p]));
    res.json({
      period: range.selected,
      summary: { sales: summary._count._all, revenue: summary._sum.total ?? 0 },
      topProducts: topProducts.map((p) => ({ ...names.get(p.productId), quantity: p._sum.quantity ?? 0, revenue: p._sum.lineTotal ?? 0 })),
      recentSales,
    });
  } catch {
    res.status(503).json({ error: "Sales report is temporarily unavailable." });
  }
});

salesRouter.get("/reports/export.csv", requireAuth, requireOwner, async (req, res) => {
  try {
    const range = reportRange(req.query.period);
    const rows = await prisma.sale.findMany({
      where: { status: "COMPLETED", createdAt: range.where },
      include: { cashier: { select: { name: true } }, customer: { select: { name: true } }, items: { include: { product: { select: { name: true, sku: true } } } } },
      orderBy: { createdAt: "desc" }, take: 10000,
    });
    const cell = (value: unknown) => {
      const raw = String(value ?? "");
      const safe = /^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const lines = [["Receipt","Date","Cashier","Customer","Product SKU","Product","Quantity","Unit Price (BHD)","Line Total (BHD)","Subtotal (BHD)","VAT Rate (%)","VAT Amount (BHD)","Total (BHD)","Payment Method"].map(cell).join(",")];
    for (const sale of rows) for (const item of sale.items) lines.push([
      sale.receiptNumber, sale.createdAt.toISOString(), sale.cashier.name, sale.customer?.name ?? "", item.product.sku,
      item.product.name, item.quantity, item.unitPrice.toString(), item.lineTotal.toString(), sale.subtotal.toString(),
      sale.vatRate.toString(), sale.vatAmount.toString(), sale.total.toString(), sale.paymentMethod,
    ].map(cell).join(","));
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="biznexa-sales-report.csv"');
    res.status(200).send("\uFEFF" + lines.join("\r\n"));
  } catch {
    res.status(503).json({ error: "Unable to export sales report." });
  }
});


salesRouter.get("/", requireAuth, async (req, res) => {
  try {
    const where = req.authUser!.role === "OWNER" || req.authUser!.role === "ADMIN" || req.authUser!.role === "MANAGER"
      ? {}
      : { cashierId: req.authUser!.id };
    const sales = await prisma.sale.findMany({
      where,
      include: { items: { include: { product: { select: { name: true, sku: true } } } }, customer: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ data: sales });
  } catch {
    res.status(503).json({ error: "Sales are temporarily unavailable." });
  }
});
