ALTER TABLE "BusinessSettings" ADD COLUMN "businessType" VARCHAR(32) NOT NULL DEFAULT 'RETAIL';
ALTER TABLE "BusinessSettings" ADD COLUMN "plan" VARCHAR(16) NOT NULL DEFAULT 'FREE';

CREATE TYPE "IntegrationProvider" AS ENUM ('WHATSAPP','GOOGLE_APPS_SCRIPT','GOOGLE_SIGN_IN','OLLAMA','PAYMENT_GATEWAY','BANK_FEED','ECOMMERCE','DELIVERY','GENERIC_WEBHOOK');
CREATE TYPE "IntegrationConnectionStatus" AS ENUM ('NOT_CONFIGURED','CONFIGURED','CONNECTED','ERROR');
CREATE TYPE "AddonPricing" AS ENUM ('FREE','PAID');
CREATE TYPE "AddonReviewStatus" AS ENUM ('DRAFT','IN_REVIEW','APPROVED','REJECTED');

CREATE TABLE "IntegrationConfig" (
 "id" TEXT NOT NULL, "provider" "IntegrationProvider" NOT NULL, "name" VARCHAR(120) NOT NULL,
 "enabled" BOOLEAN NOT NULL DEFAULT false, "status" "IntegrationConnectionStatus" NOT NULL DEFAULT 'NOT_CONFIGURED',
 "endpoint" VARCHAR(500), "metadata" JSONB NOT NULL DEFAULT '{}', "secretRef" VARCHAR(160),
 "lastTestedAt" TIMESTAMP(3), "lastError" VARCHAR(500), "createdById" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "IntegrationConfig_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "IntegrationConfig_provider_key" ON "IntegrationConfig"("provider");
CREATE INDEX "IntegrationConfig_enabled_status_idx" ON "IntegrationConfig"("enabled","status");
ALTER TABLE "IntegrationConfig" ADD CONSTRAINT "IntegrationConfig_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "MarketplaceAddon" (
 "id" TEXT NOT NULL, "slug" VARCHAR(100) NOT NULL, "name" VARCHAR(120) NOT NULL,
 "description" VARCHAR(1000) NOT NULL, "publisher" VARCHAR(120) NOT NULL, "version" VARCHAR(32) NOT NULL,
 "category" VARCHAR(64) NOT NULL, "pricing" "AddonPricing" NOT NULL DEFAULT 'FREE',
 "priceAmount" DECIMAL(12,3), "currency" VARCHAR(3) NOT NULL DEFAULT 'BHD',
 "packageUrl" VARCHAR(500) NOT NULL, "checksum" VARCHAR(64) NOT NULL, "signature" VARCHAR(1000) NOT NULL,
 "signatureVerified" BOOLEAN NOT NULL DEFAULT false, "permissions" JSONB NOT NULL,
 "compatibility" JSONB NOT NULL, "status" "AddonReviewStatus" NOT NULL DEFAULT 'DRAFT',
 "submittedById" TEXT NOT NULL, "reviewedById" TEXT, "approvedAt" TIMESTAMP(3), "reviewNotes" VARCHAR(1000),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketplaceAddon_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MarketplaceAddon_slug_key" ON "MarketplaceAddon"("slug");
CREATE INDEX "MarketplaceAddon_status_category_idx" ON "MarketplaceAddon"("status","category");
ALTER TABLE "MarketplaceAddon" ADD CONSTRAINT "MarketplaceAddon_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MarketplaceAddon" ADD CONSTRAINT "MarketplaceAddon_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "InstalledAddon" (
 "id" TEXT NOT NULL, "addonId" TEXT NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT true,
 "settings" JSONB NOT NULL DEFAULT '{}', "installedById" TEXT NOT NULL,
 "installedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "InstalledAddon_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "InstalledAddon_addonId_key" ON "InstalledAddon"("addonId");
ALTER TABLE "InstalledAddon" ADD CONSTRAINT "InstalledAddon_addonId_fkey" FOREIGN KEY ("addonId") REFERENCES "MarketplaceAddon"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InstalledAddon" ADD CONSTRAINT "InstalledAddon_installedById_fkey" FOREIGN KEY ("installedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "AddonRating" (
 "id" TEXT NOT NULL, "addonId" TEXT NOT NULL, "userId" TEXT NOT NULL,
 "rating" INTEGER NOT NULL, "review" VARCHAR(500), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "AddonRating_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AddonRating_addonId_userId_key" ON "AddonRating"("addonId","userId");
CREATE INDEX "AddonRating_addonId_createdAt_idx" ON "AddonRating"("addonId","createdAt");
ALTER TABLE "AddonRating" ADD CONSTRAINT "AddonRating_addonId_fkey" FOREIGN KEY ("addonId") REFERENCES "MarketplaceAddon"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AddonRating" ADD CONSTRAINT "AddonRating_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BusinessModule" (
 "id" TEXT NOT NULL, "key" VARCHAR(48) NOT NULL, "name" VARCHAR(120) NOT NULL,
 "enabled" BOOLEAN NOT NULL DEFAULT true, "recommended" BOOLEAN NOT NULL DEFAULT false,
 "core" BOOLEAN NOT NULL DEFAULT false, "createdById" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "BusinessModule_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "BusinessModule_key_key" ON "BusinessModule"("key");
CREATE INDEX "BusinessModule_enabled_recommended_idx" ON "BusinessModule"("enabled","recommended");
ALTER TABLE "BusinessModule" ADD CONSTRAINT "BusinessModule_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
