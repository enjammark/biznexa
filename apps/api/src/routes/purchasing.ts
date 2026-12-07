import { randomUUID } from "node:crypto";
import { Router } from "express";
import { Prisma, PurchaseOrderStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

export const purchasingRouter = Router();
const supplierSchema = z.object({ name: z.string().trim().min(2).max(160), contactName: z.string().trim().max(120).optional(), email: z.string().trim().email().max(254).optional().or(z.literal("")), phone: z.string().trim().max(40).optional(), address: z.string().trim().max(500).optional() });
const orderSchema = z.object({ supplierId: z.string().min(1), notes: z.string().trim().max(500).optional(), items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().positive().max(100000), unitCost: z.number().min(0).max(999999999) })).min(1).max(100) });


const supplierImportSchema=z.array(z.object({name:z.string().trim().min(2).max(160),contactName:z.string().trim().max(120).optional(),email:z.string().trim().email().max(254).optional().or(z.literal("")),phone:z.string().trim().max(40).optional(),address:z.string().trim().max(500).optional()})).min(1).max(500);
purchasingRouter.post("/suppliers/import",requireAuth,requireOwner,async(req,res)=>{const parsed=supplierImportSchema.safeParse(req.body?.rows);if(!parsed.success){res.status(400).json({error:"Import requires up to 500 valid supplier rows.",details:parsed.error.flatten()});return;}try{const result=await prisma.$transaction(async tx=>{let imported=0,skipped=0;for(const row of parsed.data){const existing=await tx.supplier.findFirst({where:{name:{equals:row.name,mode:"insensitive"}}});if(existing){skipped++;continue;}await tx.supplier.create({data:{name:row.name,contactName:row.contactName||null,email:row.email?.toLowerCase()||null,phone:row.phone||null,address:row.address||null}});imported++;}return{imported,skipped};});res.status(201).json({data:result});}catch{res.status(400).json({error:"Supplier import failed. Review the CSV values and retry."});}});

