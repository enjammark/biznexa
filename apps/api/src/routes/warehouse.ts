import { randomUUID } from "node:crypto";
import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

export const warehouseRouter=Router();
const locationSchema=z.object({code:z.string().trim().min(2).max(24).regex(/^[A-Za-z0-9_-]+$/),name:z.string().trim().min(2).max(120),address:z.string().trim().max(500).optional()});
const transferSchema=z.object({fromLocationId:z.string().min(1),toLocationId:z.string().min(1),notes:z.string().trim().max(500).optional(),items:z.array(z.object({productId:z.string().min(1),quantity:z.number().int().positive().max(100000)})).min(1).max(100)});
warehouseRouter.get("/locations",requireAuth,async(_req,res)=>{try{const data=await prisma.location.findMany({where:{active:true},include:{_count:{select:{stocks:true}}},orderBy:[{isDefault:"desc"},{name:"asc"}]});res.json({data});}catch{res.status(503).json({error:"Warehouse locations are unavailable."});}});
warehouseRouter.post("/locations",requireAuth,requireOwner,async(req,res)=>{const p=locationSchema.safeParse(req.body);if(!p.success){res.status(400).json({error:"Enter a location code, name and optional address.",details:p.error.flatten()});return;}try{const data=await prisma.location.create({data:{code:p.data.code.toUpperCase(),name:p.data.name,address:p.data.address||null}});res.status(201).json({data});}catch{res.status(409).json({error:"Location code already exists or the location could not be saved."});}});
warehouseRouter.get("/locations/:id/stocks",requireAuth,async(req,res)=>{try{const location=await prisma.location.findFirst({where:{id:String(req.params.id),active:true}});if(!location){res.status(404).json({error:"Warehouse location not found."});return;}const data=await prisma.locationStock.findMany({where:{locationId:location.id,product:{active:true,type:"PRODUCT"}},include:{product:{select:{id:true,sku:true,name:true,stock:true,reorderAt:true,price:true,cost:true}}},orderBy:{product:{name:"asc"}},take:1000});res.json({data});}catch{res.status(503).json({error:"Location stock is unavailable."});}});
warehouseRouter.get("/transfers",requireAuth,requireOwner,async(_req,res)=>{try{const data=await prisma.warehouseTransfer.findMany({include:{fromLocation:{select:{id:true,name:true,code:true}},toLocation:{select:{id:true,name:true,code:true}},createdBy:{select:{name:true}},items:{include:{product:{select:{id:true,sku:true,name:true}}}}},orderBy:{createdAt:"desc"},take:200});res.json({data});}catch{res.status(503).json({error:"Warehouse transfers are unavailable."});}});
warehouseRouter.post("/transfers",requireAuth,requireOwner,async(req,res)=>{
 const p=transferSchema.safeParse(req.body);if(!p.success){res.status(400).json({error:"Select two different locations and at least one positive product quantity.",details:p.error.flatten()});return;}
 if(p.data.fromLocationId===p.data.toLocationId){res.status(400).json({error:"Source and destination locations must be different."});return;}
 if(new Set(p.data.items.map(i=>i.productId)).size!==p.data.items.length){res.status(400).json({error:"Each product can appear only once per transfer."});return;}
 try{
  const data=await prisma.$transaction(async tx=>{
   const [from,to]=await Promise.all([
    tx.location.findFirst({where:{id:p.data.fromLocationId,active:true}}),
    tx.location.findFirst({where:{id:p.data.toLocationId,active:true}})
   ]);
   if(!from||!to)throw new Error("LOCATION_NOT_FOUND");
   const products=await tx.product.findMany({where:{id:{in:p.data.items.map(i=>i.productId)},active:true,type:"PRODUCT"},select:{id:true}});
   if(products.length!==p.data.items.length)throw new Error("PRODUCT_NOT_FOUND");
   const items=[];
   for(const line of p.data.items){
    const source=await tx.locationStock.findUnique({where:{locationId_productId:{locationId:from.id,productId:line.productId}}});
    if(!source||source.quantity<line.quantity)throw new Error("INSUFFICIENT_STOCK");
    const dest=await tx.locationStock.findUnique({where:{locationId_productId:{locationId:to.id,productId:line.productId}}});
    const fromBefore=source.quantity,toBefore=dest?.quantity??0;
    const moved=await tx.locationStock.updateMany({where:{id:source.id,quantity:{gte:line.quantity}},data:{quantity:{decrement:line.quantity}}});
    if(moved.count!==1)throw new Error("STOCK_CONFLICT");
    await tx.locationStock.upsert({where:{locationId_productId:{locationId:to.id,productId:line.productId}},create:{locationId:to.id,productId:line.productId,quantity:line.quantity},update:{quantity:{increment:line.quantity}}});
    items.push({productId:line.productId,quantity:line.quantity,fromBefore,fromAfter:fromBefore-line.quantity,toBefore,toAfter:toBefore+line.quantity});
   }
   return tx.warehouseTransfer.create({data:{transferNumber:"TRF-"+new Date().toISOString().slice(0,10).replace(/-/g,"")+"-"+randomUUID().slice(0,6).toUpperCase(),fromLocationId:from.id,toLocationId:to.id,createdById:req.authUser!.id,notes:p.data.notes||null,items:{create:items}},include:{fromLocation:true,toLocation:true,createdBy:{select:{name:true}},items:{include:{product:true}}}});
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  res.status(201).json({data});
 }catch(error){const code=error instanceof Error?error.message:"";if(code==="LOCATION_NOT_FOUND"){res.status(404).json({error:"Source or destination location is unavailable."});return;}if(code==="PRODUCT_NOT_FOUND"){res.status(400).json({error:"One or more products are unavailable or are services."});return;}if(code==="INSUFFICIENT_STOCK"){res.status(409).json({error:"The source location does not have enough stock for this transfer."});return;}if(code==="STOCK_CONFLICT"){res.status(409).json({error:"Location stock changed during transfer. Refresh and retry."});return;}res.status(503).json({error:"Transfer failed. No partial stock movement was committed."});}
});
