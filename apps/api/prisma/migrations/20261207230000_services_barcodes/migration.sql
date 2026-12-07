CREATE TYPE "ProductType" AS ENUM ('PRODUCT', 'SERVICE');
ALTER TABLE "Product" ADD COLUMN "barcode" TEXT;
ALTER TABLE "Product" ADD COLUMN "type" "ProductType" NOT NULL DEFAULT 'PRODUCT';
CREATE UNIQUE INDEX "Product_barcode_key" ON "Product"("barcode");
