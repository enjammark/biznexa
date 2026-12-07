import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

export const productsRouter = Router();

const createProductSchema = z.object({
  sku: z.string().trim().min(1).max(64),
  barcode: z.string().trim().max(120).optional(),
  type: z.enum(["PRODUCT","SERVICE"]).default("PRODUCT"),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional(),
  imageUrl: z.string().url().max(2048).optional(),
  price: z.number().finite().nonnegative(),
  cost: z.number().finite().nonnegative().optional(),
  stock: z.number().int().nonnegative().default(0),
  reorderAt: z.number().int().nonnegative().default(0),
  categoryId: z.string().optional(),
});


const productImportSchema=z.array(z.object({sku:z.string().trim().min(1).max(64),barcode:z.string().trim().max(120).optional(),type:z.enum(["PRODUCT","SERVICE"]).default("PRODUCT"),name:z.string().trim().min(1).max(160),price:z.number().finite().nonnegative(),cost:z.number().finite().nonnegative().default(0),stock:z.number().int().nonnegative().default(0),reorderAt:z.number().int().nonnegative().default(0)})).min(1).max(500);
productsRouter.post("/import",requireAuth,requireOwner,async(req,res)=>{const parsed=productImportSchema.safeParse(req.body?.rows);if(!parsed.success){res.status(400).json({error:"Import requires up to 500 valid rows with SKU, name and price.",details:parsed.error.flatten()});return;}if(new Set(parsed.data.map(r=>r.sku)).size!==parsed.data.length){res.status(400).json({error:"The CSV contains duplicate SKUs. Remove duplicates and retry."});return;}try{const result=await prisma.$transaction(async tx=>{const location=await tx.location.findFirst({where:{isDefault:true,active:true},select:{id:true}});if(!location)throw new Error("DEFAULT_LOCATION_MISSING");const created=await tx.product.createMany({data:parsed.data.map(r=>({sku:r.sku,barcode:r.barcode||null,type:r.type,name:r.name,price:r.price,cost:r.cost,stock:r.type==="SERVICE"?0:r.stock,reorderAt:r.type==="SERVICE"?0:r.reorderAt})),skipDuplicates:true});const products=await tx.product.findMany({where:{sku:{in:parsed.data.map(r=>r.sku)},type:"PRODUCT"},select:{id:true,stock:true}});await tx.locationStock.createMany({data:products.map(p=>({locationId:location.id,productId:p.id,quantity:p.stock})),skipDuplicates:true});return created;});res.status(201).json({data:{imported:result.count,skipped:parsed.data.length-result.count}});}catch{res.status(400).json({error:"Product import failed. Check SKU/barcode duplicates and values; no existing products were overwritten."});}});

productsRouter.get("/", requireAuth, async (_req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { active: true },
      select: { id: true, sku: true, barcode: true, type: true, name: true, description: true, imageUrl: true, price: true, cost: true, stock: true, reorderAt: true, active: true, categoryId: true, category: { select: { id: true, name: true } }, createdAt: true, updatedAt: true },
      orderBy: { name: "asc" },
      take: 250,
    });
    res.json({ data: products });
  } catch {
    res.status(503).json({ error: "Products are temporarily unavailable. Check the database connection." });
  }
});

productsRouter.post("/", requireAuth, requireOwner, async (req, res) => {
  const parsed = createProductSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid product details", details: parsed.error.flatten() });
    return;
  }

  try {
    const product = await prisma.$transaction(async tx => {
      const created = await tx.product.create({
        data: {
          ...parsed.data,
          barcode: parsed.data.barcode || null,
          stock: parsed.data.type === "SERVICE" ? 0 : parsed.data.stock,
          reorderAt: parsed.data.type === "SERVICE" ? 0 : parsed.data.reorderAt,
          price: parsed.data.price,
          cost: parsed.data.cost ?? 0,
        },
        include: { category: true },
      });
      if (created.type === "PRODUCT") {
        const location = await tx.location.findFirst({ where: { isDefault: true, active: true }, select: { id: true } });
        if (!location) throw new Error("DEFAULT_LOCATION_MISSING");
        await tx.locationStock.create({ data: { locationId: location.id, productId: created.id, quantity: created.stock } });
      }
      return created;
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
