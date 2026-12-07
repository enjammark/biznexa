import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

export const modulesRouter=Router();
const moduleCatalog:{key:string;name:string;core:boolean;types?:string[]}[]=[
 {key:"DASHBOARD",name:"Business dashboard",core:true,always:true},
 {key:"POS",name:"Point of sale",core:true,always:true},
 {key:"PRODUCTS",name:"Products and services",core:true,always:true},
 {key:"CUSTOMERS",name:"Customer management",core:true,always:true},
 {key:"INVENTORY",name:"Inventory management",core:false,types:["RETAIL","WHOLESALE","RESTAURANT"]},
 {key:"PURCHASING",name:"Suppliers and purchasing",core:false,types:["RETAIL","WHOLESALE","RESTAURANT"]},
 {key:"WAREHOUSE",name:"Warehouse and transfers",core:false,types:["RETAIL","WHOLESALE","RESTAURANT"]},
 {key:"INVOICES",name:"Invoices and receivables",core:false,types:["RETAIL","WHOLESALE","SERVICES","RESTAURANT"]},
 {key:"ACCOUNTING",name:"Accounting and banking",core:false,types:["RETAIL","WHOLESALE","SERVICES","RESTAURANT"]},
 {key:"STAFF",name:"Staff and attendance",core:false,types:["RETAIL","WHOLESALE","SERVICES","RESTAURANT"]},
 {key:"OPERATIONS",name:"Tasks and operations",core:false,types:["RETAIL","WHOLESALE","SERVICES","RESTAURANT"]},
 {key:"REPORTS",name:"Sales and reports",core:false,types:["RETAIL","WHOLESALE","SERVICES","RESTAURANT"]},
 {key:"SUPPORT",name:"Customer support centre",core:false,types:["RETAIL","WHOLESALE","SERVICES","RESTAURANT"]},
 {key:"AI_INSIGHTS",name:"AI business insights",core:false,types:["RETAIL","WHOLESALE","SERVICES","RESTAURANT"]},
 {key:"INTEGRATIONS",name:"Integrations",core:false,types:["RETAIL","WHOLESALE","SERVICES","RESTAURANT"]},
 {key:"MARKETPLACE",name:"Add-on marketplace",core:false,types:["RETAIL","WHOLESALE","SERVICES","RESTAURANT"]}
 ];
async function ensureModules(){
 const settings=await prisma.businessSettings.upsert({where:{id:"default"},create:{id:"default"},update:{}});
 const type=settings.businessType||"RETAIL";
 const existing=await prisma.businessModule.findMany({select:{key:true}});
 const keys=new Set(existing.map(x=>x.key));
 const missing=moduleCatalog.filter(m=>!keys.has(m.key));
 if(missing.length)await prisma.businessModule.createMany({data:missing.map(m=>({key:m.key,name:m.name,core:m.core,recommended:"types"in m?m.types.includes(type):true,enabled:m.core||("types"in m&&m.types.includes(type))}))});
 return prisma.businessModule.findMany({orderBy:[{core:"desc"},{name:"asc"}]});
}
modulesRouter.get("/",requireAuth,async(_req,res)=>{
 try{const [modules,settings]=await Promise.all([ensureModules(),prisma.businessSettings.findUnique({where:{id:"default"}})]);res.json({data:{businessType:settings?.businessType||"RETAIL",modules}});}
 catch{res.status(503).json({error:"Business modules are unavailable."});}
});
modulesRouter.patch("/business-type",requireAuth,requireOwner,async(req,res)=>{
 const p=z.enum(["RETAIL","WHOLESALE","SERVICES","RESTAURANT"]).safeParse(req.body?.businessType);if(!p.success){res.status(400).json({error:"Choose Retail, Wholesale, Services or Restaurant."});return;}
 try{
  const settings=await prisma.businessSettings.upsert({where:{id:"default"},create:{id:"default",businessType:p.data},update:{businessType:p.data}});
  const recommended=new Set(moduleCatalog.filter(m=>"types"in m&&m.types.includes(p.data)).map(m=>m.key));
  await prisma.businessModule.updateMany({where:{key:{in:[...recommended]}},data:{recommended:true}});
  await prisma.businessModule.updateMany({where:{key:{notIn:[...recommended]},core:false},data:{recommended:false}});
  res.json({data:{businessType:settings.businessType}});
 }catch{res.status(503).json({error:"Business type could not be updated."});}
});
modulesRouter.post("/apply-recommendations",requireAuth,requireOwner,async(req,res)=>{
 try{await ensureModules();const result=await prisma.businessModule.updateMany({where:{recommended:true},data:{enabled:true}});res.json({data:{enabled:result.count}});}
 catch{res.status(503).json({error:"Recommended modules could not be enabled."});}
});
modulesRouter.patch("/:key",requireAuth,requireOwner,async(req,res)=>{
 const p=z.boolean().safeParse(req.body?.enabled);if(!p.success){res.status(400).json({error:"Provide an enabled boolean."});return;}
 try{const module=await prisma.businessModule.findUnique({where:{key:String(req.params.key)}});if(!module){res.status(404).json({error:"Business module not found."});return;}if(module.core&&!p.data){res.status(409).json({error:"Core modules cannot be disabled."});return;}const data=await prisma.businessModule.update({where:{key:module.key},data:{enabled:p.data,createdById:req.authUser!.id}});res.json({data});}
 catch{res.status(503).json({error:"Module setting could not be updated."});}
});
