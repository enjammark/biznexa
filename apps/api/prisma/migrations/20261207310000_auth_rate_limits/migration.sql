CREATE TABLE "AuthRateLimit" (
 "key" TEXT NOT NULL, "windowStart" TIMESTAMP(3) NOT NULL,
 "count" INTEGER NOT NULL DEFAULT 0, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AuthRateLimit_pkey" PRIMARY KEY ("key")
);
CREATE INDEX "AuthRateLimit_updatedAt_idx" ON "AuthRateLimit"("updatedAt");
