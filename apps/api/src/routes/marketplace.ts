import { Router } from "express";
import { createPublicKey, verify as verifySignature } from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

export const marketplaceRouter=Router();
const addonSchema=z.object({
 slug:z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
 name:z.string().trim().min(2).max(120),description:z.string().trim().min(10).max(1000),
 publisher:z.string().trim().min(2).max(120),version:z.string().trim().regex(/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/).max(32),
 category:z.string().trim().min(2).max(64),pricing:z.enum(["FREE","PAID"]),priceAmount:z.number().positive().max(999999).optional(),
 currency:z.string().trim().length(3).default("BHD"),packageUrl:z.string().url().max(500).refine(v=>new URL(v).protocol==="https:"),
 checksum:z.string().regex(/^[a-fA-F0-9]{64}$/),signature:z.string().min(80).max(1000),
 permissions:z.array(z.string().trim().regex(/^[a-z][a-z0-9_.:-]{1,80}$/)).max(50),
 compatibility:z.object({minAppVersion:z.string().max(32).optional(),maxAppVersion:z.string().max(32).optional(),modules:z.array(z.string().max(48)).max(50).default([])})
}).refine(v=>v.pricing!=="PAID"||Boolean(v.priceAmount),{message:"Paid add-ons require a price.",path:["priceAmount"]});
function verifyManifestSignature(addon:{slug:string;version:string;checksum:string;packageUrl:string;permissions:unknown;compatibility:unknown;signature:string}){
 const key=process.env.MARKETPLACE_SIGNING_PUBLIC_KEY?.replace(/\\n/g,"\n");
 if(!key)return false;
 try{
  const publicKey=createPublicKey(key);
  const canonical=JSON.stringify({slug:addon.slug,version:addon.version,checksum:addon.checksum.toLowerCase(),packageUrl:addon.packageUrl,permissions:addon.permissions,compatibility:addon.compatibility});
  return verifySignature("RSA-SHA256",Buffer.from(canonical),publicKey,Buffer.from(addon.signature,"base64"));
 }catch{return false;}
}
function privileged(role:string){return role==="OWNER"||role==="ADMIN";}
marketplaceRouter.get("/",requireAuth,async(_req,res)=>{
 try{
  const data=await prisma.marketplaceAddon.findMany({where:{status:"APPROVED"},include:{installed:true,ratings:{select:{rating:true}}},orderBy:{name:"asc"},take:200});
  res.json({data:data.map(x=>({...x,averageRating:x.ratings.length?Number((x.ratings.reduce((n,r)=>n+r.rating,0)/x.ratings.length).toFixed(1)):null,reviewCount:x.ratings.length,ratings:undefined}))});
 }catch{res.status(503).json({error:"Marketplace catalogue is unavailable."});}
});
marketplaceRouter.get("/installed",requireAuth,requireOwner,async(_req,res)=>{
 try{const data=await prisma.installedAddon.findMany({include:{addon:true,installedBy:{select:{name:true}}},orderBy:{installedAt:"desc"}});res.json({data});}
 catch{res.status(503).json({error:"Installed add-ons are unavailable."});}
});
marketplaceRouter.get("/review-queue",requireAuth,requireOwner,async(req,res)=>{
 if(!privileged(req.authUser!.role)){res.sendStatus(403);return;}
 try{const data=await prisma.marketplaceAddon.findMany({where:{status:"IN_REVIEW"},include:{submittedBy:{select:{id:true,name:true,email:true}}},orderBy:{createdAt:"asc"}});res.json({data});}
 catch{res.status(503).json({error:"Marketplace review queue is unavailable."});}
});
marketplaceRouter.post("/addons",requireAuth,requireOwner,async(req,res)=>{
 const p=addonSchema.safeParse(req.body);if(!p.success){res.status(400).json({error:"Invalid add-on manifest.",details:p.error.flatten()});return;}
 try{
  const data=await prisma.marketplaceAddon.create({data:{...p.data,currency:p.data.currency.toUpperCase(),priceAmount:p.data.priceAmount??null,permissions:p.data.permissions,compatibility:p.data.compatibility,submittedById:req.authUser!.id,status:"DRAFT"}});
  res.status(201).json({data});
 }catch{res.status(409).json({error:"An add-on with this slug already exists."});}
});
marketplaceRouter.post("/addons/:id/submit",requireAuth,requireOwner,async(req,res)=>{
 try{
  const addon=await prisma.marketplaceAddon.findUnique({where:{id:String(req.params.id)}});
  if(!addon){res.status(404).json({error:"Add-on not found."});return;}
  if(addon.submittedById!==req.authUser!.id){res.sendStatus(403);return;}
  if(!["DRAFT","REJECTED"].includes(addon.status)){res.status(409).json({error:"Only draft or rejected add-ons can be resubmitted."});return;}
  const verified=verifyManifestSignature(addon);
  if(!verified){res.status(400).json({error:"Publisher signature could not be verified. Configure the marketplace public key and submit a correctly signed manifest."});return;}
  const data=await prisma.marketplaceAddon.update({where:{id:addon.id},data:{status:"IN_REVIEW",signatureVerified:true,reviewNotes:null}});
  res.json({data:{id:data.id,status:data.status,signatureVerified:data.signatureVerified}});
 }catch{res.status(503).json({error:"Add-on could not be submitted for review."});}
});
marketplaceRouter.post("/addons/:id/approve",requireAuth,requireOwner,async(req,res)=>{
 if(!privileged(req.authUser!.role)){res.sendStatus(403);return;}
 try{
  const addon=await prisma.marketplaceAddon.findUnique({where:{id:String(req.params.id)}});
  if(!addon){res.status(404).json({error:"Add-on not found."});return;}
  if(addon.submittedById===req.authUser!.id){res.status(403).json({error:"A different administrator must review and approve this add-on."});return;}
  if(addon.status!=="IN_REVIEW"||!addon.signatureVerified){res.status(409).json({error:"Only signature-verified add-ons in review can be approved."});return;}
  const data=await prisma.marketplaceAddon.update({where:{id:addon.id},data:{status:"APPROVED",reviewedById:req.authUser!.id,approvedAt:new Date(),reviewNotes:null}});
  res.json({data});
 }catch{res.status(503).json({error:"Add-on approval failed."});}
});
marketplaceRouter.post("/addons/:id/reject",requireAuth,requireOwner,async(req,res)=>{
 if(!privileged(req.authUser!.role)){res.sendStatus(403);return;}
 const notes=z.string().trim().min(5).max(1000).safeParse(req.body?.notes);if(!notes.success){res.status(400).json({error:"Provide review notes explaining the rejection."});return;}
 try{const addon=await prisma.marketplaceAddon.findUnique({where:{id:String(req.params.id)}});if(!addon){res.status(404).json({error:"Add-on not found."});return;}if(addon.submittedById===req.authUser!.id){res.status(403).json({error:"A different administrator must review this add-on."});return;}const data=await prisma.marketplaceAddon.update({where:{id:addon.id},data:{status:"REJECTED",reviewedById:req.authUser!.id,reviewNotes:notes.data,signatureVerified:false}});res.json({data});}
 catch{res.status(503).json({error:"Add-on rejection failed."});}
});
marketplaceRouter.post("/addons/:id/install",requireAuth,requireOwner,async(req,res)=>{
 try{
  const addon=await prisma.marketplaceAddon.findUnique({where:{id:String(req.params.id)}});
  if(!addon||addon.status!=="APPROVED"||!addon.signatureVerified){res.status(404).json({error:"Approved, signature-verified add-on not found."});return;}
  const settings=await prisma.businessSettings.upsert({where:{id:"default"},create:{id:"default"},update:{}});
  if(addon.pricing==="PAID"&&(process.env.BIZNEXA_PLAN||settings.plan)!=="PREMIUM"){res.status(402).json({error:"This add-on requires the Premium plan. Paid checkout is not enabled until billing is configured."});return;}
  const data=await prisma.installedAddon.upsert({where:{addonId:addon.id},create:{addonId:addon.id,installedById:req.authUser!.id,settings:{}},update:{enabled:true}});
  res.status(201).json({data});
 }catch{res.status(503).json({error:"Add-on could not be installed."});}
});
marketplaceRouter.post("/addons/:id/uninstall",requireAuth,requireOwner,async(req,res)=>{
 try{const addon=await prisma.marketplaceAddon.findUnique({where:{id:String(req.params.id)}});if(!addon){res.status(404).json({error:"Add-on not found."});return;}await prisma.installedAddon.deleteMany({where:{addonId:addon.id}});res.json({data:{uninstalled:true}});}
 catch{res.status(503).json({error:"Add-on could not be uninstalled."});}
});
marketplaceRouter.post("/addons/:id/rating",requireAuth,async(req,res)=>{
 const p=z.object({rating:z.number().int().min(1).max(5),review:z.string().trim().max(500).optional()}).safeParse(req.body);if(!p.success){res.status(400).json({error:"Provide a rating from 1 to 5 and an optional review."});return;}
 try{const addon=await prisma.marketplaceAddon.findFirst({where:{id:String(req.params.id),status:"APPROVED"},select:{id:true}});if(!addon){res.status(404).json({error:"Approved add-on not found."});return;}const installed=await prisma.installedAddon.findUnique({where:{addonId:addon.id}});if(!installed){res.status(403).json({error:"Install the add-on before rating it."});return;}const data=await prisma.addonRating.upsert({where:{addonId_userId:{addonId:addon.id,userId:req.authUser!.id}},create:{addonId:addon.id,userId:req.authUser!.id,rating:p.data.rating,review:p.data.review||null},update:{rating:p.data.rating,review:p.data.review||null}});res.json({data});}
 catch{res.status(503).json({error:"Add-on rating could not be saved."});}
});
