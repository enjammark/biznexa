ALTER TABLE "User" ADD COLUMN "supportAvailable" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "SupportMessage" ADD COLUMN "externalId" TEXT;
ALTER TABLE "SupportMessage" ADD COLUMN "deliveryStatus" VARCHAR(12) NOT NULL DEFAULT 'SAVED';
CREATE UNIQUE INDEX "SupportMessage_externalId_key" ON "SupportMessage"("externalId");

CREATE TABLE "SupportRateLimit" (
 "key" TEXT NOT NULL, "windowStart" TIMESTAMP(3) NOT NULL,
 "count" INTEGER NOT NULL DEFAULT 0, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "SupportRateLimit_pkey" PRIMARY KEY ("key")
);
CREATE INDEX "SupportRateLimit_updatedAt_idx" ON "SupportRateLimit"("updatedAt");

CREATE INDEX "SupportTicket_channel_customerEmail_lastMessageAt_idx" ON "SupportTicket"("channel","customerEmail","lastMessageAt");
CREATE INDEX "SupportTicket_channel_customerPhone_lastMessageAt_idx" ON "SupportTicket"("channel","customerPhone","lastMessageAt");
