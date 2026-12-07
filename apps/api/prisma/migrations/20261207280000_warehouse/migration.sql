CREATE TYPE "WarehouseTransferStatus" AS ENUM ('COMPLETED','CANCELLED');

CREATE TABLE "Location" (
 "id" TEXT NOT NULL, "code" VARCHAR(24) NOT NULL, "name" VARCHAR(120) NOT NULL,
 "address" VARCHAR(500), "isDefault" BOOLEAN NOT NULL DEFAULT false, "active" BOOLEAN NOT NULL DEFAULT true,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Location_code_key" ON "Location"("code");
CREATE INDEX "Location_active_name_idx" ON "Location"("active","name");

ALTER TABLE "Sale" ADD COLUMN "locationId" TEXT;
ALTER TABLE "StockMovement" ADD COLUMN "locationId" TEXT;

CREATE TABLE "LocationStock" (
 "id" TEXT NOT NULL, "locationId" TEXT NOT NULL, "productId" TEXT NOT NULL,
 "quantity" INTEGER NOT NULL DEFAULT 0, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "LocationStock_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LocationStock_locationId_productId_key" ON "LocationStock"("locationId","productId");
CREATE INDEX "LocationStock_productId_idx" ON "LocationStock"("productId");
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LocationStock" ADD CONSTRAINT "LocationStock_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LocationStock" ADD CONSTRAINT "LocationStock_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "WarehouseTransfer" (
 "id" TEXT NOT NULL, "transferNumber" TEXT NOT NULL, "status" "WarehouseTransferStatus" NOT NULL DEFAULT 'COMPLETED',
 "fromLocationId" TEXT NOT NULL, "toLocationId" TEXT NOT NULL, "createdById" TEXT NOT NULL,
 "notes" VARCHAR(500), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "WarehouseTransfer_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WarehouseTransfer_transferNumber_key" ON "WarehouseTransfer"("transferNumber");
CREATE INDEX "WarehouseTransfer_fromLocationId_createdAt_idx" ON "WarehouseTransfer"("fromLocationId","createdAt");
CREATE INDEX "WarehouseTransfer_toLocationId_createdAt_idx" ON "WarehouseTransfer"("toLocationId","createdAt");
ALTER TABLE "WarehouseTransfer" ADD CONSTRAINT "WarehouseTransfer_fromLocationId_fkey" FOREIGN KEY ("fromLocationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WarehouseTransfer" ADD CONSTRAINT "WarehouseTransfer_toLocationId_fkey" FOREIGN KEY ("toLocationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WarehouseTransfer" ADD CONSTRAINT "WarehouseTransfer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "WarehouseTransferItem" (
 "id" TEXT NOT NULL, "transferId" TEXT NOT NULL, "productId" TEXT NOT NULL,
 "quantity" INTEGER NOT NULL, "fromBefore" INTEGER NOT NULL, "fromAfter" INTEGER NOT NULL,
 "toBefore" INTEGER NOT NULL, "toAfter" INTEGER NOT NULL,
 CONSTRAINT "WarehouseTransferItem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WarehouseTransferItem_transferId_productId_key" ON "WarehouseTransferItem"("transferId","productId");
CREATE INDEX "WarehouseTransferItem_productId_idx" ON "WarehouseTransferItem"("productId");
ALTER TABLE "WarehouseTransferItem" ADD CONSTRAINT "WarehouseTransferItem_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "WarehouseTransfer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WarehouseTransferItem" ADD CONSTRAINT "WarehouseTransferItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "Location" ("id","code","name","isDefault","active","updatedAt")
VALUES ('biznexa-main-location','MAIN','Main Location',true,true,CURRENT_TIMESTAMP);

INSERT INTO "LocationStock" ("id","locationId","productId","quantity","updatedAt")
SELECT 'locstock-' || p."id", 'biznexa-main-location', p."id", p."stock", CURRENT_TIMESTAMP
FROM "Product" p
WHERE p."type" = 'PRODUCT'
ON CONFLICT ("locationId","productId") DO NOTHING;
