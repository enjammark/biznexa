import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";

export const financeRouter=Router();
const accountSchema=z.object({name:z.string().trim().min(2).max(120),type:z.enum(["CASH","BANK","CARD_CLEARING"]),currency:z.string().trim().length(3).transform(v=>v.toUpperCase()),accountReference:z.string().trim().max(120).optional(),openingBalance:z.number().finite().min(0).max(999999999).default(0)});
const entrySchema=z.object({accountId:z.string().min(1),type:z.enum(["CREDIT","DEBIT"]),description:z.string().trim().min(2).max(200),amount:z.number().positive().max(999999999),reference:z.string().trim().max(120).optional(),entryDate:z.string().datetime().optional()});
const expenseSchema=z.object({accountId:z.string().min(1),description:z.string().trim().min(2).max(200),category:z.string().trim().min(2).max(80),amount:z.number().positive().max(999999999),expenseDate:z.string().datetime().optional(),reference:z.string().trim().max(120).optional(),notes:z.string().trim().max(500).optional()});
const transferSchema=z.object({fromAccountId:z.string().min(1),toAccountId:z.string().min(1),amount:z.number().positive().max(999999999),reference:z.string().trim().max(120).optional(),notes:z.string().trim().max(500).optional()});
const decimal=(value:number)=>new Prisma.Decimal(value.toFixed(3));
async function accountBalance(tx:Prisma.TransactionClient,account:{id:string;openingBalance:Prisma.Decimal}) {
 const totals=await tx.financialEntry.groupBy({by:["type"],where:{accountId:account.id},_sum:{amount:true}});
 const credits=Number(totals.find(x=>x.type==="CREDIT")?._sum.amount??0);
 const debits=Number(totals.find(x=>x.type==="DEBIT")?._sum.amount??0);
 return Number(account.openingBalance)+credits-debits;
}
async function ensureDefaultAccounts() {
 const settings=await prisma.businessSettings.upsert({where:{id:"default"},create:{id:"default"},update:{}});
 const currency=settings.currency||"BHD";
 for(const [name,type] of [["Cash on hand","CASH"],["Bank account","BANK"],["Card clearing","CARD_CLEARING"]] as const) {
  await prisma.financialAccount.upsert({where:{name_type_currency:{name,type,currency}},create:{name,type,currency,openingBalance:decimal(0)},update:{}});
 }
}
financeRouter.get("/accounts",requireAuth,requireOwner,async(_req,res)=>{
 try {
  await ensureDefaultAccounts();
  const accounts=await prisma.financialAccount.findMany({where:{active:true},orderBy:[{type:"asc"},{name:"asc"}]});
  const totals=await prisma.financialEntry.groupBy({by:["accountId","type"],_sum:{amount:true}});
  const data=accounts.map(a=>{const credits=Number(totals.find(t=>t.accountId===a.id&&t.type==="CREDIT")?._sum.amount??0);const debits=Number(totals.find(t=>t.accountId===a.id&&t.type==="DEBIT")?._sum.amount??0);return{...a,balance:Number(a.openingBalance)+credits-debits};});
  res.json({data});
 }catch{res.status(503).json({error:"Financial accounts are unavailable."});}
});
financeRouter.post("/accounts",requireAuth,requireOwner,async(req,res)=>{
 const p=accountSchema.safeParse(req.body);if(!p.success){res.status(400).json({error:"Enter an account name, type, currency and non-negative opening balance.",details:p.error.flatten()});return;}
 try{const data=await prisma.financialAccount.create({data:{...p.data,openingBalance:decimal(p.data.openingBalance),accountReference:p.data.accountReference||null}});res.status(201).json({data});}
 catch{res.status(409).json({error:"An account with these details already exists."});}
});
financeRouter.get("/entries",requireAuth,requireOwner,async(req,res)=>{
 const accountId=typeof req.query.accountId==="string"?req.query.accountId:undefined;
 try{const data=await prisma.financialEntry.findMany({where:accountId?{accountId}:{},include:{account:{select:{id:true,name:true,type:true,currency:true}},createdBy:{select:{name:true}},transfer:{select:{id:true,fromAccountId:true,toAccountId:true}}},orderBy:{entryDate:"desc"},take:300});res.json({data});}
 catch{res.status(503).json({error:"Financial ledger entries are unavailable."});}
});
financeRouter.post("/entries",requireAuth,requireOwner,async(req,res)=>{
 const p=entrySchema.safeParse(req.body);if(!p.success){res.status(400).json({error:"Enter a valid account, transaction type, description and amount.",details:p.error.flatten()});return;}
 try{
  const data=await prisma.$transaction(async tx=>{
   const account=await tx.financialAccount.findFirst({where:{id:p.data.accountId,active:true}});
   if(!account)throw new Error("ACCOUNT_NOT_FOUND");
   if(p.data.type==="DEBIT"&&await accountBalance(tx,account)<p.data.amount)throw new Error("INSUFFICIENT_FUNDS");
   return tx.financialEntry.create({data:{accountId:account.id,type:p.data.type,source:"MANUAL",description:p.data.description,amount:decimal(p.data.amount),reference:p.data.reference||null,entryDate:p.data.entryDate?new Date(p.data.entryDate):new Date(),createdById:req.authUser!.id},include:{account:true}});
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  res.status(201).json({data});
 }catch(error){const code=error instanceof Error?error.message:"";if(code==="ACCOUNT_NOT_FOUND"){res.status(404).json({error:"Financial account not found or inactive."});return;}if(code==="INSUFFICIENT_FUNDS"){res.status(409).json({error:"This debit exceeds the available account balance."});return;}res.status(503).json({error:"Financial transaction could not be recorded."});}
});
financeRouter.post("/transfers",requireAuth,requireOwner,async(req,res)=>{
 const p=transferSchema.safeParse(req.body);if(!p.success){res.status(400).json({error:"Provide source, destination, amount and optional reference.",details:p.error.flatten()});return;}
 if(p.data.fromAccountId===p.data.toAccountId){res.status(400).json({error:"Choose two different financial accounts."});return;}
 try{
  const data=await prisma.$transaction(async tx=>{
   const [from,to]=await Promise.all([tx.financialAccount.findFirst({where:{id:p.data.fromAccountId,active:true}}),tx.financialAccount.findFirst({where:{id:p.data.toAccountId,active:true}})]);
   if(!from||!to)throw new Error("ACCOUNT_NOT_FOUND");
   if(from.currency!==to.currency)throw new Error("CURRENCY_MISMATCH");
   if(await accountBalance(tx,from)<p.data.amount)throw new Error("INSUFFICIENT_FUNDS");
   const transfer=await tx.financialTransfer.create({data:{fromAccountId:from.id,toAccountId:to.id,amount:decimal(p.data.amount),reference:p.data.reference||null,notes:p.data.notes||null,createdById:req.authUser!.id}});
   const value=decimal(p.data.amount);
   await tx.financialEntry.createMany({data:[
    {accountId:from.id,type:"DEBIT",source:"TRANSFER",sourceId:transfer.id,transferId:transfer.id,description:"Transfer to "+to.name,amount:value,reference:p.data.reference||null,createdById:req.authUser!.id},
    {accountId:to.id,type:"CREDIT",source:"TRANSFER",sourceId:transfer.id,transferId:transfer.id,description:"Transfer from "+from.name,amount:value,reference:p.data.reference||null,createdById:req.authUser!.id}
   ]});
   return tx.financialTransfer.findUnique({where:{id:transfer.id},include:{fromAccount:true,toAccount:true,createdBy:{select:{name:true}}}});
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  res.status(201).json({data});
 }catch(error){const code=error instanceof Error?error.message:"";if(code==="ACCOUNT_NOT_FOUND"){res.status(404).json({error:"One or both accounts are unavailable."});return;}if(code==="CURRENCY_MISMATCH"){res.status(400).json({error:"Transfers require accounts with the same currency."});return;}if(code==="INSUFFICIENT_FUNDS"){res.status(409).json({error:"The source account does not have enough available funds."});return;}res.status(503).json({error:"Account transfer failed. No partial ledger entries were committed."});}
});
financeRouter.get("/expenses/unallocated",requireAuth,requireOwner,async(_req,res)=>{
 try{const data=await prisma.expense.findMany({where:{accountId:null},include:{createdBy:{select:{name:true}}},orderBy:{expenseDate:"desc"},take:200});res.json({data});}
 catch{res.status(503).json({error:"Unallocated expenses are unavailable."});}
});
financeRouter.post("/expenses",requireAuth,requireOwner,async(req,res)=>{
 const p=expenseSchema.safeParse(req.body);if(!p.success){res.status(400).json({error:"Enter an expense, category, positive amount and paying account.",details:p.error.flatten()});return;}
 try{
  const data=await prisma.$transaction(async tx=>{
   const account=await tx.financialAccount.findFirst({where:{id:p.data.accountId,active:true}});
   if(!account)throw new Error("ACCOUNT_NOT_FOUND");
   if(await accountBalance(tx,account)<p.data.amount)throw new Error("INSUFFICIENT_FUNDS");
   const expense=await tx.expense.create({data:{description:p.data.description,category:p.data.category,amount:decimal(p.data.amount),currency:account.currency,expenseDate:p.data.expenseDate?new Date(p.data.expenseDate):new Date(),reference:p.data.reference||null,notes:p.data.notes||null,createdById:req.authUser!.id,accountId:account.id}});
   await tx.financialEntry.create({data:{accountId:account.id,type:"DEBIT",source:"EXPENSE",sourceId:expense.id,description:expense.description,amount:expense.amount,reference:expense.reference,entryDate:expense.expenseDate,createdById:req.authUser!.id}});
   return expense;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  res.status(201).json({data});
 }catch(error){const code=error instanceof Error?error.message:"";if(code==="ACCOUNT_NOT_FOUND"){res.status(404).json({error:"Select an active paying account."});return;}if(code==="INSUFFICIENT_FUNDS"){res.status(409).json({error:"The selected account does not have enough available funds."});return;}res.status(503).json({error:"Expense could not be recorded. No partial ledger entry was committed."});}
});
financeRouter.post("/expenses/:id/allocate",requireAuth,requireOwner,async(req,res)=>{
 const accountId=z.string().min(1).safeParse(req.body?.accountId);if(!accountId.success){res.status(400).json({error:"Select a financial account."});return;}
 try{
  const data=await prisma.$transaction(async tx=>{
   const expense=await tx.expense.findUnique({where:{id:String(req.params.id)}});
   if(!expense)throw new Error("EXPENSE_NOT_FOUND");if(expense.accountId)throw new Error("ALREADY_ALLOCATED");
   const account=await tx.financialAccount.findFirst({where:{id:accountId.data,active:true}});
   if(!account)throw new Error("ACCOUNT_NOT_FOUND");if(account.currency!==expense.currency)throw new Error("CURRENCY_MISMATCH");
   if(await accountBalance(tx,account)<Number(expense.amount))throw new Error("INSUFFICIENT_FUNDS");
   const updated=await tx.expense.update({where:{id:expense.id},data:{accountId:account.id}});
   await tx.financialEntry.create({data:{accountId:account.id,type:"DEBIT",source:"EXPENSE",sourceId:expense.id,description:expense.description,amount:expense.amount,reference:expense.reference,entryDate:expense.expenseDate,createdById:req.authUser!.id}});
   return updated;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  res.json({data});
 }catch(error){const code=error instanceof Error?error.message:"";if(code==="EXPENSE_NOT_FOUND"){res.status(404).json({error:"Expense not found."});return;}if(code==="ALREADY_ALLOCATED"){res.status(409).json({error:"This expense is already allocated to an account."});return;}if(code==="ACCOUNT_NOT_FOUND"){res.status(404).json({error:"Financial account not found."});return;}if(code==="CURRENCY_MISMATCH"){res.status(400).json({error:"The expense and account currencies do not match."});return;}if(code==="INSUFFICIENT_FUNDS"){res.status(409).json({error:"The selected account does not have enough funds to allocate this expense."});return;}res.status(503).json({error:"Expense allocation failed."});}
});
financeRouter.get("/summary",requireAuth,requireOwner,async(_req,res)=>{
 try{
  const settings=await prisma.businessSettings.upsert({where:{id:"default"},create:{id:"default"},update:{}});
  const since=new Date(Date.now()-30*86400000);
  const [credits,debits,accounts,unallocated]=await Promise.all([
   prisma.financialEntry.aggregate({where:{type:"CREDIT",entryDate:{gte:since},account:{currency:settings.currency}},_sum:{amount:true}}),
   prisma.financialEntry.aggregate({where:{type:"DEBIT",entryDate:{gte:since},account:{currency:settings.currency}},_sum:{amount:true}}),
   prisma.financialAccount.count({where:{active:true}}),
   prisma.expense.count({where:{accountId:null}})
  ]);
  res.json({data:{currency:settings.currency,credits30d:Number(credits._sum.amount||0),debits30d:Number(debits._sum.amount||0),net30d:Number(credits._sum.amount||0)-Number(debits._sum.amount||0),accounts,unallocatedExpenses:unallocated}});
 }catch{res.status(503).json({error:"Financial summary is unavailable."});}
});
