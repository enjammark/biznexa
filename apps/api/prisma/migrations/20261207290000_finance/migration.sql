CREATE TYPE "FinancialAccountType" AS ENUM ('CASH','BANK','CARD_CLEARING');
CREATE TYPE "FinancialEntryType" AS ENUM ('CREDIT','DEBIT');
CREATE TYPE "FinancialEntrySource" AS ENUM ('SALE','EXPENSE','INVOICE_PAYMENT','TRANSFER','MANUAL');

ALTER TABLE "Expense" ADD COLUMN "accountId" TEXT;
ALTER TABLE "InvoicePayment" ADD COLUMN "accountId" TEXT;

CREATE TABLE "FinancialAccount" (
 "id" TEXT NOT NULL, "name" VARCHAR(120) NOT NULL, "type" "FinancialAccountType" NOT NULL,
 "currency" VARCHAR(3) NOT NULL, "accountReference" VARCHAR(120),
 "openingBalance" DECIMAL(14,3) NOT NULL DEFAULT 0, "active" BOOLEAN NOT NULL DEFAULT true,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "FinancialAccount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FinancialAccount_name_type_currency_key" ON "FinancialAccount"("name","type","currency");
CREATE INDEX "FinancialAccount_active_type_idx" ON "FinancialAccount"("active","type");

CREATE TABLE "FinancialTransfer" (
 "id" TEXT NOT NULL, "fromAccountId" TEXT NOT NULL, "toAccountId" TEXT NOT NULL,
 "amount" DECIMAL(14,3) NOT NULL, "reference" VARCHAR(120), "notes" VARCHAR(500),
 "createdById" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "FinancialTransfer_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FinancialTransfer_createdAt_idx" ON "FinancialTransfer"("createdAt");
ALTER TABLE "FinancialTransfer" ADD CONSTRAINT "FinancialTransfer_fromAccountId_fkey" FOREIGN KEY ("fromAccountId") REFERENCES "FinancialAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FinancialTransfer" ADD CONSTRAINT "FinancialTransfer_toAccountId_fkey" FOREIGN KEY ("toAccountId") REFERENCES "FinancialAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FinancialTransfer" ADD CONSTRAINT "FinancialTransfer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "FinancialEntry" (
 "id" TEXT NOT NULL, "accountId" TEXT NOT NULL, "type" "FinancialEntryType" NOT NULL,
 "source" "FinancialEntrySource" NOT NULL DEFAULT 'MANUAL', "sourceId" TEXT,
 "description" VARCHAR(200) NOT NULL, "amount" DECIMAL(14,3) NOT NULL,
 "reference" VARCHAR(120), "entryDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "createdById" TEXT NOT NULL, "transferId" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "FinancialEntry_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FinancialEntry_accountId_entryDate_idx" ON "FinancialEntry"("accountId","entryDate");
CREATE INDEX "FinancialEntry_source_sourceId_idx" ON "FinancialEntry"("source","sourceId");
ALTER TABLE "FinancialEntry" ADD CONSTRAINT "FinancialEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinancialAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FinancialEntry" ADD CONSTRAINT "FinancialEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FinancialEntry" ADD CONSTRAINT "FinancialEntry_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "FinancialTransfer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinancialAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "InvoicePayment" ADD CONSTRAINT "InvoicePayment_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinancialAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