purchasingRouter.get("/suppliers", requireAuth, requireOwner, async (_req,res) => {
  try { const data=await prisma.supplier.findMany({where:{active:true},orderBy:{name:"asc"},include:{_count:{select:{purchaseOrders:true}}}}); res.json({data}); }
  catch { res.status(503).json({error:"Suppliers are temporarily unavailable."}); }
});
purchasingRouter.post("/suppliers", requireAuth, requireOwner, async (req,res) => {
  const parsed=supplierSchema.safeParse(req.body); if(!parsed.success){res.status(400).json({error:"Enter a valid supplier name and contact details.",details:parsed.error.flatten()});return;}
  try { const data=await prisma.supplier.create({data:{...parsed.data,email:parsed.data.email||null,contactName:parsed.data.contactName||null,phone:parsed.data.phone||null,address:parsed.data.address||null}});res.status(201).json({data}); }
  catch { res.status(409).json({error:"Supplier could not be saved. Check the details and try again."}); }
});
purchasingRouter.get("/orders", requireAuth, requireOwner, async (_req,res) => {
  try {const data=await prisma.purchaseOrder.findMany({include:{supplier:{select:{id:true,name:true}},createdBy:{select:{name:true}},items:{include:{product:{select:{id:true,sku:true,name:true}}}}},orderBy:{createdAt:"desc"},take:100});res.json({data});}
  catch {res.status(503).json({error:"Purchase orders are temporarily unavailable."});}
});
purchasingRouter.post("/orders", requireAuth, requireOwner, async (req,res) => {
 const parsed=orderSchema.safeParse(req.body);if(!parsed.success){res.status(400).json({error:"Provide a supplier and at least one valid product line.",details:parsed.error.flatten()});return;}
 const ids=parsed.data.items.map(i=>i.productId);if(new Set(ids).size!==ids.length){res.status(400).json({error:"Each product can appear only once in a purchase order."});return;}
 const purchasable=await prisma.product.findMany({where:{id:{in:ids},active:true,type:"PRODUCT"},select:{id:true}});if(purchasable.length!==ids.length){res.status(400).json({error:"Purchase orders can only contain active physical products."});return;}
 try {const data=await prisma.purchaseOrder.create({data:{orderNumber:"PO-"+new Date().toISOString().slice(0,10).replace(/-/g,"")+"-"+randomUUID().slice(0,6).toUpperCase(),supplierId:parsed.data.supplierId,createdById:req.authUser!.id,notes:parsed.data.notes,items:{create:parsed.data.items.map(i=>({productId:i.productId,quantity:i.quantity,unitCost:new Prisma.Decimal(i.unitCost.toFixed(3))}))}},include:{supplier:true,items:{include:{product:true}}}});res.status(201).json({data});}
 catch {res.status(400).json({error:"Purchase order could not be created. Check the supplier and product selections."});}
});
purchasingRouter.post("/orders/:id/order", requireAuth, requireOwner, async (req,res)=>{
 const orderId=String(req.params.id);
 try {const result=await prisma.purchaseOrder.updateMany({where:{id:orderId,status:PurchaseOrderStatus.DRAFT},data:{status:PurchaseOrderStatus.ORDERED}});if(!result.count){res.status(409).json({error:"Only draft purchase orders can be marked as ordered."});return;}res.json({data:{id:orderId,status:"ORDERED"}});}
 catch {res.status(503).json({error:"Purchase order status could not be updated."});}
});
purchasingRouter.post("/orders/:id/receive", requireAuth, requireOwner, async (req,res)=>{
 const orderId=String(req.params.id);
 try {const data=await prisma.$transaction(async tx=>{
  const order=await tx.purchaseOrder.findUnique({where:{id:orderId}});if(!order)throw new Error("NOT_FOUND");if(order.status!==PurchaseOrderStatus.ORDERED && order.status!==PurchaseOrderStatus.PARTIALLY_RECEIVED)throw new Error("NOT_RECEIVABLE");
  const items=await tx.purchaseOrderItem.findMany({where:{purchaseOrderId:order.id}});
  const location=await tx.location.findFirst({where:{isDefault:true,active:true},select:{id:true}});if(!location)throw new Error("LOCATION_NOT_FOUND");
  for(const item of items){const remaining=item.quantity-item.receivedQuantity;if(remaining<=0)continue;const product=await tx.product.findUnique({where:{id:item.productId},select:{stock:true,active:true}});if(!product||!product.active)throw new Error("PRODUCT_UNAVAILABLE");
   const updated=await tx.product.updateMany({where:{id:item.productId,active:true,stock:product.stock},data:{stock:{increment:remaining},cost:item.unitCost}});if(updated.count!==1)throw new Error("STOCK_CONFLICT");
   await tx.locationStock.upsert({where:{locationId_productId:{locationId:location.id,productId:item.productId}},create:{locationId:location.id,productId:item.productId,quantity:remaining},update:{quantity:{increment:remaining}}});
   await tx.stockMovement.create({data:{productId:item.productId,userId:req.authUser!.id,locationId:location.id,quantity:remaining,beforeStock:product.stock,afterStock:product.stock+remaining,reason:"Purchase "+order.orderNumber}});
   await tx.purchaseOrderItem.update({where:{id:item.id},data:{receivedQuantity:{increment:remaining}}});
  }
  return tx.purchaseOrder.update({where:{id:order.id},data:{status:PurchaseOrderStatus.RECEIVED,receivedAt:new Date()},include:{supplier:true,items:{include:{product:true}}}});
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});res.json({data});
 }catch(error){const code=error instanceof Error?error.message:"";if(code==="LOCATION_NOT_FOUND"){res.status(503).json({error:"Default warehouse location is unavailable."});return;}if(code==="NOT_FOUND"){res.status(404).json({error:"Purchase order not found."});return;}if(code==="NOT_RECEIVABLE"){res.status(409).json({error:"Only ordered or partially received purchase orders can be received."});return;}if(code==="STOCK_CONFLICT"){res.status(409).json({error:"Stock changed during receipt. Refresh and retry."});return;}res.status(409).json({error:"Purchase receipt failed. No partial stock update was committed."});}
});
