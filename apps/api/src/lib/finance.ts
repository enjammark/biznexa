import { Prisma } from "@prisma/client";

export function accountTypeForPayment(method:"CASH"|"CARD"|"BANK_TRANSFER") {
  return method==="CASH"?"CASH":method==="CARD"?"CARD_CLEARING":"BANK";
}

export async function ensurePaymentAccount(tx:Prisma.TransactionClient,method:"CASH"|"CARD"|"BANK_TRANSFER",currency:string) {
  const type=accountTypeForPayment(method);
  const existing=await tx.financialAccount.findFirst({where:{type,currency,active:true},orderBy:{createdAt:"asc"}});
  if(existing)return existing;
  const name=type==="CASH"?"Cash on hand":type==="CARD_CLEARING"?"Card clearing":"Bank account";
  return tx.financialAccount.create({data:{name,type,currency,openingBalance:new Prisma.Decimal("0.000")}});
}
