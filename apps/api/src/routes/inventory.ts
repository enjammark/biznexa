import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

export const inventoryRouter = Router();

const adjustmentSchema = z.object({
  productId: z.string().min(1),
  change: z.number().int().min(-1000000).max(1000000).refine((value) => value !== 0, "Adjustment cannot be zero."),
  reason: z.string().trim().min(3).max(240),
});

inventoryRouter.get("/movements", requireAuth, requireOwner, async (req, res) => {
  const productId = typeof req.query.productId === "string" ? req.query.productId : undefined;
  try {
    const movements = await prisma.stockMovement.findMany({
      where: productId ? { productId } : {},
      include: {
        product: { select: { id: true, sku: true, name: true } },
        user: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ data: movements });
  } catch {
    res.status(503).json({ error: "Inventory history is temporarily unavailable." });
  }
});

inventoryRouter.post("/adjustments", requireAuth, requireOwner, async (req, res) => {
  const parsed = adjustmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter a product, a non-zero whole-number adjustment and a reason.", details: parsed.error.flatten() });
    return;
  }

  try {
    const movement = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: parsed.data.productId, active: true },
        select: { id: true, stock: true },
      });
      if (!product) throw new Error("PRODUCT_NOT_FOUND");
      const afterStock = product.stock + parsed.data.change;
      if (afterStock < 0) throw new Error("NEGATIVE_STOCK");

      const changed = await tx.product.updateMany({
        where: { id: product.id, active: true, stock: product.stock },
        data: { stock: { increment: parsed.data.change } },
      });
      if (changed.count !== 1) throw new Error("STOCK_CONFLICT");

      return tx.stockMovement.create({
        data: {
          productId: product.id,
          userId: req.authUser!.id,
          quantity: parsed.data.change,
          beforeStock: product.stock,
          afterStock,
          reason: parsed.data.reason,
        },
        include: {
          product: { select: { id: true, sku: true, name: true } },
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    res.status(201).json({ data: movement });
  } catch (error) {
    if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") {
      res.status(404).json({ error: "The selected active product was not found." });
      return;
    }
    if (error instanceof Error && error.message === "NEGATIVE_STOCK") {
      res.status(409).json({ error: "This adjustment would make stock negative." });
      return;
    }
    if (error instanceof Error && error.message === "STOCK_CONFLICT") {
      res.status(409).json({ error: "Stock changed while this adjustment was being saved. Refresh and try again." });
      return;
    }
    res.status(503).json({ error: "Unable to save the stock adjustment. No partial change was committed." });
  }
});
