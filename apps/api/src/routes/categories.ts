import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

export const categoriesRouter = Router();

categoriesRouter.get("/", requireAuth, async (_req,res) => {
  try {
    const data=await prisma.category.findMany({orderBy:{name:"asc"},select:{id:true,name:true}});
    res.json({data});
  } catch {
    res.status(503).json({error:"Categories are temporarily unavailable."});
  }
});

categoriesRouter.post("/", requireAuth, requireOwner, async (req,res) => {
  const parsed=z.object({name:z.string().trim().min(2).max(80)}).safeParse(req.body);
  if(!parsed.success){res.status(400).json({error:"Category name must be between 2 and 80 characters."});return;}
  try {
    const data=await prisma.category.create({data:{name:parsed.data.name},select:{id:true,name:true}});
    res.status(201).json({data});
  } catch(error) {
    if(typeof error==="object"&&error!==null&&"code" in error&&error.code==="P2002"){res.status(409).json({error:"This category already exists."});return;}
    res.status(503).json({error:"Unable to create category."});
  }
});
