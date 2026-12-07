import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

export const productsRouter = Router();

const createProductSchema = z.object({
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional(),
  price: z.number().finite().nonnegative(),
  cost: z.number().finite().nonnegative().optional(),
  stock: z.number().int().nonnegative().default(0),
  reorderAt: z.number().int().nonnegative().default(0),
  categoryId: z.string().optional(),
});

productsRouter.get("/", async (_req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { active: true },
      include: { category: true },
      orderBy: { name: "asc" },
      take: 250,
    });
    res.json({ data: products });
  } catch {
    res.status(503).json({ error: "Products are temporarily unavailable. Check the database connection." });
  }
});

productsRouter.post("/", async (req, res) => {
  const parsed = createProductSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid product details", details: parsed.error.flatten() });
    return;
  }

  try {
    const product = await prisma.product.create({
      data: {
        ...parsed.data,
        price: parsed.data.price,
        cost: parsed.data.cost ?? 0,
      },
      include: { category: true },
    });
    res.status(201).json({ data: product });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      res.status(409).json({ error: "A product with this SKU already exists." });
      return;
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2003") {
      res.status(400).json({ error: "The selected category does not exist." });
      return;
    }
    res.status(503).json({ error: "Unable to save the product. Check the database connection." });
  }
});
