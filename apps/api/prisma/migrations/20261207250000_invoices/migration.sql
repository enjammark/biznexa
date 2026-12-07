CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT','ISSUED','PARTIALLY_PAID','PAID','VOIDED');
CREATE TABLE "Invoice" (
 "id" TEXT NOT NULL, "invoiceNumber" TEXT NOT NULL, "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT', "customerId" TEXT, "createdById" TEXT NOT NULL, "currency" VARCHAR(3) NOT NULL DEFAULT 'BHD', "subtotal" DECIMAL(12,3) NOT NULL, "vatRate" DECIMAL(5,2) NOT NULL, "vatAmount" DECIMAL(12,3) NOT NULL, "total" DECIMAL(12,3) NOT NULL, "notes" VARCHAR(500), "issuedAt" TIMESTAMP(3), "dueDate" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Invoice_invoiceNumber_key" ON "Invoice"("invoiceNumber");
CREATE INDEX "Invoice_status_dueDate_idx" ON "Invoice"("status","dueDate");
CREATE INDEX "Invoice_customerId_createdAt_idx" ON "Invoice"("customerId","createdAt");
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "InvoiceItem" (
 "id" TEXT NOT NULL, "invoiceId" TEXT NOT NULL, "productId" TEXT, "description" VARCHAR(200) NOT NULL, "quantity" INTEGER NOT NULL, "unitPrice" DECIMAL(12,3) NOT NULL, "lineTotal" DECIMAL(12,3) NOT NULL,
 CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "InvoiceItem_invoiceId_idx" ON "InvoiceItem"("invoiceId");
CREATE INDEX "InvoiceItem_productId_idx" ON "InvoiceItem"("productId");
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE TABLE "InvoicePayment" (
 "id" TEXT NOT NULL, "invoiceId" TEXT NOT NULL, "method" "PaymentMethod" NOT NULL, "amount" DECIMAL(12,3) NOT NULL, "reference" VARCHAR(120), "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "InvoicePayment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "InvoicePayment_invoiceId_paidAt_idx" ON "InvoicePayment"("invoiceId","paidAt");
ALTER TABLE "InvoicePayment" ADD CONSTRAINT "InvoicePayment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
