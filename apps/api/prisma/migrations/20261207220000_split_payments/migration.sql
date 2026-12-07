CREATE TABLE "PaymentTender" (
 "id" TEXT NOT NULL, "saleId" TEXT NOT NULL, "method" "PaymentMethod" NOT NULL, "amount" DECIMAL(12,3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "PaymentTender_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PaymentTender_saleId_idx" ON "PaymentTender"("saleId");
ALTER TABLE "PaymentTender" ADD CONSTRAINT "PaymentTender_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
