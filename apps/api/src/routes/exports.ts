import { Router, type Response } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireOwner } from "../middleware/auth.js";
import { spreadsheetXml } from "../lib/spreadsheet.js";

export const exportsRouter=Router();
function sendExcel(res:Response,name:string,headers:string[],rows:(string|number|Date|null|undefined)[][]){
 res.setHeader("Content-Type","application/vnd.ms-excel; charset=utf-8");
 res.setHeader("Content-Disposition",`attachment; filename="biznexa-${name}.xls"`);
 res.send(spreadsheetXml(name,headers,rows));
}
exportsRouter.get("/products.xls",requireAuth,requireOwner,async(_req,res)=>{
 try{const data=await prisma.product.findMany({where:{active:true},include:{category:true},orderBy:{name:"asc"},take:5000});sendExcel(res,"products",["SKU","Barcode","Type","Name","Category","Price","Cost","Business Stock","Reorder At"],data.map(p=>[p.sku,p.barcode,p.type,p.name,p.category?.name||"",Number(p.price),Number(p.cost),p.stock,p.reorderAt]));}
 catch{res.status(503).json({error:"Product export is unavailable."});}
});
exportsRouter.get("/customers.xls",requireAuth,requireOwner,async(_req,res)=>{
 try{const data=await prisma.customer.findMany({orderBy:{name:"asc"},take:5000});sendExcel(res,"customers",["Name","Email","Phone","Created At"],data.map(x=>[x.name,x.email,x.phone,x.createdAt]));}
 catch{res.status(503).json({error:"Customer export is unavailable."});}
});
exportsRouter.get("/sales.xls",requireAuth,requireOwner,async(_req,res)=>{
 try{const [data,settings]=await Promise.all([prisma.sale.findMany({include:{customer:true,cashier:true,tenders:true},orderBy:{createdAt:"desc"},take:5000}),prisma.businessSettings.findUnique({where:{id:"default"},select:{currency:true}})]);const currency=settings?.currency||"BHD";sendExcel(res,"sales",["Receipt","Date","Customer","Cashier","Payment Method","Subtotal","VAT","Total","Currency","Status"],data.map(x=>[x.receiptNumber,x.createdAt,x.customer?.name||"Walk-in",x.cashier.name,x.paymentMethod,Number(x.subtotal),Number(x.vatAmount),Number(x.total),currency,x.status]));}
 catch{res.status(503).json({error:"Sales export is unavailable."});}
});
exportsRouter.get("/inventory.xls",requireAuth,requireOwner,async(_req,res)=>{
 try{const data=await prisma.stockMovement.findMany({include:{product:true,user:true,location:true},orderBy:{createdAt:"desc"},take:5000});sendExcel(res,"inventory",["Date","Location","SKU","Product","Change","Business Stock Before","Business Stock After","Reason","Recorded By"],data.map(x=>[x.createdAt,x.location?.name||"—",x.product.sku,x.product.name,x.quantity,x.beforeStock,x.afterStock,x.reason,x.user.name]));}
 catch{res.status(503).json({error:"Inventory export is unavailable."});}
});
exportsRouter.get("/invoices.xls",requireAuth,requireOwner,async(_req,res)=>{
 try{const data=await prisma.invoice.findMany({include:{customer:true,payments:true},orderBy:{createdAt:"desc"},take:5000});sendExcel(res,"invoices",["Invoice","Customer","Status","Created","Issued","Due Date","Subtotal","VAT","Total","Paid","Balance","Currency"],data.map(x=>{const paid=x.payments.reduce((n,p)=>n+Number(p.amount),0);return[x.invoiceNumber,x.customer?.name||"Walk-in",x.status,x.createdAt,x.issuedAt,x.dueDate,Number(x.subtotal),Number(x.vatAmount),Number(x.total),paid,Number(x.total)-paid,x.currency];}));}
 catch{res.status(503).json({error:"Invoice export is unavailable."});}
});
exportsRouter.get("/expenses.xls",requireAuth,requireOwner,async(_req,res)=>{
 try{const data=await prisma.expense.findMany({include:{createdBy:true,account:true},orderBy:{expenseDate:"desc"},take:5000});sendExcel(res,"expenses",["Date","Description","Category","Amount","Currency","Reference","Account","Recorded By"],data.map(x=>[x.expenseDate,x.description,x.category,Number(x.amount),x.currency,x.reference,x.account?.name||"Unallocated",x.createdBy.name]));}
 catch{res.status(503).json({error:"Expense export is unavailable."});}
});
exportsRouter.get("/ledger.xls",requireAuth,requireOwner,async(_req,res)=>{
 try{const data=await prisma.financialEntry.findMany({include:{account:true,createdBy:true},orderBy:{entryDate:"desc"},take:5000});sendExcel(res,"financial-ledger",["Date","Account","Type","Source","Description","Amount","Currency","Reference","Recorded By"],data.map(x=>[x.entryDate,x.account.name,x.type,x.source,x.description,Number(x.amount),x.account.currency,x.reference,x.createdBy.name]));}
 catch{res.status(503).json({error:"Financial ledger export is unavailable."});}
});
exportsRouter.get("/warehouse-transfers.xls",requireAuth,requireOwner,async(_req,res)=>{
 try{const data=await prisma.warehouseTransfer.findMany({include:{fromLocation:true,toLocation:true,createdBy:true,items:{include:{product:true}}},orderBy:{createdAt:"desc"},take:5000});const rows=data.flatMap(t=>t.items.map(i=>[t.transferNumber,t.createdAt,t.fromLocation.name,t.toLocation.name,i.product.sku,i.product.name,i.quantity,i.fromBefore,i.fromAfter,i.toBefore,i.toAfter,t.createdBy.name,t.notes]));sendExcel(res,"warehouse-transfers",["Transfer","Date","From","To","SKU","Product","Quantity","Source Before","Source After","Destination Before","Destination After","Created By","Notes"],rows);}
 catch{res.status(503).json({error:"Warehouse transfer export is unavailable."});}
});

exportsRouter.get("/suppliers.xls",requireAuth,requireOwner,async(_req,res)=>{
 try{const data=await prisma.supplier.findMany({orderBy:{name:"asc"},take:5000});sendExcel(res,"suppliers",["Supplier","Contact Name","Email","Phone","Address","Active"],data.map(x=>[x.name,x.contactName,x.email,x.phone,x.address,x.active?"Yes":"No"]));}
 catch{res.status(503).json({error:"Supplier export is unavailable."});}
});
exportsRouter.get("/purchase-orders.xls",requireAuth,requireOwner,async(_req,res)=>{
 try{const data=await prisma.purchaseOrder.findMany({include:{supplier:true,createdBy:true,items:{include:{product:true}}},orderBy:{createdAt:"desc"},take:2000});const rows=data.flatMap(order=>order.items.map(item=>[order.orderNumber,order.createdAt,order.status,order.supplier.name,item.product.sku,item.product.name,item.quantity,item.receivedQuantity,Number(item.unitCost),Number(item.unitCost)*item.quantity,order.createdBy.name,order.notes]));sendExcel(res,"purchase-orders",["Order","Date","Status","Supplier","SKU","Product","Ordered","Received","Unit Cost","Line Total","Created By","Notes"],rows);}
 catch{res.status(503).json({error:"Purchase order export is unavailable."});}
});
