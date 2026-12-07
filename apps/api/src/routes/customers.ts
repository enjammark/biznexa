import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

export const customersRouter = Router();


const customerImportSchema=z.array(z.object({name:z.string().trim().min(2).max(120),email:z.string().trim().email().max(254).optional().or(z.literal("")),phone:z.string().trim().max(32).optional()})).min(1).max(500);
customersRouter.post("/import",requireAuth,requireOwner,async(req,res)=>{const parsed=customerImportSchema.safeParse(req.body?.rows);if(!parsed.success){res.status(400).json({error:"Import requires up to 500 valid customer rows.",details:parsed.error.flatten()});return;}try{const result=await prisma.$transaction(async tx=>{let imported=0,skipped=0;for(const row of parsed.data){const email=row.email?.trim().toLowerCase()||null,phone=row.phone?.trim()||null;const existing=await tx.customer.findFirst({where:email||phone?{OR:[...(email?[{email:{equals:email,mode:"insensitive" as const}}]:[]),...(phone?[{phone}]:[])]}:{name:{equals:row.name,mode:"insensitive"}}});if(existing){skipped++;continue;}await tx.customer.create({data:{name:row.name,email,phone}});imported++;}return{imported,skipped};});res.status(201).json({data:result});}catch{res.status(400).json({error:"Customer import failed. Review the CSV values and retry."});}});

customersRouter.get("/", requireAuth, async (req,res) => {
  const q=typeof req.query.q==="string"?req.query.q.trim():"";
  try {
    const data=await prisma.customer.findMany({
      where:q?{OR:[{name:{contains:q,mode:"insensitive"}},{email:{contains:q,mode:"insensitive"}},{phone:{contains:q}}]}:{},
      select:{id:true,name:true,email:true,phone:true,createdAt:true},
      orderBy:{name:"asc"},take:200,
    });
    res.json({data});
  } catch {
    res.status(503).json({error:"Customer records are temporarily unavailable."});
  }
});

customersRouter.post("/", requireAuth, requireOwner, async (req,res) => {
  const parsed=z.object({
    name:z.string().trim().min(2).max(120),
    email:z.string().trim().email().max(254).optional().or(z.literal("")),
    phone:z.string().trim().max(32).optional(),
  }).safeParse(req.body);
  if(!parsed.success){res.status(400).json({error:"Enter a customer name and valid contact details.",details:parsed.error.flatten()});return;}
  try {
    const data=await prisma.customer.create({
      data:{name:parsed.data.name,email:parsed.data.email||null,phone:parsed.data.phone||null},
      select:{id:true,name:true,email:true,phone:true,createdAt:true},
    });
    res.status(201).json({data});
  } catch {
    res.status(503).json({error:"Unable to create customer record."});
  }
});
